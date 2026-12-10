import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getTranslator, type TranslationKey } from "./i18n/i18n.ts";


import { DIRECTIONS, INTENDED_DURATIONS, STUCK_STATES } from "./domain/models.ts";
import { FIRST_MOVE_TEMPLATES } from "./domain/templates.ts";
import { firstMoveDraftText } from "./i18n/flow-presenters.ts";

function assertCopy(source: string, key: TranslationKey, english: string): void {
  assert.ok(source.includes(`"${key}"`), `Route must render ${key}`);
  assert.equal(getTranslator("en")(key), english);
  assert.notEqual(getTranslator("zh-Hans")(key), english);
}

const source = readFileSync(
  new URL("./app/(tabs)/first-moves.tsx", import.meta.url),
  "utf8",
);
const pixelScenesSource = readFileSync(
  new URL("./components/pixel-scenes.tsx", import.meta.url),
  "utf8",
);
const pixelKittenSource = readFileSync(
  new URL("./components/pixel-kitten.tsx", import.meta.url),
  "utf8",
);
const tabsSource = readFileSync(
  new URL("./app/(tabs)/_layout.tsx", import.meta.url),
  "utf8",
);

test("First Move adds an illustration-led landing without changing the three guided steps", () => {
  assert.equal(STUCK_STATES.length, 6);
  assert.deepEqual(STUCK_STATES, [
    "scrolling and unable to stop",
    "in bed and unable to get up",
    "knows what to do but cannot start",
    "overwhelmed by a large task",
    "needs intentional rest",
    "unsure what is needed",
  ]);
  assert.equal(DIRECTIONS.length, 5);
  assert.deepEqual(INTENDED_DURATIONS, [2, 5, 10, 25]);
  assert.match(source, /type FlowStep = "landing" \| "stuck-state" \| "direction" \| "move"/);
  assert.match(source, /visualPreview === "step-1"[\s\S]*?\? "stuck-state"/);
  assert.match(source, /visualPreview === "step-2"[\s\S]*?\? "direction"/);
  assert.match(source, /visualPreview === "step-3"[\s\S]*?\? "move"/);
  assert.match(source, /if \(step === "landing"\)/);
  assert.match(source, /<SafeAreaView/);
  assertCopy(source, "routes.first_moves.feelingStuck.29bd8", "Feeling stuck?");
  assertCopy(source, "routes.first_moves.tryOneSmallActionToday.814dd", "Try one small action today.");
  assert.match(source, /<PixelKittenScene/);
  assert.doesNotMatch(source, /heroGlow/);
  assert.doesNotMatch(pixelScenesSource, /translateX/);
  assert.match(pixelScenesSource, /centerArtwork/);
  assert.match(pixelScenesSource, /hero/);
  assert.match(pixelScenesSource, /blinking=\{false\}/);
  assert.match(pixelScenesSource, /kittenSceneFloor/);
  assert.doesNotMatch(pixelKittenSource, /HeroSittingKitten/);
  assert.match(source, /landingCopy:[\s\S]*?flex: 23/);
  assert.match(source, /landingHero:[\s\S]*?flex: 52/);
  assert.match(source, /landingActionZone:[\s\S]*?flex: 25[\s\S]*?justifyContent: "flex-end"/);
  assertCopy(source, "routes.first_moves.startSmall.b1a59", "Start small");
  assert.match(source, /onPress=\{\(\) => setStep\("stuck-state"\)\}/);
  assert.match(source, /if \(!__DEV__ \|\| !visualPreview\) return undefined/);
  assert.match(source, /STUCK_STATES\.map/);
  assert.match(source, /DIRECTIONS\.map/);
  assert.match(source, /INTENDED_DURATIONS\.map/);
  assert.match(source, /setStep\("direction"\)/);
  assert.match(source, /setStep\("move"\)/);
});

test("First Move steps use illustrated choice tiles instead of settings rows", () => {
  const steps = source.slice(
    source.indexOf('{step === "stuck-state"'),
    source.indexOf("{notice ?", source.indexOf('{step === "stuck-state"')),
  );
  assert.match(steps, /style=\{styles\.flowSurface\}/);
  assert.match(steps, /style=\{styles\.choiceList\}/);
  assert.match(steps, /<StuckStateSymbol state=\{value\}/);
  assert.match(steps, /<PixelDirectionIcon direction=\{value\}/);
  assert.match(source, /tileChoice/);
  assert.doesNotMatch(source, /choiceChevron/);
  assert.doesNotMatch(steps, /<Card tone="primary">/);
});

test("First Move Step 3 is fixed by default with bounded exceptional overflow", () => {
  const moveStep = source.slice(
    source.indexOf('if (step === "move")'),
    source.indexOf("return (\n    <Screen", source.indexOf('if (step === "move")')),
  );
  assert.match(moveStep, /keyboardVisible \|\| fontScale > 1\.3 \|\| viewportHeight < 650/);
  assert.match(moveStep, /<KeyboardAvoidingView/);
  assert.match(moveStep, /needsOverflow \? \([\s\S]*?<ScrollView/);
  assert.match(moveStep, /numberOfLines=\{3\}/);
  assert.match(moveStep, /scrollEnabled/);
  assert.match(moveStep, /styles\.moveBottomActions/);
  assert.ok(moveStep.indexOf("routes.first_moves.saveThisFirstMove.c23ea") < moveStep.indexOf("routes.first_moves.changeDirection.70437"));
  assert.doesNotMatch(moveStep, /title="Choose one small move"/);
  assert.match(source, /textInput:[\s\S]*?height: 88[\s\S]*?maxHeight: 104/);
});

test("First Move controls retain accessibility, touch targets, and save semantics", () => {
  assert.match(source, /accessibilityRole=\{compact \? "radio" : "button"\}/);
  assert.match(source, /accessibilityState=\{\{ selected \}\}/);
  assert.match(source, /minHeight: touchTarget/);
  assertCopy(source, "routes.first_moves.firstMoveWording.1caf8", "First Move wording");
  assert.match(source, /maxLength=\{160\}/);
  assert.match(source, /setTemplateId\(undefined\)/);
  assert.match(source, /createPendingIntent\(state/);
  assert.match(source, /title=\{saving \? t\("routes\.first_moves\.saving\.56a22"\) : t\("routes\.first_moves\.saveThisFirstMove\.c23ea"\)\}/);
  for (const [key, label] of [
    ["routes.first_moves.chooseAnother.49adb", "Choose another"],
    ["routes.first_moves.makeDurationShorter.71c59", "Make duration shorter"],
    ["routes.first_moves.enterMyOwnMove.06052", "Enter my own move"],
    ["routes.first_moves.changeDirection.70437", "Change direction"],
    ["routes.first_moves.cancel.77dfd", "Cancel"],
  ] as const) {
    assertCopy(source, key, label);
  }
});

test("the primary bottom tab uses the singular accessible product label", () => {
  assert.match(
    tabsSource,
    /name="first-moves"[\s\S]*?tabBarAccessibilityLabel: tr?\("routes.navigation.firstMove.1fd58"\)[\s\S]*?title: tr?\("routes.navigation.firstMove.1fd58"\)/,
  );
  assert.doesNotMatch(tabsSource, /title: "First Moves"/);
});

test("the landing attention treatment respects reduced motion", () => {
  assert.match(pixelScenesSource, /AccessibilityInfo\.isReduceMotionEnabled\(\)/);
  assert.match(pixelScenesSource, /"reduceMotionChanged"/);
  assert.match(pixelScenesSource, /if \(!attention \|\| reduceMotion\) return undefined/);
  assert.match(pixelScenesSource, /accessibilityLabel=\{accessibilityLabel\}/);
  assert.equal((pixelScenesSource.match(/styles\.attentionPixel(?:One|Two|Four|Five)/g) ?? []).length, 4);
});

test("all five Directions use distinct reusable pixel pictograms", () => {
  assert.match(pixelScenesSource, /export function PixelDirectionIcon/);
  for (const symbol of [
    "laptopScreen",
    "homeRoof",
    "dumbbellBar",
    "controllerBody",
    "restMoon",
  ]) {
    assert.match(pixelScenesSource, new RegExp(`styles\\.${symbol}`));
  }
  assert.doesNotMatch(source, /directionPixel|DirectionSymbol/);
});

test("fresh First Move suggestions switch language by ID while edited and historical wording stays literal", () => {
  const template = FIRST_MOVE_TEMPLATES[0];
  assert.ok(template);
  const en = getTranslator("en");
  const zh = getTranslator("zh-Hans");
  assert.equal(firstMoveDraftText(template.id, template.text, en), template.text);
  assert.notEqual(firstMoveDraftText(template.id, template.text, zh), template.text);
  assert.match(firstMoveDraftText(template.id, template.text, zh), /[\u3400-\u9fff]/);
  for (const literal of [template.text, "我的手写任务", "{{label}} <my own task>"]) {
    assert.equal(firstMoveDraftText(undefined, literal, en), literal);
    assert.equal(firstMoveDraftText(undefined, literal, zh), literal);
    assert.equal(firstMoveDraftText("unknown-template", literal, zh), literal);
  }
  assert.match(source, /setTemplateId\(undefined\)/);
  assert.match(source, /moveText: draftText/);
  assert.match(source, /<Heading>\{pendingIntent\.moveText\}<\/Heading>/);
  assert.match(source, /if \(nextStep === "move"\)[\s\S]*?setTemplateId\(undefined\)[\s\S]*?setMoveText\(pendingIntent\.moveText\)/);
});
