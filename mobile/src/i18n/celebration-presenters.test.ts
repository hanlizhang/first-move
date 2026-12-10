import assert from "node:assert/strict";
import test from "node:test";
import { celebrationPreviewEvent, deriveCelebrations, focusCompletionCelebration, type CelebrationEvent } from "../domain/celebrations.ts";
import { createEmptyState } from "../domain/models.ts";
import { getTranslator } from "./i18n.ts";
import { focusDurationSaved, positivePoints, presentCelebration } from "./celebration-presenters.ts";

const en = getTranslator("en");
const zh = getTranslator("zh-Hans");

test("locale presentation preserves identity, canonical data, and user text", () => {
  const event = focusCompletionCelebration({
    id: "session-test", mode: "countdown", direction: "Work & Study",
    label: "My notes 保持原文", status: "completed", startedAt: "2026-12-09T11:55:00.000Z",
    localDate: "2026-12-09", accumulatedElapsedMs: 300_000, actualElapsedMs: 300_000,
    endedAt: "2026-12-09T12:00:00.000Z", linkedIntentId: "move-1",
  })!;
  // Event data remains canonical; only display fields may differ after switching.
  const original = structuredClone(event);
  const english = presentCelebration(event, en);
  const chinese = presentCelebration(event, zh);
  assert.equal(english.id, chinese.id);
  assert.equal(english.sourceKey, chinese.sourceKey);
  assert.equal(english.focus, event.focus);
  assert.deepEqual(event, original);
  assert.equal(chinese.focus?.label, "My notes 保持原文");
  assert.notEqual(english.accessibleLabel, chinese.accessibleLabel);
});

test("milestones use translated item IDs and growth stages", () => {
  const event = celebrationPreviewEvent("combined");
  const english = presentCelebration(event, en);
  const chinese = presentCelebration(event, zh);
  assert.equal(english.milestone?.chapter, "Curious kitten");
  assert.equal(english.milestone?.reward, "Cat food unlocked");
  assert.ok(chinese.milestone?.chapter.includes("小猫"));
  assert.notEqual(chinese.milestone?.reward, english.milestone?.reward);
  assert.equal(chinese.points, 10);
  assert.equal(chinese.activeDayDelta, 1);
  assert.deepEqual(chinese.milestone?.unlockedItemIds, ["cat-food"]);
  assert.doesNotMatch(chinese.accessibleLabel, /Cat food|Curious kitten|Day 35|points/);
});

test("canonical milestone English copy stays unchanged across threshold and item-only unlocks", () => {
  for (const [beforeDays, afterDays] of [[2, 3], [20, 21], [27, 28], [34, 35], [49, 50], [99, 100]]) {
    const before = createEmptyState();
    before.progress.totalActiveDays = beforeDays!;
    const after = structuredClone(before);
    after.progress.totalActiveDays = afterDays!;
    for (const event of deriveCelebrations(before, after)) {
      const display = presentCelebration(event, en);
      assert.equal(display.milestone?.chapter, event.milestone?.chapter);
      assert.equal(display.milestone?.reward, event.milestone?.reward);
      assert.equal(display.accessibleLabel, event.accessibleLabel);
    }
  }
});

test("reward sources localize by protocol source IDs, with mixed sources remaining generic", () => {
  const base = celebrationPreviewEvent("points");
  const cases = [["task", "Task complete"], ["habit", "Habit checked"], ["morning", "Morning Start complete"], ["reflection", "Reflection saved"], ["session", "Focus complete"]];
  for (const [source, label] of cases) {
    const event: CelebrationEvent = { ...base, sourceKey: `${source}:id:2026-12-09` };
    assert.equal(presentCelebration(event, en).sourceLabel, label);
    assert.notEqual(presentCelebration(event, zh).sourceLabel, label);
  }
  assert.equal(presentCelebration({ ...base, sourceKey: "habit:h:date|task:t:date" }, en).sourceLabel, "Progress saved");
});

test("points and saved minutes handle singular, plural, rounding, and Chinese", () => {
  assert.equal(positivePoints(1, en), "+1 point");
  assert.equal(positivePoints(1.5, en), "+1.5 points");
  assert.equal(focusDurationSaved(0, en), "1 minute saved.");
  assert.equal(focusDurationSaved(120_000, en), "2 minutes saved.");
  assert.notEqual(positivePoints(1, zh), positivePoints(1, en));
  assert.notEqual(focusDurationSaved(120_000, zh), focusDurationSaved(120_000, en));
});
