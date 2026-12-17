import type { MobileDeletionSessionSource } from "../account-deletion/account-deletion.ts";
import { IOS_EMAIL_OTP_REDIRECT } from "../config.ts";
import type { AuthState } from "./auth-state.ts";

interface CodeError {
  status?: number;
  code?: string;
}

interface CodeVerifier {
  verifyOtp(input: { email: string; token: string; type: "email" }): Promise<{
    data: {
      session: {
        access_token: string;
        refresh_token: string;
        user: { id: string; email?: string };
      } | null;
    };
    error: CodeError | null;
  }>;
}

interface CodeSender {
  signInWithOtp(input: {
    email: string;
    options: { emailRedirectTo: string; shouldCreateUser: boolean };
  }): Promise<{ error: CodeError | null }>;
}

export type EmailCodeError =
  | "invalidEmail" | "invalidDigits" | "invalidOrExpired" | "rateLimited"
  | "sendFailed" | "unavailable" | "accountChanged";

type Failure = { ok: false; error: EmailCodeError };
type Verification = Failure | { ok: true; deletionSession?: MobileDeletionSessionSource };

function failed(error: EmailCodeError): Failure {
  return { ok: false, error };
}

function providerFailure(error: CodeError, fallback: EmailCodeError): Failure {
  if (error.status === 429 || error.code === "over_email_send_rate_limit" ||
      error.code === "over_request_rate_limit") return failed("rateLimited");
  if (error.status === 0 || (error.status ?? 0) >= 500) return failed("unavailable");
  if (error.code === "email_address_invalid") return failed("invalidEmail");
  return failed(fallback);
}

export function resendSeconds(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

// A signed-in caller can only prove ownership of their existing email. Never
// let editable fields choose the target of a deletion challenge.
export function createEmailCodeActions(
  state: AuthState,
  primary: () => CodeVerifier & MobileDeletionSessionSource,
  isolated: () => CodeSender & CodeVerifier,
) {
  const owner = state.status === "authenticated" ? state.user : undefined;
  function recipient(input: string): string {
    return (state.status === "signed-out" ? input : owner?.email ?? "").trim();
  }

  async function send(input: string): Promise<Failure | { ok: true; email: string }> {
    const email = recipient(input);
    if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return failed(state.status === "signed-out" ? "invalidEmail" : "accountChanged");
    }
    try {
      // Keep the PKCE verifier for an outstanding legacy link intact.
      const { error } = await isolated().signInWithOtp({
        email,
        options: {
          emailRedirectTo: IOS_EMAIL_OTP_REDIRECT,
          shouldCreateUser: state.status === "signed-out",
        },
      });
      return error ? providerFailure(error, "sendFailed") : { ok: true, email };
    } catch {
      return failed("unavailable");
    }
  }

  async function verify(address: string, input: string): Promise<Verification> {
    const email = recipient(address);
    if (!email || email !== address.trim()) return failed("accountChanged");
    const token = input.trim();
    if (!/^[0-9]{6,10}$/.test(token)) return failed("invalidDigits");
    try {
      // verifyOtp stores the session and emits SIGNED_IN before it returns.
      // Only a normal sign-in may write to the existing secure session.
      const auth = owner ? isolated() : primary();
      const { data, error } = await auth.verifyOtp({ email, token, type: "email" });
      if (error) return providerFailure(error, "invalidOrExpired");
      const session = data.session;
      if (!session?.access_token || !session.refresh_token || !session.user?.id) {
        return failed("invalidOrExpired");
      }
      if (!owner) return { ok: true };
      if (session.user.id !== owner.id || session.user.email?.toLowerCase() !== email.toLowerCase()) {
        return failed("accountChanged");
      }
      const proof = deletionSession(primary(), owner.id, session.access_token);
      if (!(await proof.getSession()).data.session) return failed("accountChanged");
      return { ok: true, deletionSession: proof };
    } catch {
      return failed("unavailable");
    }
  }

  return { send, verify };
}

// Keep only the new bearer in memory, scoped to the confirmation screen.
// Recheck the primary owner at submission. The server alone judges AMR age.
function deletionSession(
  primary: MobileDeletionSessionSource,
  id: string,
  accessToken: string,
): MobileDeletionSessionSource {
  return {
    async getSession() {
      const { data, error } = await primary.getSession();
      const session = !error && data.session?.user.id === id && data.session.access_token
        ? { user: { id }, access_token: accessToken }
        : null;
      return { data: { session }, error };
    },
  };
}
