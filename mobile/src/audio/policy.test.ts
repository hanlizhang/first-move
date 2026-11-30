import assert from "node:assert/strict";
import test from "node:test";

import { createEmptyState, type ActivitySession } from "../domain/models.ts";
import { cancelSession, getOpenSession, startCountdown } from "../domain/sessions.ts";
import {
  createCelebrationSoundGate,
  DEFAULT_SOUND_PREFERENCES,
  isFocusPurringEligible,
  parseSoundPreferences,
  sameFocusPlaybackSession,
} from "./policy.ts";

const startedAt = "2026-11-28T09:00:00.000Z";
const startedAtMs = Date.parse(startedAt);
const countdown: ActivitySession = {
  id: "focus-audio-test",
  mode: "countdown",
  direction: "Work & Study",
  label: "Start one small task",
  targetDurationMinutes: 2,
  status: "running",
  startedAt,
  lastResumedAt: startedAt,
  accumulatedElapsedMs: 0,
};

test("a sync clone or label edit cannot restart interrupted purring", () => {
  assert.equal(sameFocusPlaybackSession(countdown, { ...countdown }), true);
  assert.equal(sameFocusPlaybackSession(countdown, { ...countdown, label: "Renamed" }), true);
  for (const change of [
    { id: "another-session" }, { status: "paused" as const }, { mode: "stopwatch" as const },
    { startedAt: "2026-11-28T10:00:00.000Z" }, { lastResumedAt: "2026-11-28T10:00:00.000Z" },
    { accumulatedElapsedMs: 1000 }, { actualElapsedMs: 1000 }, { targetDurationMinutes: 5 },
  ]) assert.equal(sameFocusPlaybackSession(countdown, { ...countdown, ...change }), false);
  assert.equal(sameFocusPlaybackSession(countdown, undefined), false);
  assert.equal(sameFocusPlaybackSession(undefined, countdown), false);
  assert.equal(sameFocusPlaybackSession(undefined, undefined), true);
});

test("new installs and malformed preferences default to both sounds off", () => {
  for (const raw of [null, "", "broken JSON", "null", "[]", "true", "25", '"enabled"']) {
    assert.deepEqual(parseSoundPreferences(raw), DEFAULT_SOUND_PREFERENCES);
  }
  const preferences = parseSoundPreferences(null);
  preferences.celebrationMeow = true;
  assert.equal(DEFAULT_SOUND_PREFERENCES.celebrationMeow, false);
});

test("saved sound choices round-trip without accepting unrelated fields", () => {
  const preferences = { celebrationMeow: true, focusPurring: true, purringVolume: 0.4 };
  assert.deepEqual(parseSoundPreferences(JSON.stringify(preferences)), preferences);
  assert.deepEqual(
    parseSoundPreferences(JSON.stringify({ ...preferences, accountId: "ignored", version: 1 })),
    preferences,
  );
});

test("preference parser accepts only booleans and finite numeric volume", () => {
  assert.deepEqual(
    parseSoundPreferences('{"celebrationMeow":"true","focusPurring":1,"purringVolume":"0.8"}'),
    DEFAULT_SOUND_PREFERENCES,
  );
  assert.equal(parseSoundPreferences('{"purringVolume":1e999}').purringVolume, 0.25);
  assert.equal(parseSoundPreferences('{"purringVolume":-5}').purringVolume, 0);
  assert.equal(parseSoundPreferences('{"purringVolume":5}').purringVolume, 1);
  assert.equal(parseSoundPreferences('{"purringVolume":0}').purringVolume, 0);
});

test("countdown purring stops at its deadline before state reconciliation", () => {
  assert.equal(isFocusPurringEligible(countdown, startedAtMs + 119_999), true);
  assert.equal(isFocusPurringEligible(countdown, startedAtMs + 120_000), false);
  assert.equal(isFocusPurringEligible(countdown, startedAtMs + 500_000), false);
  assert.equal(countdown.status, "running");
});

test("purring respects accumulated time after a countdown resumes", () => {
  const resumed: ActivitySession = {
    ...countdown,
    accumulatedElapsedMs: 110_000,
    lastResumedAt: "2026-11-28T09:10:00.000Z",
  };
  const resumedAtMs = Date.parse(resumed.lastResumedAt!);
  assert.equal(isFocusPurringEligible(resumed, resumedAtMs + 9_999), true);
  assert.equal(isFocusPurringEligible(resumed, resumedAtMs + 10_000), false);
});

test("only running sessions permit purring, and a stopwatch has no countdown deadline", () => {
  const stopwatch: ActivitySession = { ...countdown, mode: "stopwatch", targetDurationMinutes: undefined };
  assert.equal(isFocusPurringEligible(stopwatch, startedAtMs + 86_400_000), true);
  for (const status of ["paused", "stopped", "completed"] as const) {
    assert.equal(isFocusPurringEligible({ ...countdown, status }, startedAtMs), false);
    assert.equal(isFocusPurringEligible({ ...stopwatch, status }, startedAtMs), false);
  }
  assert.equal(isFocusPurringEligible(undefined, startedAtMs), false);
  assert.equal(isFocusPurringEligible(countdown, Number.NaN), false);
  assert.equal(isFocusPurringEligible({ ...countdown, targetDurationMinutes: undefined }, startedAtMs), false);
});

test("cancelling a session leaves no eligible purring session", () => {
  const state = startCountdown(createEmptyState(), {
    direction: "Rest",
    durationMinutes: 2,
  }, startedAtMs, () => "cancel-audio");
  const cancelled = cancelSession(state, "cancel-audio");
  assert.equal(isFocusPurringEligible(getOpenSession(cancelled), startedAtMs), false);
});

test("one visible celebration sounds once across repeats and temporary absence", () => {
  const gate = createCelebrationSoundGate();
  assert.equal(gate.consume("guest:event-a", true), true);
  assert.equal(gate.consume("guest:event-a", true), false);
  assert.equal(gate.consume(undefined, true), false);
  assert.equal(gate.consume("guest:event-a", true), false);
  assert.equal(gate.consume("guest:event-b", true), true);
});

test("enabling sound or returning to the foreground never replays a consumed celebration", () => {
  const gate = createCelebrationSoundGate();
  assert.equal(gate.consume("guest:event-a", false), false);
  assert.equal(gate.consume("guest:event-a", true), false);
  assert.equal(gate.consume("guest:event-b", true), true);
  assert.equal(gate.consume("guest:event-b", false), false);
  assert.equal(gate.consume("guest:event-b", true), false);
  assert.equal(gate.consume("account:event-b", true), true);
});

test("the transient gate retains only a bounded recent presentation history", () => {
  const gate = createCelebrationSoundGate();
  for (let index = 0; index < 65; index += 1) {
    assert.equal(gate.consume(`event-${index}`, true), true);
  }
  assert.equal(gate.consume("event-1", true), false);
  assert.equal(gate.consume("event-64", true), false);
  assert.equal(gate.consume("event-0", true), true);
});
