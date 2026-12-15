import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getTranslator, type TranslationKey } from "./i18n/i18n.ts";
import { habitScheduleLabel, weekdayLabel } from "./i18n/flow-presenters.ts";
import type { HabitSchedule } from "./domain/models.ts";

function assertCopy(source: string, key: TranslationKey, english: string): void {
  assert.ok(source.includes(`"${key}"`), `Route must render ${key}`);
  assert.equal(getTranslator("en")(key), english);
  assert.notEqual(getTranslator("zh-Hans")(key), english);
}

const tasksSource = readFileSync(new URL("./app/tasks.tsx", import.meta.url), "utf8");
const habitsSource = readFileSync(new URL("./app/habits.tsx", import.meta.url), "utf8");
const todaySource = readFileSync(
  new URL("./app/(tabs)/today.tsx", import.meta.url),
  "utf8",
);

test("Today exposes dedicated Mobile Tasks and Habits screens", () => {
  assert.match(todaySource, /router\.push\("\/tasks"\)/);
  assert.match(todaySource, /router\.push\("\/habits"\)/);
  assertCopy(tasksSource, "routes.tasks.tasks.090ec", "Tasks");
  assertCopy(habitsSource, "routes.habits.habits.45ab3", "Habits");
});

test("Task and Habit controls preserve owner-scoped updates without internal UI", () => {
  for (const source of [tasksSource, habitsSource]) {
    assert.match(source, /updateLocalWorkspace/);
    assert.match(source, /workspaceEditable/);
    assert.doesNotMatch(source, /Storage boundary|Supabase UUID|owner-scoped retry queue|canonical/);
    assert.doesNotMatch(source, /Canonical cloud · read-only/);
    assert.doesNotMatch(source, /\.rpc\(/);
  }
  assert.match(tasksSource, /toggleTaskCompletion/);
  assert.match(tasksSource, /softDeleteTask/);
  assert.match(habitsSource, /toggleHabitCompletion/);
  assert.match(habitsSource, /softDeleteHabit/);
});

test("the ordinary Tasks list renders only active or current-date completed Tasks", () => {
  assert.match(tasksSource, /isTaskVisibleToday\(task, today\)/);
  assert.match(tasksSource, /\{visibleTasks\.length\}/);
  assert.match(tasksSource, /visibleTasks\.map/);
  assertCopy(tasksSource, "routes.tasks.noActiveTasks.5f739", "No active Tasks");
});

test("hidden Tasks cannot remain selected in the ordinary Tasks editor", () => {
  assert.match(tasksSource, /const requestedTask = visibleTasks\.find/);
  assert.match(tasksSource, /editingId\s+\? visibleTasks\.find/);
  assert.match(
    tasksSource,
    /if \(editingId && !editingTask\) \{\s+setEditingId\(undefined\);\s+setTitle\(""\);\s+setDirection\(DIRECTIONS\[0\]\);/,
  );
  assert.match(tasksSource, /const editorTitle = editingId && !editingTask \? "" : title/);
  assert.match(tasksSource, /const editing = editingTask\?\.id/);
});

test("weekday presentation switches language without changing the saved schedule", () => {
  const schedule: HabitSchedule = { kind: "weekdays", weekdays: ["mon", "wed", "fri"] };
  const en = getTranslator("en");
  const zh = getTranslator("zh-Hans");
  assert.equal(weekdayLabel("sun", en), "Sun");
  assert.equal(weekdayLabel("sun", zh), "周日");
  assert.equal(habitScheduleLabel(schedule, en), "Mon, Wed, Fri");
  assert.equal(habitScheduleLabel(schedule, zh), "周一、周三、周五");
  assert.deepEqual(schedule.weekdays, ["mon", "wed", "fri"]);
  assert.equal(habitScheduleLabel({ kind: "daily" }, en), "Daily");
  assert.equal(habitScheduleLabel({ kind: "daily" }, zh), "每天");
  assert.match(tasksSource, /\{task\.title\}/);
  assert.match(habitsSource, /\{habit\.title\}/);
});
