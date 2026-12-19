import assert from "node:assert/strict";
import test from "node:test";

import {
  ACCOUNT_DELETION_RELEASE_VALUE,
  deletionIdentityFromVerifiedClaims,
  handleAccountDeletionInitiation,
} from "../../src/lib/account-deletion.ts";
import { initiateMobileAccountDeletion } from "../src/account-deletion/account-deletion.ts";
import { createEmailCodeActions } from "../src/auth/email-code.ts";

const OWNER = "10000000-0000-4000-8000-000000000001";
const OTHER = "20000000-0000-4000-8000-000000000002";
const NOW = 1_800_000_000;
const otp = (age: number) => ({ method: "otp", timestamp: NOW - age });
const refresh = { method: "token_refresh", timestamp: NOW };

// Exercise both sides of the HTTP contract without credentials, network or writes.
// Stub Supabase, the deletion RPC and worker.
async function submit(
  amr: unknown,
  { sessionUserId = OWNER, sub = OWNER, confirmation = "DELETE MY ACCOUNT" } = {},
) {
  const user = { id: OWNER, email: "owner@example.test" };
  const primary = { user, access_token: "original-session" };
  const actions = createEmailCodeActions(
    { status: "authenticated", user },
    () => ({
      async getSession() {
        return { data: { session: primary }, error: null };
      },
      async verifyOtp() { assert.fail("Reauthentication must not replace the primary session"); },
    }),
    () => ({
      async signInWithOtp() { assert.fail("No email should be sent"); },
      async verifyOtp() {
        const session = { user, access_token: "otp-session", refresh_token: "unused" };
        return { data: { session }, error: null };
      },
    }),
  );
  const verified = await actions.verify(user.email, "012345");
  assert.ok(verified.ok && verified.deletionSession);
  // Simulate an account switch between code entry and explicit confirmation.
  primary.user = { ...user, id: sessionUserId };

  const effects: string[] = [];
  let status: number | undefined;
  const outcome = await initiateMobileAccountDeletion({
    apiBaseUrl: "https://firstmove.test",
    expectedUserId: OWNER,
    confirmation,
    auth: verified.deletionSession,
    async request(url, init) {
      const request = new Request(url, init);
      assert.equal(request.url, "https://firstmove.test/api/account-deletion/initiate");
      assert.equal(request.method, "POST");
      assert.deepEqual(await request.clone().json(), { confirmation: "DELETE MY ACCOUNT" });
      const response = await handleAccountDeletionInitiation(request, {
        environment: { ACCOUNT_DELETION_INITIATION_ENABLED: ACCOUNT_DELETION_RELEASE_VALUE },
        now: () => new Date(NOW * 1_000),
        async verifyBearer(token) {
          assert.equal(token, "otp-session");
          return deletionIdentityFromVerifiedClaims(
            { id: OWNER },
            { sub, role: "authenticated", amr, iat: NOW },
          );
        },
        async initiate(userId) {
          effects.push(`initiate:${userId}`);
          return "initiated";
        },
        async attemptWorker(userId) {
          effects.push(`worker:${userId}`);
        },
      });
      status = response.status;
      return response;
    },
  });
  return { outcome, status, effects };
}

for (const event of [
  otp(0),
  otp(300),
  { method: "magiclink", timestamp: NOW },
  { method: "email/signup", timestamp: NOW },
]) {
  test(`${event.method} at age ${NOW - event.timestamp}s starts deletion only for the verified owner`, async () => {
    assert.deepEqual(await submit([event]), {
      outcome: "accepted",
      status: 202,
      effects: [`initiate:${OWNER}`, `worker:${OWNER}`],
    });
  });
}

for (const [reason, amr] of [
  ["301s old", [otp(301)]],
  ["future timestamp", [otp(-1)]],
  ["malformed timestamp", [{ method: "otp", timestamp: String(NOW) }]],
  ["missing AMR with fresh iat", undefined],
  ["email verification type used as an AMR method", [{ method: "email", timestamp: NOW }]],
  ["silent refresh", [refresh]],
  ["expired OTP followed by refresh", [otp(301), refresh]],
] as const) {
  test(`${reason} requires reauthentication without starting deletion`, async () => {
    assert.deepEqual(await submit(amr), {
      outcome: "reauthentication-required",
      status: 403,
      effects: [],
    });
  });
}

test("recent OTP cannot override a changed session, different subject or inexact confirmation", async () => {
  const recent = [otp(0)];
  assert.deepEqual(await submit(recent, { sessionUserId: OTHER }), {
    outcome: "denied", status: undefined, effects: [],
  });
  assert.deepEqual(await submit(recent, { sub: OTHER }), {
    outcome: "denied", status: 401, effects: [],
  });
  assert.deepEqual(await submit(recent, { confirmation: "DELETE MY ACCOUNT " }), {
    outcome: "confirmation-required", status: undefined, effects: [],
  });
});
