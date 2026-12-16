export interface MagicLinkAuth {
  signInWithOtp(input: {
    email: string;
    options: { emailRedirectTo: string };
  }): Promise<{ error: { message: string } | null }>;
}

export interface SignOutAuth {
  signOut(): Promise<{ error: { message: string } | null }>;
}

export interface GetUserAuth {
  getUser(): Promise<{
    data: { user: { email?: string } | null };
    error: { message: string } | null;
  }>;
}

interface SessionResult {
  data: { session: unknown };
  error: { message: string; code?: string; status?: number } | null;
}

export interface EmailCodeAuth {
  verifyOtp(input: { email: string; token: string; type: "email" }): Promise<SessionResult>;
}

export interface CodeExchangeAuth {
  exchangeCodeForSession(code: string): Promise<SessionResult>;
}

export interface AuthActionResult {
  ok: boolean;
  message: string;
}

export const AUTH_UNAVAILABLE_MESSAGE =
  "Sync across devices is unavailable right now. Guest Mode still works.";

export function buildAuthCallbackUrl(origin: string): string {
  const url = new URL(origin);
  url.pathname = "/auth/callback";
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

export type CallbackResult = "success" | "invalid" | "browser" | "unavailable";
export type AuthNotice = CallbackResult | "session";

export function authNotice(value: unknown, email: string | null): AuthNotice | null {
  if (value === "success") return email ? "success" : "session";
  if (value === "browser" || value === "unavailable") return value;
  return value === "error" ? "invalid" : null;
}

export function buildAuthResultUrl(
  requestUrl: string,
  result: CallbackResult,
): string {
  const url = new URL("/app", requestUrl);
  url.searchParams.set("auth", result === "invalid" ? "error" : result);
  return url.toString();
}

export function hasProviderError(params: URLSearchParams): boolean {
  return params.has("error") || params.has("error_code") || params.has("error_description");
}

// The Site URL can receive a PKCE response if an email redirect falls back.
// Only forward a single code to our own handler. Never trust a destination.
export function legacyAuthResultUrl(requestUrl: string): string | null {
  const url = new URL(requestUrl);
  if (url.pathname !== "/" && url.pathname !== "/app") return null;
  const params = url.searchParams;
  if (hasProviderError(params) || params.has("token_hash")) {
    return buildAuthResultUrl(requestUrl, "invalid");
  }
  const auth = params.get("auth");
  if (url.pathname === "/" && (auth === "success" || auth === "error")) {
    return buildAuthResultUrl(requestUrl, auth === "success" ? "success" : "invalid");
  }
  if (!params.has("code")) return null;
  const codes = params.getAll("code");
  if (codes.length !== 1 || !codes[0]) return buildAuthResultUrl(requestUrl, "invalid");
  const callback = new URL(buildAuthCallbackUrl(requestUrl));
  callback.searchParams.set("code", codes[0]);
  return callback.toString();
}

export async function requestMagicLink(
  auth: MagicLinkAuth,
  email: string,
  origin: string,
): Promise<AuthActionResult> {
  const normalizedEmail = email.trim();
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    return { ok: false, message: "Enter a valid email address." };
  }

  const { error } = await auth.signInWithOtp({
    email: normalizedEmail,
    options: { emailRedirectTo: buildAuthCallbackUrl(origin) },
  });
  return error
    ? { ok: false, message: "We could not send the email. Wait a minute and try again." }
    : { ok: true, message: "Check your latest email. Open the link in this browser on this device, or enter the code here if you received one." };
}

export async function runMagicLinkSubmission(
  submit: () => Promise<AuthActionResult>,
  setLoading: (loading: boolean) => void,
): Promise<AuthActionResult> {
  setLoading(true);
  try {
    return await submit();
  } catch {
    return {
      ok: false,
      message: AUTH_UNAVAILABLE_MESSAGE,
    };
  } finally {
    setLoading(false);
  }
}

export async function signOut(auth: SignOutAuth): Promise<{ ok: boolean; message: string }> {
  const { error } = await auth.signOut();
  return error
    ? { ok: false, message: "We could not sign you out. Please try again." }
    : { ok: true, message: "Signed out. Your local data is still on this device." };
}

export async function restoredEmail(auth: GetUserAuth): Promise<string | null> {
  const { data, error } = await auth.getUser();
  return error ? null : data.user?.email ?? null;
}

export async function exchangeCallbackCode(
  code: string | null,
  auth: CodeExchangeAuth,
): Promise<CallbackResult> {
  if (!code) return "invalid";
  try {
    const { data, error } = await auth.exchangeCodeForSession(code);
    if (error?.code === "pkce_code_verifier_not_found") return "browser";
    if (error && (error.status === 0 || (error.status ?? 0) >= 500)) return "unavailable";
    return !error && data.session ? "success" : "invalid";
  } catch {
    return "unavailable";
  }
}

export async function verifyEmailCode(
  auth: EmailCodeAuth,
  email: string,
  input: string,
): Promise<AuthActionResult> {
  const token = input.trim();
  if (!email || !/^[0-9]{6,10}$/.test(token)) {
    return { ok: false, message: "Enter the digits from your latest email." };
  }
  try {
    const { data, error } = await auth.verifyOtp({ email, token, type: "email" });
    if (error?.status === 429) return { ok: false, message: "Too many attempts. Please wait before trying again." };
    if (error && (error.status === 0 || (error.status ?? 0) >= 500)) {
      return { ok: false, message: AUTH_UNAVAILABLE_MESSAGE };
    }
    return !error && data.session
      ? { ok: true, message: "Checking sign-in…" }
      : { ok: false, message: "This code is invalid or expired. Check your latest email or request another." };
  } catch {
    return { ok: false, message: AUTH_UNAVAILABLE_MESSAGE };
  }
}
