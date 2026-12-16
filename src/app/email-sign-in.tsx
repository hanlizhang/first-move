"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { requestSignInEmail, runEmailSubmission, verifyEmailCode } from "@/lib/auth-flow";
import { createClient } from "@/lib/supabase/client";

interface EmailSignInProps {
  requestedEmail: string;
  onRequestChange: (email: string) => void;
}

export default function EmailSignIn({ requestedEmail, onRequestChange }: EmailSignInProps) {
  const router = useRouter();
  const [email, setEmail] = useState(requestedEmail);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const resendAt = useRef(0);
  const [error, setError] = useState("");
  const emailField = useRef<HTMLInputElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const busy = sending || verifying;

  useEffect(() => {
    if (!resendIn) return;
    const timer = window.setTimeout(() => {
      const secondsLeft = Math.ceil((resendAt.current - Date.now()) / 1000);
      setResendIn(Math.max(0, Math.min(resendIn - 1, secondsLeft)));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  useEffect(() => {
    if (requestedEmail && !busy) codeField.current?.focus();
  }, [requestedEmail, busy]);

  async function sendCode() {
    if (busy || resendIn) return;
    setError("");
    const result = await runEmailSubmission(
      () => requestSignInEmail(createClient().auth, email, window.location.origin),
      setSending,
    );
    if (!result.ok) {
      setError(result.message);
      return;
    }
    onRequestChange(email.trim());
    if (codeField.current) codeField.current.value = "";
    resendAt.current = Date.now() + 60_000;
    setResendIn(60);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!requestedEmail) return sendCode();
    if (!codeField.current) return;
    const code = codeField.current.value;
    codeField.current.value = "";
    setError("");
    const result = await runEmailSubmission(
      () => verifyEmailCode(createClient().auth, requestedEmail, code),
      setVerifying,
    );
    if (result.ok) router.replace("/app?auth=success", { scroll: false });
    else setError(result.message);
  }

  function changeEmail() {
    onRequestChange("");
    setResendIn(0);
    setError("");
    emailField.current?.focus();
    emailField.current?.select();
  }

  return (
    <form className="mt-4 max-w-md sm:mt-6" method="post" onSubmit={submit}>
      <div className="flex items-center justify-between">
        <label className="text-sm font-bold" htmlFor="sync-email">Email</label>
        {requestedEmail && (
          <button type="button" disabled={busy} onClick={changeEmail}
            className="-my-2 min-h-11 text-sm font-semibold underline underline-offset-4">
            Change email
          </button>
        )}
      </div>
      <input
        ref={emailField}
        id="sync-email"
        type="email"
        autoComplete="email"
        required
        readOnly={!!requestedEmail}
        disabled={busy}
        value={requestedEmail || email}
        onChange={(event) => {
          setEmail(event.target.value);
          setError("");
        }}
        className="mt-2 min-h-12 w-full rounded-lg border border-stone-300 px-3 py-2 text-base read-only:bg-stone-50 read-only:text-stone-700"
        placeholder="you@example.com"
      />
      {requestedEmail && (
        <div className="mt-3 sm:mt-5">
          <label className="block text-sm font-bold" htmlFor="sync-code">Verification code</label>
          <input
            ref={codeField}
            id="sync-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            pattern="[0-9]{6,10}"
            maxLength={10}
            disabled={busy}
            aria-describedby="code-hint sign-in-error"
            aria-invalid={!!error}
            onInput={() => setError("")}
            className="mt-2 min-h-12 w-full rounded-lg border border-stone-400 bg-white px-3 py-2 text-xl font-semibold tracking-[0.2em] tabular-nums focus:outline-2 focus:outline-offset-2 focus:outline-violet-500"
          />
          <p id="code-hint" className="mt-2 text-sm leading-5 text-stone-600" role="status">
            Enter the code from your latest email.
          </p>
        </div>
      )}
      <p id="sign-in-error" role="alert" className="mt-2 text-sm text-red-800 empty:hidden">{error}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 sm:mt-4 sm:gap-x-5">
        <button type="submit" disabled={busy}
          className="min-h-11 rounded-lg bg-violet-700 px-5 py-2 text-sm font-bold text-white disabled:opacity-60">
          {requestedEmail ? (verifying ? "Verifying…" : "Verify code") : (sending ? "Sending…" : "Send code")}
        </button>
        {requestedEmail && (
          <button type="button" disabled={busy || resendIn > 0} onClick={sendCode}
            className="min-h-11 text-sm font-semibold underline-offset-4 enabled:underline disabled:text-stone-600">
            {sending ? "Sending…" : resendIn ? `Resend in ${resendIn}s` : "Resend code"}
          </button>
        )}
      </div>
    </form>
  );
}
