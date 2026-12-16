"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { AUTH_UNAVAILABLE_MESSAGE, requestMagicLink, signOut, verifyEmailCode } from "@/lib/auth-flow";
import {
  loadWebAiAccessStatus,
  webAiAccessPresentation,
  type WebAiAccessState,
} from "@/lib/ai-access-status";
import type { CloudSyncStatus } from "@/lib/account-sync-status";
import { accountSyncLabel } from "@/lib/account-sync-status";
import { getCloudSetupEnabled } from "@/lib/cloud-setup-feature";
import {
  browserCloudSetupDependencies,
  cloudSetupErrorMessage,
  copySafeCloudImportDiagnostic,
  detectAccountCloudState,
  importThisDevice,
  startFresh,
  hydrateCloudProgress,
  safeCloudImportDiagnostic,
  type AccountCloudState,
  type CloudSetupPhase,
} from "@/lib/cloud-setup";
import type { SafeCloudImportDiagnostic } from "@/lib/cloud-import";
import { createClient, currentSupabaseAccessToken } from "@/lib/supabase/client";

interface AuthSettingsProps {
  initialEmail: string | null;
  requestedEmail: string;
  onRequestChange: (email: string) => void;
  onCloudStatusChange?: (status: CloudSyncStatus) => void;
  cloudModeActive?: boolean;
  runtimeStatus?: CloudSyncStatus;
  lastSuccessfulSyncAt?: string;
  onRefreshCloud?: () => Promise<void>;
  onRetryCloud?: () => Promise<void>;
  onActivateCloud?: (workspace: Awaited<ReturnType<typeof hydrateCloudProgress>>, replaceCache: boolean) => Promise<void>;
}

export default function AuthSettings({
  initialEmail, requestedEmail, onRequestChange, onCloudStatusChange, cloudModeActive = false, runtimeStatus = "not-initialized",
  lastSuccessfulSyncAt, onRefreshCloud, onRetryCloud, onActivateCloud,
}: AuthSettingsProps) {
  const router = useRouter();
  const [email, setEmail] = useState(requestedEmail);
  const [authenticatedEmail, setAuthenticatedEmail] = useState(initialEmail);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [resendPaused, setResendPaused] = useState(false);
  useEffect(() => {
    if (!resendPaused) return;
    const timer = window.setTimeout(() => setResendPaused(false), 60_000);
    return () => window.clearTimeout(timer);
  }, [resendPaused]);
  const [accountCloudState, setAccountCloudState] = useState<AccountCloudState>();
  const [phase, setPhase] = useState<CloudSetupPhase>("set-up");
  const [confirmCloudHydration, setConfirmCloudHydration] = useState(false);
  const [safeDiagnostic, setSafeDiagnostic] = useState<SafeCloudImportDiagnostic>();
  const [diagnosticCopied, setDiagnosticCopied] = useState(false);
  const [aiAccess, setAiAccess] = useState<WebAiAccessState>(
    initialEmail ? { kind: "loading" } : { kind: "guest" },
  );
  const setupClient = useRef<ReturnType<typeof createClient> | undefined>(undefined);
  const setupEnabled = getCloudSetupEnabled();

  useEffect(() => {
    if (!authenticatedEmail) return;
    let active = true;
    void currentSupabaseAccessToken()
      .then((token) => loadWebAiAccessStatus(token))
      .then((status) => {
        if (active) setAiAccess(status);
      });
    return () => {
      active = false;
    };
  }, [authenticatedEmail]);

  useEffect(() => {
    if (!setupEnabled || !authenticatedEmail || cloudModeActive) return;
    const client = createClient();
    setupClient.current = client;
    let active = true;
    detectAccountCloudState(client).then((state) => {
      if (!active) return;
      setAccountCloudState(state);
      if (state === "unauthenticated") {
        setPhase("failed");
        setMessage("Your sign-in session is not available. Sign in again before checking cloud progress.");
        onCloudStatusChange?.("error");
      } else if (state === "request-failed") {
        setPhase("failed");
        setMessage("Could not check cloud progress. Your local progress is unchanged.");
        onCloudStatusChange?.("error");
      }
    }).catch(() => {
      if (active) {
        setPhase("failed");
        onCloudStatusChange?.("error");
      }
    });
    return () => { active = false; };
  }, [authenticatedEmail, cloudModeActive, onCloudStatusChange, setupEnabled]);

  function updatePhase(next: CloudSetupPhase) {
    setPhase(next);
    const status: CloudSyncStatus =
      next === "preparing-backup" ? "preparing-backup" :
      next === "importing" ? "importing" :
      next === "verifying" ? "verifying" :
      next === "cloud-copy-ready" ? "cloud-copy-ready" :
      next === "failed" ? "error" : "not-initialized";
    onCloudStatusChange?.(status);
  }

  async function runSetup(action: "import" | "fresh" | "cloud") {
    const client = setupClient.current ?? createClient();
    setupClient.current = client;
    setPending(true);
    setMessage("");
    setSafeDiagnostic(undefined);
    setDiagnosticCopied(false);
    try {
      const dependencies = browserCloudSetupDependencies(client);
      if (action === "import") {
        await importThisDevice(dependencies, updatePhase);
        setMessage("Cloud copy ready. Load the verified cloud copy once to activate continuous sync on this device.");
      } else if (action === "fresh") {
        await startFresh(dependencies, updatePhase);
        setMessage("Empty cloud workspace ready. Your current device progress remains local and backed up.");
      } else {
        const workspace = await hydrateCloudProgress(dependencies, updatePhase);
        await onActivateCloud?.(workspace, true);
        setMessage("Cloud progress loaded. Continuous sync is active on this device.");
      }
      setAccountCloudState("existing");
    } catch (error) {
      updatePhase("failed");
      setSafeDiagnostic(safeCloudImportDiagnostic(error));
      setMessage(cloudSetupErrorMessage(error, process.env.NODE_ENV === "development"));
    } finally {
      setPending(false);
    }
  }

  async function copyDiagnostics() {
    if (!safeDiagnostic) return;
    await copySafeCloudImportDiagnostic(safeDiagnostic, (value) => navigator.clipboard.writeText(value));
    setDiagnosticCopied(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || resendPaused) return;
    setPending(true);
    try {
      const result = await requestMagicLink(
        createClient().auth,
        email,
        window.location.origin,
      );
      if (result.ok) {
        onRequestChange(email.trim());
        setResendPaused(true);
      }
      setMessage(result.message);
    } catch {
      setMessage(AUTH_UNAVAILABLE_MESSAGE);
    } finally {
      setPending(false);
    }
  }

  async function confirmCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const code = String(new FormData(form).get("code") ?? "");
    form.reset();
    setPending(true);
    try {
      const result = await verifyEmailCode(createClient().auth, requestedEmail, code);
      setMessage(result.message);
      if (result.ok) router.replace("/app?auth=success", { scroll: false });
    } catch {
      setMessage(AUTH_UNAVAILABLE_MESSAGE);
    } finally {
      setPending(false);
    }
  }

  async function logout() {
    setPending(true);
    try {
      const result = await signOut(createClient().auth);
      setMessage(result.message);
      if (result.ok) {
        // The sign-out subscription refreshes the server state in every tab.
        setAuthenticatedEmail(null);
        setAiAccess({ kind: "guest" });
      }
    } catch {
      setMessage("We could not sign you out. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="sync-heading">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Optional account</p>
      <h1 id="sync-heading" className="mt-2 text-3xl font-bold tracking-tight">Sync across devices</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-stone-600">
        Sign in by email to set up sync, or keep using Guest Mode on this device.
        Signing in won’t automatically upload or merge your guest progress.
      </p>

      <AiAccessPanel state={aiAccess} />

      {authenticatedEmail ? (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm font-semibold text-emerald-950">Signed in as</p>
          <p className="mt-1 break-all text-sm text-emerald-900">{authenticatedEmail}</p>
          <button
            type="button"
            disabled={pending}
            onClick={logout}
            className="mt-4 min-h-11 rounded-lg border border-emerald-300 bg-white px-4 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60"
          >
            {pending ? "Signing out…" : "Sign out"}
          </button>
          {setupEnabled && cloudModeActive && (
            <div className="mt-5 border-t border-emerald-200 pt-5">
              <p className="text-sm font-bold text-stone-900">{accountSyncLabel(true, runtimeStatus)}</p>
              <p className="mt-2 text-sm text-stone-600">
                {lastSuccessfulSyncAt ? `Last successful sync: ${formatSyncTime(lastSuccessfulSyncAt)}` : "Waiting for the first successful cloud operation."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={pending || runtimeStatus === "syncing"} onClick={() => void onRefreshCloud?.()} className="min-h-11 rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">Refresh cloud data</button>
                {(runtimeStatus === "error" || runtimeStatus === "offline") && <button type="button" disabled={pending} onClick={() => void onRetryCloud?.()} className="min-h-11 rounded-lg border border-violet-300 px-4 py-2 text-sm font-bold text-violet-900 disabled:opacity-60">Retry sync</button>}
              </div>
              <p className="mt-3 text-xs text-stone-500">Cloud data is authoritative. Network failures keep this device’s cache and pending changes intact.</p>
            </div>
          )}
          {setupEnabled && !cloudModeActive && (
            <div className="mt-5 border-t border-emerald-200 pt-5">
              <p className="text-sm font-bold text-stone-900">{phase === "set-up" ? "Set up your cloud copy" : phaseLabel(phase)}</p>
              {!accountCloudState && phase !== "failed" && <p className="mt-2 text-sm text-stone-600">Checking this account…</p>}
              {accountCloudState === "empty" && phase !== "cloud-copy-ready" && (
                <div className="mt-3 grid gap-3">
                  <div className="rounded-xl bg-white p-4">
                    <p className="text-sm text-stone-600">Import this device uses the progress stored on this device as the starting cloud copy. Other devices can then load that copy.</p>
                    <button type="button" disabled={pending} onClick={() => runSetup("import")} className="mt-3 min-h-11 rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">Import this device</button>
                  </div>
                  <div className="rounded-xl bg-white p-4">
                    <p className="text-sm text-stone-600">Start fresh creates an empty cloud workspace and keeps this device’s current progress as a local backup.</p>
                    <button type="button" disabled={pending} onClick={() => runSetup("fresh")} className="mt-3 min-h-11 rounded-lg border border-violet-300 px-4 py-2 text-sm font-bold text-violet-900 disabled:opacity-60">Start fresh</button>
                  </div>
                </div>
              )}
              {accountCloudState === "existing" && phase !== "cloud-copy-ready" && (
                <div className="mt-3 rounded-xl bg-white p-4">
                  <p className="text-sm font-bold text-stone-900">Cloud copy needs loading</p>
                  <p className="text-sm text-stone-600">This account already has a cloud copy. Your current device progress will be backed up and will not be uploaded or merged.</p>
                  {!confirmCloudHydration ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" disabled={pending} onClick={() => setConfirmCloudHydration(true)} className="min-h-11 rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white">Use cloud progress</button>
                      <button type="button" onClick={() => setMessage("Keeping local guest progress. Nothing was uploaded or replaced.")} className="min-h-11 rounded-lg border border-stone-300 px-4 py-2 text-sm font-bold">Keep using local guest progress</button>
                    </div>
                  ) : (
                    <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
                      <p className="text-sm font-semibold">Replace the active local workspace with the complete cloud copy after creating a backup?</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" disabled={pending} onClick={() => runSetup("cloud")} className="min-h-11 rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white">Confirm use cloud progress</button>
                        <button type="button" disabled={pending} onClick={() => setConfirmCloudHydration(false)} className="min-h-11 rounded-lg border border-stone-300 px-4 py-2 text-sm font-bold">Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              <p className="mt-3 text-xs text-stone-500">Cloud sync activates only after a complete verified cloud workspace is loaded.</p>
            </div>
          )}
        </div>
      ) : (
        <form className="mt-6 max-w-md" onSubmit={submit}>
          <label className="block text-sm font-bold" htmlFor="sync-email">Email</label>
          <input
            id="sync-email"
            name="sync-email"
            type="email"
            autoComplete="email"
            required
            disabled={pending}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              onRequestChange("");
              setResendPaused(false);
              setMessage("");
            }}
            className="mt-2 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
            placeholder="you@example.com"
          />
          <button
            type="submit"
            disabled={pending || resendPaused}
            className="mt-3 min-h-11 rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:opacity-60"
          >
            {resendPaused ? "Email sent" : requestedEmail ? "Resend sign-in email" : pending ? "Sending…" : "Send sign-in email"}
          </button>
        </form>
      )}

      <p className="mt-4 text-sm text-stone-600" aria-live="polite">{message}</p>
      {!authenticatedEmail && requestedEmail && (
        <details className="mt-3 max-w-md">
          <summary className="cursor-pointer py-2 text-sm font-bold underline">My email has a code</summary>
          <form className="mt-2" onSubmit={confirmCode} method="post">
            <label className="block text-sm font-bold" htmlFor="sync-code">Email code</label>
            <input id="sync-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code"
              required pattern="[0-9]{6,10}" maxLength={10} disabled={pending}
              className="mt-2 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base" />
            <button type="submit" disabled={pending}
              className="mt-3 min-h-11 rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
              {pending ? "Please wait…" : "Verify code"}
            </button>
          </form>
        </details>
      )}
      {process.env.NODE_ENV === "development" && phase === "failed" && safeDiagnostic && (
        <button type="button" onClick={copyDiagnostics} className="mt-2 min-h-11 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-bold">
          {diagnosticCopied ? "Diagnostics copied" : "Copy safe diagnostics"}
        </button>
      )}
      <div className="mt-6 rounded-xl bg-stone-50 p-4 text-sm leading-6 text-stone-600">
        <strong className="text-stone-900">Guest Mode remains available.</strong> {cloudModeActive
          ? "Cloud mode saves locally first, then sends authenticated owner-scoped changes to the canonical cloud workspace."
          : "Local changes continue saving on this device whether you sign in or not."}
      </div>
    </section>
  );
}

function AiAccessPanel({ state }: { state: WebAiAccessState }) {
  const presentation = webAiAccessPresentation(state);
  return (
    <section
      className={`mt-6 rounded-xl border p-4 ${presentation.tone === "success" ? "border-violet-200 bg-violet-50" : "border-stone-200 bg-stone-50"}`}
      aria-labelledby="ai-access-heading"
    >
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">First Move AI · Web preview</p>
      <h2 id="ai-access-heading" className="mt-1 text-xl font-bold">{presentation.heading}</h2>
      <p className="mt-2 text-sm leading-6 text-stone-600">{presentation.summary}</p>
      {presentation.allowances.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-stone-700">
          {presentation.allowances.map((allowance) => <li key={allowance}>{allowance}</li>)}
        </ul>
      )}
      <p className="mt-3 text-sm leading-6 text-stone-600">
        We’re trying AI day planning and toothbrush photo checks on the web first.
        Both are optional. The iOS app currently has no AI features.
        Your <a className="underline underline-offset-2" href="mailto:support@firstmovestartsmall.com">feedback</a> will help us decide whether to bring either one to iOS.
      </p>
      <p className="mt-3 text-xs text-stone-500">We check your access before each live request. A request can count even if it fails.</p>
    </section>
  );
}

function phaseLabel(phase: CloudSetupPhase): string {
  if (phase === "preparing-backup") return "Preparing backup";
  if (phase === "importing") return "Importing";
  if (phase === "verifying") return "Verifying";
  if (phase === "cloud-copy-ready") return "Cloud copy ready";
  if (phase === "failed") return "Setup failed";
  return "Set up sync";
}

function formatSyncTime(value: string): string {
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime()) ? "Unknown" : timestamp.toLocaleString();
}
