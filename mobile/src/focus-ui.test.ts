import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getTranslator, type TranslationKey } from "./i18n/i18n.ts";
import { newFocusLabel } from "./i18n/flow-presenters.ts";


import { createEmptyState, DIRECTIONS, FOCUS_COUNTDOWN_PRESETS } from "./domain/models.ts";
import { buildFocusLinkOptions, findFocusLinkOption, focusLinkFields } from "./domain/focus.ts";
import { startCountdown, startStopwatch } from "./domain/sessions.ts";

function assertCopy(source: string, key: TranslationKey, english: string): void {
  assert.ok(source.includes(`"${key}"`), `Route must render ${key}`);
  assert.equal(getTranslator("en")(key), english);
  assert.notEqual(getTranslator("zh-Hans")(key), english);
}

const source = readFileSync(
  new URL("./app/(tabs)/focus.tsx", import.meta.url),
  "utf8",
);
const pickerSource = readFileSync(
  new URL("./components/focus-link-picker.tsx", import.meta.url),
  "utf8",
);
const celebrationSource = readFileSync(
  new URL("./components/celebration-provider.tsx", import.meta.url),
  "utf8",
);
const tabsSource = readFileSync(
  new URL("./app/(tabs)/_layout.tsx", import.meta.url),
  "utf8",
);

test("a pending First Move is primary while every existing Focus entry path remains available", () => {
  assertCopy(source, "routes.focus.yourFirstMove.14a76", "YOUR FIRST MOVE");
  assertCopy(source, "routes.focus.startThisMove.f9f4e", "Start this move");
  assertCopy(source, "routes.focus.startADifferentFocus.ab3d6", "Start a different focus");
  assert.match(source, /type FocusSetupMode = "countdown" \| "stopwatch"/);
  assertCopy(source, "routes.focus.startCountdownFocus.e229d", "Start countdown focus");
  assertCopy(source, "routes.focus.startStopwatchFocus.ea30b", "Start stopwatch focus");
  assert.equal((source.match(/title=\{t\("routes\.focus\.startFocus\.ad2ee"\)\}/g) ?? []).length, 2);
  const idleCompositionStart = source.indexOf(
    "{pendingIntent ?",
    source.indexOf("return (", source.indexOf("if (localWorkspaceStatus")),
  );
  const idleComposition = source.slice(
    idleCompositionStart,
    source.indexOf("\n\n    </FocusPage>", idleCompositionStart),
  );
  const pendingCardIndex = idleComposition.indexOf("PendingFirstMoveCard");
  assert.ok(
    pendingCardIndex <
      idleComposition.indexOf("setStandaloneSetupForIntentId", pendingCardIndex),
  );
  assert.match(
    idleComposition,
    /standaloneSetupForIntentId === pendingIntent\.id[\s\S]*?focusSetup/,
  );
  assert.match(idleComposition, /:\s*\(\s*focusSetup\s*\)/);
  assert.doesNotMatch(source, /cancelPendingIntent/);
});

test("Start this move inherits wording, Direction, duration, and intent through the existing engine", () => {
  assert.match(
    source,
    /startCountdownFromIntent\(state, pendingIntent\.id, current\)/,
  );
  const pendingCard = source.slice(
    source.indexOf("function PendingFirstMoveCard"),
    source.indexOf("function LinkedFirstMoveResult"),
  );
  assert.match(pendingCard, /\{intent\.moveText\}/);
  assert.match(
    pendingCard,
    /directionLabel\(intent\.direction, t\)[\s\S]*?routes\.focus\.minuteDuration[\s\S]*?count: intent\.intendedDurationMinutes/,
  );
  assert.match(pendingCard, /<PixelFocusRing/);
  assert.match(pendingCard, /size=\{ringSize\}/);
  assert.match(pendingCard, /pose="sleeping"/);
  assert.match(pendingCard, /numberOfLines=\{2\}/);
  assert.match(source, /pendingMoveTitle:[\s\S]*?fontSize: 18[\s\S]*?lineHeight: 22/);
  assert.match(source, /focusSleepingKitten:[\s\S]*?aspectRatio: 160 \/ 110[\s\S]*?width: 256/);
  assert.doesNotMatch(
    source.match(/focusSleepingKitten:[\s\S]*?\n  \},/)?.[0] ?? "",
    /overflow: "hidden"/,
  );
});

test("linked active Focus keeps the timer and First Move context dominant", () => {
  const active = source.slice(
    source.indexOf("function ActiveSessionCard"),
    source.indexOf("function countdownProgress"),
  );
  assert.ok(active.indexOf("routes.focus.yourFirstMove.14a76") < active.indexOf("{session.label}"));
  assert.ok(active.indexOf("{session.label}") < active.indexOf("<PixelFocusRing"));
  assert.ok(active.indexOf("{session.label}") < active.indexOf('pose="sleeping"'));
  assert.match(active, /session\.linkedIntentId/);
  assert.match(active, /directionLabel\(session\.direction, t\)/);
  assert.match(active, /session\.targetDurationMinutes/);
  assert.match(active, /numberOfLines=\{2\}/);
  assertCopy(active, "routes.focus.stopAndSave.4c004", "Stop and save");
  assertCopy(active, "routes.focus.cancelThisSession.d7b11", "Cancel this session");
  assert.match(source, /activeSessionInfo:[\s\S]*?width: "100%"/);
  assert.match(source, /activeSessionTitle:[\s\S]*?width: "100%"/);
  assert.equal((source.match(/style=\{styles\.focusSleepingKitten\}/g) ?? []).length, 4);
});

test("linked results offer Done, Keep going, and Another First Move without a second timer", () => {
  assert.match(source, /function LinkedFirstMoveResult/);
  assertCopy(source, "routes.focus.youMadeTheFirstMove.c7e68", "You made the first move.");
  assertCopy(source, "routes.focus.youStoppedWhenYouChoseYourTime.5930e", "You stopped when you chose. Your time is saved.");
  assert.match(source, /routes\.focus\.actualFocusTimeFormatdurationSessionActualelapsedms\.e7691/);
  assertCopy(source, "routes.focus.done.e9b45", "Done");
  assertCopy(source, "routes.focus.keepGoing.6902b", "Keep going");
  assertCopy(source, "routes.focus.anotherFirstMove.6490d", "Another First Move");
  assert.match(source, /acknowledgeSession\(state, linkedResultSession\.id, current\)/);
  assert.match(source, /continueLinkedSession\(state, linkedResultSession\.id, current\)/);
  assert.match(source, /router\.push\("\/\(tabs\)\/first-moves"\)/);
  assert.doesNotMatch(source, /setInterval[\s\S]*?function LinkedFirstMoveResult[\s\S]*?setInterval/);
});

test("linked completion reuses one celebration overlay and preserves owner persistence boundaries", () => {
  assertCopy(celebrationSource, "components.celebration.madeFirstMove", "You made the first move.");
  assertCopy(celebrationSource, "components.celebration.stoppedWhenChose", "You stopped when you chose.");
  assert.match(celebrationSource, /FirstMoveCelebrationContext/);
  assert.equal((celebrationSource.match(/<Modal/g) ?? []).length, 1);
  assert.doesNotMatch(source, /<Modal|AsyncStorage|localWorkspaceKey|cloudCacheKey/);
  assert.match(source, /updateLocalWorkspace/);
});

test("Mobile Focus makes persistence automatic and review optional", () => {
  assert.match(source, /routes\.focus\.actualFocusTimeFormatdurationSessionActualelapsedms\.e7691/);
  assertCopy(source, "routes.focus.editDetails.4173a", "Edit details");
  assertCopy(source, "routes.focus.saveChanges.17935", "Save changes");
  assert.doesNotMatch(source, /Save session/);
  assert.doesNotMatch(source, /Saved automatically/);
});

test("Focus completion feedback follows only newly completed or stopped saved sessions", () => {
  assert.match(source, /useCelebrations/);
  assert.match(source, /presentFocusCompletion\(completed\)/);
  assert.match(source, /candidate\?\.status === "completed" \|\| candidate\?\.status === "stopped"/);
  assert.match(source, /if \(closedSession\) presentFocusCompletion\(closedSession\)/);
  assert.match(source, /cancelSession\(state, openSession\.id\)/);
  assert.doesNotMatch(
    source.slice(source.indexOf("onCancel={() =>"), source.indexOf("onPause={() =>")),
    /presentFocusCompletion/,
  );
  assert.match(source, /<SessionReview/);
});

test("Focus links use the current owner workspace without exposing sync internals", () => {
  assert.match(source, /buildFocusLinkOptions\(localWorkspace, today\)/);
  assert.doesNotMatch(source, /canonicalState/);
  assert.doesNotMatch(source, /Storage boundary|UUID|canonical responses|queue in order/);
  assert.doesNotMatch(pickerSource, /Canonical item|Working item/);
});

test("Focus uses one compact searchable linked-item field", () => {
  assert.match(source, /FocusLinkPicker/);
  assert.doesNotMatch(source, /function LinkPicker/);
  assertCopy(pickerSource, "components.forms.focusLink.searchA11y", "Search Tasks and Habits");
  assertCopy(pickerSource, "components.forms.focusLink.none", "No linked item");
  assertCopy(pickerSource, "components.forms.focusLink.tasks", "Tasks");
  assertCopy(pickerSource, "components.forms.focusLink.habits", "Habits");
  assertCopy(pickerSource, "components.forms.focusLink.selected", "Selected");
  assertCopy(source, "routes.focus.currentLinkedItemRetained.6dc90", "Current linked item retained");
  assert.doesNotMatch(pickerSource, /Current relationship|Unavailable for new links/);
  assert.doesNotMatch(pickerSource, /standalone|Session/);
  assertCopy(pickerSource, "components.forms.focusLink.withoutLink", "Continue without a link");
});

test("idle Focus uses one accessible mode selector and preserves both setup states", () => {
  assert.match(source, /useState<FocusSetupMode>\("countdown"\)/);
  assert.match(source, /accessibilityRole="tablist"/);
  assert.match(source, /accessibilityRole="tab"/);
  assert.match(source, /accessibilityState=\{\{ selected \}\}/);
  assert.match(source, /accessibilityElementsHidden=\{mode !== "countdown"\}/);
  assert.match(source, /accessibilityElementsHidden=\{mode !== "stopwatch"\}/);
  assert.match(source, /hiddenSetup: \{ display: "none" \}/);
  assert.match(source, /focusSetupMode: \{ flex: 1 \}/);
  assert.match(
    source,
    /style=\{\[styles\.focusSetupMode, mode !== "countdown" && styles\.hiddenSetup\]\}/,
  );
});

test("idle Focus centers the shared ring and Start action before secondary configuration", () => {
  const countdown = source.slice(
    source.indexOf("function CountdownSetup"),
    source.indexOf("function StopwatchSetup"),
  );
  assert.match(source, /import \{ PixelFocusRing \} from "\.\.\/\.\.\/components\/pixel-scenes\.tsx"/);
  assert.match(source, /const focusParentWidth = Math\.min\(viewportWidth - spacing\.md \* 2, 420\)/);
  assert.match(source, /focusParentWidth \* 0\.78/);
  assert.match(source, /viewportHeight \* 0\.33/);
  assert.doesNotMatch(source, /activePresentation/);
  assert.match(countdown, /size=\{ringSize\}/);
  assert.match(countdown, /value=\{duration === undefined \? "--:--" : formatDuration\(duration \* 60_000\)\}/);
  assert.ok(countdown.indexOf("<PixelFocusRing") < countdown.indexOf("routes.focus.startFocus.ad2ee"));
  assert.ok(countdown.indexOf("routes.focus.startFocus.ad2ee") < countdown.indexOf("secondaryConfiguration"));
  assert.ok(countdown.indexOf("routes.focus.editFocus.7186c") < countdown.indexOf("FOCUS_COUNTDOWN_PRESETS.map"));
  assert.match(countdown, /accessibilityLabel=\{t\("routes\.focus\.editFocusDurationUndefinedCheckCustomTime\.3581c", \{ durationDescription: duration === undefined/);
  assert.match(countdown, /t\("routes\.focus\.durationMinutesCountdown\.12897", \{ count: duration \}\)/);
  assert.ok(countdown.indexOf("FOCUS_COUNTDOWN_PRESETS.map") < countdown.indexOf("routes.focus.mode.a7b93"));
  assert.match(countdown, /pose="sleeping"/);
  assert.match(source, /focusPageContent:[\s\S]*?alignItems: "center"/);
  assert.match(source, /timerPresentation:[\s\S]*?alignItems: "center"/);
  assert.match(source, /idleRingStage:[\s\S]*?width: "100%"/);
  assert.match(source, /focusStartButton: \{ maxWidth: 320, width: "100%" \}/);
  assert.match(source, /focusSleepingKitten:[\s\S]*?aspectRatio: 160 \/ 110[\s\S]*?width: 256/);
  assert.doesNotMatch(source, /<Screen eyebrow="Focus"/);
});

test("the last Focus review lives below a protected first viewport", () => {
  const page = source.slice(
    source.indexOf("function FocusPage"),
    source.indexOf("function ActiveSessionCard"),
  );
  assert.match(source, /const idleSessionReview =/);
  assert.match(source, /secondary=\{idleSessionReview\}/);
  assert.match(source, /visualPreview === "idle-with-history"/);
  assert.match(page, /secondary \? \([\s\S]*?<ScrollView/);
  assert.ok(page.indexOf("focusProtectedViewport") < page.indexOf("focusHistorySection"));
  assert.match(page, /minHeight: viewportHeight/);
  assert.match(source, /focusHistorySection:[\s\S]*?borderTopWidth: StyleSheet\.hairlineWidth/);
});

test("normal Focus states use a fixed page and only exceptional content can scroll", () => {
  const page = source.slice(
    source.indexOf("function FocusPage"),
    source.indexOf("function ActiveSessionCard"),
  );
  assert.match(source, /const requiresFocusOverflow = fontScale > 1\.3 \|\| viewportHeight < 600/);
  assert.match(page, /scroll \? \([\s\S]*?<ScrollView/);
  assert.match(page, /:\s*\(\s*<View style=\{styles\.focusPageContent\}>/);
  assert.match(source, /title=\{openSession \? undefined : t\("routes\.focus\.focus\.fe7f5"\)\}/);
  assert.match(source, /\{notice && !openSession \?/);
  assert.match(source, /numberOfLines=\{3\}/);
  assert.match(source, /configurationScroller: \{ flexShrink: 1, maxHeight: 260 \}/);
  assert.match(tabsSource, /hideFocusTabs[\s\S]*?display: "none"/);
  assert.match(tabsSource, /getOpenSession\(localWorkspace\)/);
});

test("Countdown keeps every preset, secondary custom input, and existing start semantics", () => {
  assert.deepEqual(FOCUS_COUNTDOWN_PRESETS, [2, 5, 10, 25, 50]);
  assert.match(source, /FOCUS_COUNTDOWN_PRESETS\.map/);
  assert.match(source, /<ChoiceButton\s+balanced\s+compact/);
  assert.match(source, /choiceBalanced: \{ flexBasis: "29%", flexGrow: 1 \}/);
  assert.match(source, /label=\{t\("routes\.focus\.minutesMin\.d039e", \{ count: minutes \}\)\}/);
  assertCopy(source, "routes.focus.custom.081ae", "Custom");
  assert.match(source, /summary=\{customMinutes && customDuration \? t\("routes\.focus\.customdurationMin\.29684", \{ count: customDuration \}\) : undefined\}/);
  assert.match(source, /parseFocusDurationInput\(customMinutes\)/);
  assert.match(source, /disabled=\{disabled \|\| duration === undefined\}/);
  assert.match(source, /durationMinutes: duration/);
  assert.match(source, /\.\.\.focusLinkFields\(linkKey\)/);
});

test("optional setup details retain title, linked item, and all compact Directions", () => {
  assert.deepEqual(DIRECTIONS, [
    "Work & Study",
    "Daily Life",
    "Exercise & Movement",
    "Intentional Entertainment",
    "Rest",
  ]);
  assertCopy(source, "routes.focus.details.dc3de", "Details");
  assert.match(source, /function SetupDetails/);
  assertCopy(source, "routes.focus.activityTitleOptional.5eebc", "Activity title (optional)");
  assertCopy(source, "routes.focus.linkToATaskOrHabitOptional.17aa9", "Link to a Task or Habit (optional)");
  assert.match(source, /<DirectionPicker compact/);
  assert.match(source, /DIRECTIONS\.map/);
  assert.match(source, /choiceCompact/);
  assert.match(source, /setDetailsExpanded\(true\)/);
});

test("generic Focus configuration is clearly exposed as an edit action", () => {
  const countdown = source.slice(
    source.indexOf("function CountdownSetup"),
    source.indexOf("function StopwatchSetup"),
  );
  const stopwatch = source.slice(
    source.indexOf("function StopwatchSetup"),
    source.indexOf("function SetupDetails"),
  );
  assertCopy(countdown, "routes.focus.editFocus.7186c", "Edit focus");
  assert.match(countdown, /summary=\{duration === undefined \? t\("routes\.focus\.checkCustomTime\.d1842"\) : t\("routes\.focus\.durationMinCountdown\.a798c", \{ count: duration \}\)\}/);
  assertCopy(stopwatch, "routes.focus.editFocus.7186c", "Edit focus");
  assertCopy(stopwatch, "routes.focus.editFocusStopwatch.8a9a2", "Edit focus. Stopwatch");
  assertCopy(stopwatch, "routes.focus.stopwatch.15bd6", "Stopwatch");
  assert.doesNotMatch(source, /Duration · Mode · Details|Mode · Details/);
});

test("Focus setup prioritizes Start and removes implementation copy", () => {
  const countdown = source.slice(
    source.indexOf("function CountdownSetup"),
    source.indexOf("function StopwatchSetup"),
  );
  const stopwatch = source.slice(
    source.indexOf("function StopwatchSetup"),
    source.indexOf("function SetupDetails"),
  );
  assert.ok(countdown.indexOf("routes.focus.startFocus.ad2ee") < countdown.indexOf("<DetailsDisclosure"));
  assert.ok(stopwatch.indexOf("routes.focus.startFocus.ad2ee") < stopwatch.indexOf("<DetailsDisclosure"));
  assert.doesNotMatch(source, />Standalone<|"Standalone|ActivityIntent relationship|Session engine|saved local Session|Relationship"/);
  assert.match(source, /startCountdown\(state, input, current, undefined, references\)/);
  assert.match(source, /startStopwatch\(state, input, current, undefined, references\)/);
  assert.match(source, /startCountdownFromIntent\(state, pendingIntent\.id, current\)/);
});

test("only new unnamed Focus sessions use a translated default", () => {
  const en = getTranslator("en");
  const zh = getTranslator("zh-Hans");
  assert.equal(newFocusLabel("", "countdown", en), "Focus time");
  assert.equal(newFocusLabel("", "stopwatch", en), "Tracked time");
  assert.equal(newFocusLabel("", "countdown", zh), "专注时间");
  assert.equal(newFocusLabel("", "stopwatch", zh), "记录时间");
  for (const label of ["Focus time", "我的任务", "  personal wording  "]) {
    assert.equal(newFocusLabel(label, "countdown", zh), label);
    assert.equal(newFocusLabel(label, "stopwatch", en), label);
  }
  assert.equal((source.match(/label: newFocusLabel\(/g) ?? []).length, 2);
  assert.match(source, /useState\(session\.label\)/);
  assert.match(source, /\{session\.label\}/);
  assert.match(source, /renderMessage\(notice\)/);
  assert.match(source, /renderMessage\(error\)/);
});

test("blank linked Focus titles retain the Task or Habit title in either mode and language", () => {
  const timestamp = "2026-12-10T12:00:00.000Z";
  const state = createEmptyState();
  state.tasks = [{
    id: "test-task", title: "My own Task title", direction: "Work & Study", order: 0,
    createdAt: timestamp, updatedAt: timestamp, completedOn: [],
  }];
  state.habits = [{
    id: "test-habit", title: "我自己写的习惯", direction: "Daily Life", schedule: { kind: "daily" },
    createdAt: timestamp, updatedAt: timestamp, completedOn: [],
  }];
  const options = buildFocusLinkOptions(state, "2026-12-10");
  for (const option of options) {
    for (const mode of ["countdown", "stopwatch"] as const) {
      for (const language of ["en", "zh-Hans"] as const) {
        for (const inputLabel of ["", "   "]) {
          const label = newFocusLabel(inputLabel, mode, getTranslator(language), findFocusLinkOption(options, option.key)?.title);
          const input = { label, direction: option.direction, ...focusLinkFields(option.key) };
          const next = mode === "countdown"
            ? startCountdown(state, { ...input, durationMinutes: 2 }, Date.parse(timestamp), () => "session")
            : startStopwatch(state, input, Date.parse(timestamp), () => "session");
          assert.equal(next.sessions[0]?.label, option.title);
          assert.equal(next.sessions[0]?.linkedTaskId ?? next.sessions[0]?.linkedHabitId, option.id);
        }
        assert.equal(newFocusLabel("My override", mode, getTranslator(language), option.title), "My override");
      }
    }
  }
  assert.equal((source.match(/newFocusLabel\(label, "(?:countdown|stopwatch)", t, findFocusLinkOption\(linkOptions, linkKey\)\?\.title\)/g) ?? []).length, 2);
});
