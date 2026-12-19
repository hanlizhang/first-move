import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

import { IOS_EMAIL_OTP_REDIRECT, validateMobilePublicConfig } from "../config.ts";
import { createEmailCodeAuth } from "../supabase/email-code-auth.ts";
import { restoreAuthSession } from "./auth-state.ts";
import { createChunkedSecureStorage } from "./chunked-secure-storage.ts";
import { createEmailCodeActions } from "./email-code.ts";

test("Supabase persists the OTP sign-in across restarts and isolates deletion reauthentication", async (context) => {
  const user = { id: "90000000-0000-4000-8000-000000000001", email: "owner@example.test" };
  const values = new Map<string, string>();
  const storage = createChunkedSecureStorage({
    async getItemAsync(key) { return values.get(key) ?? null; },
    async setItemAsync(key, value) { values.set(key, value); },
    async deleteItemAsync(key) { values.delete(key); },
  });
  await storage.setItem("mobile-code-verifier", JSON.stringify("pending-legacy-link"));
  const beforeSend = new Map(values);

  const requests: unknown[] = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    switch (url.pathname) {
      case "/auth/v1/otp":
        requests.push([
          "send", url.searchParams.get("redirect_to"), body.email,
          body.create_user, Boolean(body.code_challenge),
        ]);
        return Response.json({});
      case "/auth/v1/verify":
        requests.push(["verify", body.email, body.type, body.token]);
        return Response.json({
          user,
          access_token: body.token === "01234567" ? "primary" : "proof",
          refresh_token: "test-refresh",
          expires_in: 3600,
        });
      case "/auth/v1/user":
        requests.push(["user", new Headers(init?.headers).get("authorization")]);
        return Response.json(user);
      default:
        requests.push(["unexpected", url.pathname]);
        return new Response(null, { status: 400 });
    }
  };
  context.mock.method(globalThis, "fetch", fakeFetch);
  const config = validateMobilePublicConfig({
    EXPO_PUBLIC_SUPABASE_URL: "https://project.example.test",
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-only",
  });
  function client() {
    return createClient(config.supabaseUrl, config.supabasePublishableKey, {
      auth: {
        storageKey: "mobile",
        storage,
        persistSession: true,
        flowType: "pkce",
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }).auth;
  }

  const primary = client();
  const isolated = () => createEmailCodeAuth(config);
  const events: string[] = [];
  const { data } = primary.onAuthStateChange((event) => {
    if (event !== "INITIAL_SESSION") events.push(event);
  });
  const login = createEmailCodeActions({ status: "signed-out" }, () => primary, isolated);
  assert.equal((await login.send(user.email)).ok, true);
  assert.deepEqual(values, beforeSend);
  assert.equal((await login.verify(user.email, "01234567")).ok, true);
  assert.deepEqual(events, ["SIGNED_IN"]);
  assert.equal(await storage.getItem("mobile-code-verifier"), JSON.stringify("pending-legacy-link"));
  data.subscription.unsubscribe();

  const restarted = client();
  assert.deepEqual(await restoreAuthSession(restarted), { type: "SESSION_RESTORED", user });
  const storedSession = new Map(values);
  const listener = restarted.onAuthStateChange((event) => {
    if (event !== "INITIAL_SESSION") events.push(event);
  });
  const deletion = createEmailCodeActions({ status: "authenticated", user }, () => restarted, isolated);
  assert.equal((await deletion.send(user.email)).ok, true);
  const result = await deletion.verify(user.email, "07654321");
  assert.ok(result.ok && result.deletionSession);
  assert.equal((await result.deletionSession.getSession()).data.session?.access_token, "proof");
  assert.equal((await restarted.getSession()).data.session?.access_token, "primary");
  assert.deepEqual(values, storedSession);
  assert.deepEqual(events, ["SIGNED_IN"]);
  listener.data.subscription.unsubscribe();
  assert.deepEqual(requests, [
    ["send", IOS_EMAIL_OTP_REDIRECT, user.email, true, true],
    ["verify", user.email, "email", "01234567"],
    ["user", "Bearer primary"],
    ["send", IOS_EMAIL_OTP_REDIRECT, user.email, false, true],
    ["verify", user.email, "email", "07654321"],
  ]);
});
