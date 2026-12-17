import assert from "node:assert/strict";
import test from "node:test";

import { IOS_EMAIL_OTP_REDIRECT } from "../config.ts";
import { getTranslator } from "../i18n/i18n.ts";
import type { AuthState } from "./auth-state.ts";
import { createEmailCodeActions, resendSeconds } from "./email-code.ts";
import { handleAuthCallback } from "./callback.ts";

const owner = { id: "10000000-0000-4000-8000-000000000001", email: "owner@example.test" };
const deletion = { status: "authenticated", user: owner } as const;

function setup(state: AuthState = { status: "signed-out" }) {
  const sent: unknown[] = [];
  const verified: unknown[] = [];
  const response = {
    user: owner,
    current: owner,
    access_token: "fresh-session",
    refresh_token: "test-refresh",
    error: null as null | { status?: number; code?: string; message?: string },
    offline: false,
  };
  const actions = createEmailCodeActions(state, () => ({
    async getSession() {
      return { data: { session: { user: response.current, access_token: "prior" } }, error: null };
    },
    verifyOtp,
  }), () => ({
    async signInWithOtp(input) {
      sent.push(input);
      if (response.offline) throw Error("private-network-detail");
      return { error: response.error };
    },
    verifyOtp,
  }));

  async function verifyOtp(input: unknown) {
    verified.push(input);
    if (response.offline) throw Error("private-network-detail");
    return { data: { session: response }, error: response.error };
  }
  return { ...actions, sent, verified, response };
}

test("send and resend allow signup, trim the email and use the same dedicated marker", async () => {
  const { send, sent } = setup();
  for (const email of ["", "name", "a b@example.test"]) {
    assert.deepEqual(await send(email), { ok: false, error: "invalidEmail" });
  }
  const first = await send("  owner@example.test ");
  assert.ok(first.ok);
  await send(first.email);
  const request = {
    email: owner.email,
    options: { emailRedirectTo: IOS_EMAIL_OTP_REDIRECT, shouldCreateUser: true },
  };
  assert.deepEqual(sent, [request, request]);
  assert.deepEqual([0, 59_999, 60_000, 95_000].map((now) => resendSeconds(60_000, now)), [60, 1, 0, 0]);
});

test("verification handles typos, wrong/expired/reused codes and retry without returning secrets", async () => {
  const { verify, verified, response } = setup();
  for (const code of ["", "12345", "0123a456", "01234567890"]) {
    assert.deepEqual(await verify(owner.email, code), { ok: false, error: "invalidDigits" });
  }
  assert.equal(verified.length, 0);
  response.error = { status: 403, code: "otp_expired", message: "private detail" };
  const invalid = { ok: false, error: "invalidOrExpired" };
  assert.deepEqual(await verify(owner.email, "12345678"), invalid);
  response.error = null;
  assert.deepEqual(await verify(owner.email, " 00123456 "), { ok: true });
  assert.deepEqual(verified.at(-1), { email: owner.email, token: "00123456", type: "email" });
  response.access_token = "";
  assert.deepEqual(await verify(owner.email, "00123456"), invalid);
});

test("provider throttling and outages remain recoverable in either language", async () => {
  const { send, verify, response } = setup();
  for (const [status, error] of [[429, "rateLimited"], [503, "unavailable"], [0, "unavailable"]] as const) {
    response.error = { status, message: "private detail" };
    response.offline = status === 0;
    for (const result of [await send(owner.email), await verify(owner.email, "12345678")]) {
      assert.deepEqual(result, { ok: false, error });
    }
    const key = `components.forms.otp.${error}` as const;
    assert.match(getTranslator("en")(key), /[A-Z]/);
    assert.match(getTranslator("zh-Hans")(key), /[\u3400-\u9fff]/);
  }
});

test("only the signed-in account can obtain a deletion proof, without registering an address", async () => {
  const { send, verify, sent, verified, response } = setup(deletion);
  const other = { id: "20000000-0000-4000-8000-000000000002", email: "other@example.test" };
  await send(other.email);
  assert.deepEqual(sent, [{
    email: owner.email,
    options: { emailRedirectTo: IOS_EMAIL_OTP_REDIRECT, shouldCreateUser: false },
  }]);
  const denied = { ok: false, error: "accountChanged" };
  assert.deepEqual(await verify(other.email, "12345678"), denied);
  assert.equal(verified.length, 0);
  for (const user of [{ ...owner, id: other.id }, { ...owner, email: other.email }]) {
    response.user = user;
    assert.deepEqual(await verify(owner.email, "12345678"), denied);
  }
  response.user = owner;
  response.current = other;
  assert.deepEqual(await verify(owner.email, "12345678"), denied);
});

test("Guest and missing account email cannot send or verify any code", async () => {
  for (const state of [{ status: "guest" }, { status: "authenticated", user: { id: owner.id } }] as const) {
    const flow = setup(state);
    assert.equal((await flow.send(owner.email)).ok, false);
    assert.equal((await flow.verify(owner.email, "12345678")).ok, false);
    assert.deepEqual([flow.sent, flow.verified], [[], []]);
  }
});

test("the template marker cannot redeem callback credentials", async () => {
  let attempted = false;
  const exchange = async () => { attempted = true; return { error: null }; };
  const result = await handleAuthCallback(`${IOS_EMAIL_OTP_REDIRECT}?code=test`, {
    exchangeCodeForSession: exchange, setSession: exchange,
  });
  assert.equal(result.status, "invalid");
  assert.equal(attempted, false);
});
