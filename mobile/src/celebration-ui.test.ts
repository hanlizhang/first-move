import { componentsResources } from "./i18n/resources/components.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const providerSource = readFileSync(
  new URL("./components/celebration-provider.tsx", import.meta.url),
  "utf8",
);
const qaSource = readFileSync(
  new URL("./components/celebration-qa-panel.tsx", import.meta.url),
  "utf8",
);
const layoutSource = readFileSync(
  new URL("./app/_layout.tsx", import.meta.url),
  "utf8",
);
const appProviderSource = readFileSync(
  new URL("./app-state/app-provider.tsx", import.meta.url),
  "utf8",
);
const settingsSource = readFileSync(
  new URL("./app/(tabs)/settings.tsx", import.meta.url),
  "utf8",
);
const syncRuntimeSource = readFileSync(
  new URL("./cloud/sync-runtime.ts", import.meta.url),
  "utf8",
);
const focusSource = readFileSync(
  new URL("./app/(tabs)/focus.tsx", import.meta.url),
  "utf8",
);
const pixelScenesSource = readFileSync(
  new URL("./components/pixel-scenes.tsx", import.meta.url),
  "utf8",
);

test("one global renderer presents compact, daily, and milestone levels", () => {
  assert.equal((providerSource.match(/<CelebrationRenderer/g) ?? []).length, 1);
  assert.match(providerSource, /event\.level === 1/);
  assert.match(providerSource, /PointsCelebration/);
  assert.match(providerSource, /BlockingCelebration/);
  assert.match(providerSource, /ActiveDayCelebration/);
  assert.match(providerSource, /FocusCompletionCelebration/);
  assert.match(providerSource, /MilestoneCelebration/);
  assert.match(providerSource, /pointerEvents="none"/);
  assert.match(providerSource, /<Modal/);
});

test("related blocking rewards update one mounted presentation frame", () => {
  assert.equal((providerSource.match(/<BlockingCelebrationFrame/g) ?? []).length, 1);
  assert.match(providerSource, /event\.kind === "milestone"/);
  assert.match(providerSource, /event\.kind === "focus-completion"/);
});

test("reduced motion retains content while removing scale and rise motion", () => {
  assert.match(providerSource, /AccessibilityInfo\.isReduceMotionEnabled\(\)/);
  assert.match(providerSource, /"reduceMotionChanged"/);
  assert.match(providerSource, /reduceMotion \? 1 : 0\.94/);
  assert.match(providerSource, /reduceMotion \? 0 : 8/);
  assert.match(providerSource, /duration: reduceMotion \? 0 : 220/);
  assert.match(providerSource, /duration: reduceMotion \? 140 : 240/);
  assert.match(pixelScenesSource, /duration: reduceMotion \? 0 : 420/);
  assert.match(pixelScenesSource, /translateY: reduceMotion[\s\S]*?\? 0/);
  assert.match(providerSource, /forceReduceMotion=\{__DEV__ && previewReducedMotion\}/);
  assert.match(qaSource, /setPreviewReducedMotion\(!previewReducedMotion\)/);
});

test("Active Day and milestone moments use the shared pixel step scene and full-screen warm surfaces", () => {
  assert.match(providerSource, /import \{ PixelStepScene \} from "\.\/pixel-scenes\.tsx"/);
  assert.match(pixelScenesSource, /export function PixelStepScene/);
  assert.match(pixelScenesSource, /<PixelKitten/);
  assert.match(pixelScenesSource, /styles\.pixelPlatformOne/);
  assert.match(pixelScenesSource, /styles\.pixelPlatformTwo/);
  assert.match(pixelScenesSource, /styles\.pixelPlatformThree/);
  assert.match(pixelScenesSource, /styles\.rewardReveal/);
  assert.match(providerSource, /presentationStyle="overFullScreen"/);
  assert.match(providerSource, /styles\.dailyBackground/);
  assert.match(providerSource, /styles\.milestoneBackground/);
  assert.doesNotMatch(providerSource, /activeDaySheet|milestoneSheet/);
});

test("Focus completion is presentation-only and preserves normal Focus history", () => {
  assert.match(focusSource, /const \{ presentFocusCompletion \} = useCelebrations\(\)/);
  assert.match(focusSource, /completed\?\.status === "completed"[\s\S]*?presentFocusCompletion\(completed\)/);
  assert.match(focusSource, /candidate\?\.status === "completed" \|\| candidate\?\.status === "stopped"/);
  assert.match(focusSource, /if \(closedSession\) presentFocusCompletion\(closedSession\)/);
  assert.match(focusSource, /<SessionReview/);
  assert.doesNotMatch(focusSource, /previewCelebration|rewardEvents\.push|progress\.points/);
});

test("blocking celebrations expose a coherent summary and accessible Continue", () => {
  assert.match(providerSource, /accessibilityLabel=\{event\.accessibleLabel\}/);
  assert.match(providerSource, /AccessibilityInfo\.setAccessibilityFocus/);
  assert.match(providerSource, /accessibilityViewIsModal/);
  assert.match(providerSource, /accessibilityRole="button"/);
  assert.match(providerSource, /t\("components.celebration.continue"\)/);
  assert.equal(componentsResources.en["components.celebration.continue"], "Continue");
  assert.equal(componentsResources["zh-Hans"]["components.celebration.continue"], "继续");
});

test("the provider surrounds app state and derives only after a successful action mutation", () => {
  assert.ok(layoutSource.indexOf("<CelebrationProvider>") < layoutSource.indexOf("<AppProvider>"));
  assert.match(appProviderSource, /const trackedRecipe = \(current: AppState\)/);
  assert.match(appProviderSource, /presentWorkspaceTransition\(ownerKey, transitionBefore, next\)/);
  const updateBoundary = appProviderSource.slice(
    appProviderSource.indexOf("const updateLocalWorkspace = useCallback"),
    appProviderSource.indexOf("const buyCatItem = useCallback"),
  );
  assert.match(updateBoundary, /presentWorkspaceTransition/);
  assert.match(updateBoundary, /owner\.kind === "guest" && transitionBefore/);
  assert.match(appProviderSource, /presentConfirmedTransition\(before, after\)/);
  assert.match(syncRuntimeSource, /presentConfirmedTransition\?\./);
  assert.ok(
    syncRuntimeSource.indexOf("queue.save(this.record)") <
      syncRuntimeSource.indexOf("presentConfirmedTransition?."),
  );
  assert.doesNotMatch(
    appProviderSource.slice(appProviderSource.indexOf("const buyCatItem = useCallback")),
    /presentWorkspaceTransition/,
  );
});

test("Celebration QA is development-only and has no durable mutation path", () => {
  assert.match(settingsSource, /__DEV__ \? <CelebrationQaPanel \/>/);
  assert.match(qaSource, /if \(!__DEV__\) return null/);
  for (const preview of [
    "points",
    "active-day",
    "milestone",
    "combined",
    "focus-completed",
    "focus-stopped",
  ]) {
    assert.match(qaSource, new RegExp(`previewCelebration\\(\"${preview}\"\\)`));
  }
  assert.doesNotMatch(
    qaSource,
    /updateLocalWorkspace|buyCatItem|feedCatFood|AsyncStorage|syncRuntime|inventory\.items|progress\./,
  );
});


test("language presentation leaves celebration sound and timer identity unchanged", () => {
  const renderer = providerSource.slice(providerSource.indexOf("function CelebrationRenderer"), providerSource.indexOf("function BlockingCelebration("));
  assert.match(renderer, /const \{ t \} = useI18n\(\)/);
  assert.match(renderer, /const presentation = celebrationPresentation\(event, t\)/);
  assert.match(providerSource, /queue\.ownerKey \?\? "preview".*queue\.current\.id/);
  assert.match(providerSource, /\[soundKey, presentCelebration\]/);
  assert.match(providerSource, /\[event\.id, onDismiss, opacity, reduceMotion, rise, scale\]/);
  assert.match(providerSource, /\[event\.id, opacity, reduceMotion, scale\]/);
  assert.doesNotMatch(providerSource, /enqueue.*presentation|id:.*locale/);
});
