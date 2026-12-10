import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { CAT_INTERACTION_CAPTIONS } from "../domain/cat-interactions.ts";
import { CAT_REACTION_CAPTIONS, catReactionCaption } from "../domain/cat.ts";
import { catCaptionFromEnglish, catItemNameMessage } from "./labels.ts";
import { getTranslator } from "./i18n.ts";
import { m, renderMessage } from "./messages.ts";
import { overviewResources } from "./resources/overview.ts";

const english = getTranslator("en");
const chinese = getTranslator("zh-Hans");
const catSource = readFileSync(new URL("../app/(tabs)/cat.tsx", import.meta.url), "utf8");
const todaySource = readFileSync(new URL("../app/(tabs)/today.tsx", import.meta.url), "utf8");

test("overview locale resources preserve interpolation names and contain no source expressions", () => {
  assert.deepEqual(Object.keys(overviewResources.en).sort(), Object.keys(overviewResources["zh-Hans"]).sort());
  const placeholders = (text: string) => [...text.matchAll(/\{\{(.*?)\}\}/g)].map((match) => match[1]).sort();
  for (const key of Object.keys(overviewResources.en) as (keyof typeof overviewResources.en)[]) {
    assert.doesNotMatch(overviewResources.en[key], /\$\{/);
    assert.doesNotMatch(overviewResources["zh-Hans"][key], /\$\{/);
    assert.deepEqual(placeholders(overviewResources.en[key]), placeholders(overviewResources["zh-Hans"][key]), key);
  }
});

test("saved purchase feedback translates both the sentence and item after a language change", () => {
  const notice = m("routes.cat.itemNameIsSavedForPurchaseAnd.01009", { itemName: catItemNameMessage("cat-bed") });
  assert.equal(renderMessage(notice, english), "Cat bed is saved for purchase and will sync when you’re back online.");
  const translated = renderMessage(notice, chinese);
  assert.match(translated, /猫窝/);
  assert.doesNotMatch(translated, /Cat bed|\{\{|routes\./);
  assert.equal(renderMessage(notice, english), "Cat bed is saved for purchase and will sync when you’re back online.");
  assert.match(catSource, /useState<Message>\(""\)/);
  assert.match(todaySource, /useState<Message>\(""\)/);
  assert.match(catSource, /renderMessage\(notice, tr\)/);
  assert.match(todaySource, /renderMessage\(notice, tr\)/);
});

test("every animation caption translates at display while retaining its stable animation trigger", () => {
  const captions = [...Object.values(CAT_INTERACTION_CAPTIONS), ...Object.values(CAT_REACTION_CAPTIONS), catReactionCaption("sleeping", "cat-bed"), catReactionCaption("sleeping", "window-cushion")];
  for (const caption of captions) {
    assert.equal(catCaptionFromEnglish(caption, english), caption);
    assert.notEqual(catCaptionFromEnglish(caption, chinese), caption);
  }
  assert.match(catSource, /<TransientCatCaption\s+caption=\{visual\.caption\}/);
  assert.match(catSource, /\[caption, opacity, reducedMotion, visible\]/);
  assert.match(catSource, /\{catCaptionFromEnglish\(caption, tr\)\}/);
  const controller = catSource.slice(catSource.indexOf("function useCatRoomInteractions"), catSource.indexOf("function CatRoom"));
  assert.doesNotMatch(controller, /\btr\(|useI18n|currentLocale|catCaptionFromEnglish/);
});

test("Today preserves user-authored titles and selects Focus action independently of translated heading", () => {
  for (const expression of ["{task.title}", "{habit.title}", "{item.title}", "{item.label}", "{item.linkedLabel}"]) {
    assert.ok(todaySource.includes(expression));
  }
  assert.doesNotMatch(todaySource, /title === "Focus today"/);
  assert.match(todaySource, /focus \? tr\("routes\.today\.openFocus/);
  assert.match(todaySource, /new Intl\.DateTimeFormat\(currentLocale\(\)/);
  assert.equal(english("routes.cat.activeDays_one", { count: 1 }), "1 active day");
  assert.equal(english("routes.cat.activeDays_other", { count: 2 }), "2 active days");
  assert.equal(chinese("routes.cat.activeDays_other", { count: 2 }), "2 个行动日");
});
