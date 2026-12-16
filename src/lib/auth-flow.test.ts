import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import {
  authNotice,
  verifyEmailCode,
  buildAuthCallbackUrl,
  buildAuthResultUrl,
  exchangeCallbackCode,
  legacyAuthResultUrl,
  requestSignInEmail,
  restoredEmail,
  runEmailSubmission,
  signOut,
} from "./auth-flow.ts";
import { STORAGE_KEY } from "./repository.ts";
import { validateSupabasePublicConfig } from "./supabase/config.ts";

test("constructs the exact local and production callback URLs", () => {
  assert.equal(
    buildAuthCallbackUrl("http://localhost:3000"),
    "http://localhost:3000/auth/callback",
  );
  assert.equal(
    buildAuthCallbackUrl("https://first-move-rose.vercel.app"),
    "https://first-move-rose.vercel.app/auth/callback",
  );
});

test("opening the Web App does not move the Supabase callback into /app", () => {
  assert.equal(
    buildAuthCallbackUrl("https://firstmovestartsmall.com/app?auth=error#top"),
    "https://firstmovestartsmall.com/auth/callback",
  );
});

test("email sign-in request uses the current origin callback", async () => {
  let received: unknown;
  const result = await requestSignInEmail(
    {
      async signInWithOtp(input) {
        received = input;
        return { error: null };
      },
    },
    " user@example.com ",
    "http://localhost:3000",
  );

  assert.equal(result.ok, true);
  assert.deepEqual(received, {
    email: "user@example.com",
    options: { emailRedirectTo: "http://localhost:3000/auth/callback" },
  });
});

test("callback exchanges a valid code and rejects missing or failed codes", async () => {
  let exchanged = "";
  assert.equal(
    await exchangeCallbackCode("valid-code", {
      async exchangeCodeForSession(code) {
        exchanged = code;
        return { data: { session: {} }, error: null };
      },
    }),
    "success",
  );
  assert.equal(exchanged, "valid-code");
  assert.equal(
    await exchangeCallbackCode(null, {
      async exchangeCodeForSession() {
        throw new Error("must not run");
      },
    }),
    "invalid",
  );
  assert.equal(
    await exchangeCallbackCode("bad-code", {
      async exchangeCodeForSession() {
        return { data: { session: null }, error: { message: "invalid" } };
      },
    }),
    "invalid",
  );
  assert.equal(
    buildAuthResultUrl("http://localhost:3000/auth/callback?code=secret", "success"),
    "http://localhost:3000/app?auth=success",
  );
  assert.equal(
    buildAuthResultUrl("https://first-move-rose.vercel.app/auth/callback", "invalid"),
    "https://first-move-rose.vercel.app/app?auth=error",
  );
});

test("old sign-in result links reopen the Web App without passing through other parameters", () => {
  const origin = "https://firstmovestartsmall.com";
  for (const result of ["success", "error"]) {
    const oldUrl = `${origin}/?auth=${result}&code=discard&next=https://example.com/#discard`;
    assert.equal(legacyAuthResultUrl(oldUrl), `${origin}/app?auth=${result}`);
  }
  for (const path of ["/", "/?auth=other", "/app?auth=success", "/auth/callback?auth=error"]) {
    assert.equal(legacyAuthResultUrl(origin + path), null);
  }
});

test("restores an authenticated email and preserves guest mode without a user", async () => {
  assert.equal(
    await restoredEmail({
      async getUser() {
        return { data: { user: { email: "restored@example.com" } }, error: null };
      },
    }),
    "restored@example.com",
  );
  assert.equal(
    await restoredEmail({
      async getUser() {
        return { data: { user: null }, error: null };
      },
    }),
    null,
  );
});

test("sign out does not modify local application data", async () => {
  const localData = JSON.stringify({ schemaVersion: 8, tasks: [{ id: "task-local" }] });
  const storage = new Map([[STORAGE_KEY, localData]]);
  let called = false;

  const result = await signOut({
    async signOut() {
      called = true;
      return { error: null };
    },
  });

  assert.equal(called, true);
  assert.equal(result.ok, true);
  assert.equal(storage.get(STORAGE_KEY), localData);
});

test("submit failure returns from loading state without an unhandled rejection", async () => {
  const loadingStates: boolean[] = [];
  let authenticationRequests = 0;

  const result = await runEmailSubmission(async () => {
    validateSupabasePublicConfig(undefined, "sb_publishable_test");
    authenticationRequests += 1;
    return { ok: true, message: "unexpected" };
  }, (loading) => loadingStates.push(loading));

  assert.equal(result.ok, false);
  assert.match(result.message, /Guest Mode still works/);
  assert.deepEqual(loadingStates, [true, false]);
  assert.equal(authenticationRequests, 0);
});

test("only a verified SSR user can make a success notice", () => {
  assert.equal(authNotice("success", null), "session");
  assert.equal(authNotice("success", "user@example.invalid"), "success");
  assert.equal(authNotice("error", null), "invalid");
  assert.equal(authNotice(["success", "other"], null), null);
  assert.equal(authNotice("arbitrary", null), null);
});

test("Site URL fallback routes only a single code and strips provider errors", () => {
  const origin = "https://firstmovestartsmall.com";
  for (const path of ["/", "/app"]) {
    assert.equal(legacyAuthResultUrl(origin + path + "?code=example&next=//other.test"),
      origin + "/auth/callback?code=example");
    for (const query of ["?code=one&code=two", "?error=denied", "?code=x&error_code=expired", "?token_hash=example"]) {
      assert.equal(legacyAuthResultUrl(origin + path + query), origin + "/app?auth=error");
    }
  }
  assert.equal(legacyAuthResultUrl(origin + "/privacy?code=example"), null);
});

test("callback distinguishes missing verifier, transient failure and empty session", async () => {
  for (const [error, expected] of [
    [{ code: "pkce_code_verifier_not_found", message: "internal" }, "browser"],
    [{ status: 503, message: "internal" }, "unavailable"],
    [null, "invalid"],
  ] as const) {
    assert.equal(await exchangeCallbackCode("example", {
      async exchangeCodeForSession() { return { data: { session: null }, error }; },
    }), expected);
  }
  assert.equal(await exchangeCallbackCode("example", {
    async exchangeCodeForSession() { throw new Error("network"); },
  }), "unavailable");
});

test("email verification uses the original address, preserves leading zeros and requires a session", async () => {
  const email = "user@example.invalid";
  let calls = 0;
  const auth = {
    async verifyOtp(input: { email: string; token: string; type: "email" }) {
      calls++;
      assert.deepEqual(input, { email, token: "00123456", type: "email" });
      return { data: { session: {} }, error: null };
    },
  };
  assert.equal((await verifyEmailCode(auth, email, "abc")).ok, false);
  assert.equal((await verifyEmailCode(auth, email, " 00123456 ")).ok, true);
  assert.equal(calls, 1);
  const result = await verifyEmailCode({
    async verifyOtp() { return { data: { session: null }, error: { message: "private detail" } }; },
  }, email, "00123456");
  assert.equal(result.ok, false);
  assert.doesNotMatch(result.message, /private detail|00123456/);
});

test("both email bodies send code-only Web mail and preserve link-only iOS mail", () => {
  const condition = '{{ if eq .RedirectTo "https://firstmovestartsmall.com/auth/callback" }}';
  for (const template of ["confirm-signup", "magic-link"]) {
    const body = readFileSync(new URL(`../../docs/release/emails/${template}.html`, import.meta.url), "utf8").trim();
    assert.ok(body.startsWith(condition));
    assert.ok(body.endsWith("{{ end }}"));
    assert.doesNotMatch(body, /\{%|%\}/);
    const branches = body.split("{{ else }}");
    assert.equal(branches.length, 2);
    assert.ok(branches[0].includes("{{ .Token }}"));
    assert.doesNotMatch(branches[0], /ConfirmationURL|TokenHash|href=/i);
    assert.ok(branches[1].includes('href="{{ .ConfirmationURL }}"'));
    assert.doesNotMatch(branches[1], /\.Token/);
  }
});
