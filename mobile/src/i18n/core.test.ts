import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { FIRST_MOVE_TEMPLATES } from "../domain/templates.ts";
import { CAT_CATALOG } from "../domain/cat-items.ts";
import { catGrowthStory, catReactionCaption, CAT_POSES } from "../domain/cat.ts";
import { DIRECTIONS, STUCK_STATES } from "../domain/models.ts";
import { en } from "./resources/en.ts";
import { zhHans } from "./resources/zh-Hans.ts";
import { domainResources } from "./resources/domain.ts";
import { getTranslator, i18n, currentLocale, type TranslationKey } from "./i18n.ts";
import { resolveLanguage, supportedLanguage, parseLanguagePreference } from "./locale-policy.ts";
import { createLanguagePreferenceStore, LANGUAGE_STORAGE_KEY } from "./language-storage.ts";
import { catGrowthDescription, catItemDescription, catItemName, catReactionLabel, catStage, directionLabel, stuckStateLabel, templateText } from "./labels.ts";
import { m, renderMessage, systemMessage } from "./messages.ts";
import { formatDate, formatDurationWords, formatNumber } from "./formatters.ts";

const english = getTranslator("en");
const chinese = getTranslator("zh-Hans");

test("system locale selection respects script, preferred-language order, and fallback", () => {
  for (const tag of ["zh", "zh-CN", "zh-SG", "zh-Hans", "zh-Hans-HK", " ZH_cn "]) assert.equal(supportedLanguage(tag), "zh-Hans", tag);
  for (const tag of ["zh-Hant", "zh-TW", "zh-HK", "zh-MO", "zh-Hant-CN", "fr-FR"]) assert.equal(supportedLanguage(tag), undefined, tag);
  for (const tag of ["en", "en-GB", "en-US", "EN_au"]) assert.equal(supportedLanguage(tag), "en", tag);
  assert.equal(resolveLanguage("system", ["fr-FR", "zh-Hant", "zh-CN", "en-US"]), "zh-Hans");
  assert.equal(resolveLanguage("system", ["zh-Hant", "en-US", "zh-CN"]), "en");
  assert.equal(resolveLanguage("system", ["fr-FR"]), "en");
  assert.equal(resolveLanguage("system", []), "en");
  assert.equal(resolveLanguage("en", ["zh-CN"]), "en");
  assert.equal(resolveLanguage("zh-Hans", ["en-US"]), "zh-Hans");
});

test("missing, corrupt, or unreadable preference falls back safely without deleting data", async () => {
  for (const value of [null, undefined, "", "fr", '"zh-Hans"', "system"]) assert.equal(parseLanguagePreference(value), "system");
  for (const preference of ["en", "zh-Hans"] as const) assert.equal(parseLanguagePreference(preference), preference);
  const store = createLanguagePreferenceStore({ getItem: async () => { throw new Error("unavailable"); }, setItem: async () => { assert.fail("read must not write"); } });
  assert.equal(await store.read(), "system");
});

test("language preference survives a new store and rapid writes keep the latest selection", async () => {
  let saved: string | null = null;
  let releaseFirst!: () => void;
  const firstWriteGate = new Promise<void>((resolve) => { releaseFirst = resolve; });
  const calls: string[] = [];
  const storage = {
    getItem: async (key: string) => { assert.equal(key, LANGUAGE_STORAGE_KEY); return saved; },
    setItem: async (key: string, value: string) => {
      assert.equal(key, LANGUAGE_STORAGE_KEY);
      calls.push(value);
      if (value === "en") await firstWriteGate;
      saved = value;
    },
  };
  const store = createLanguagePreferenceStore(storage);
  const first = store.write("en");
  const second = store.write("zh-Hans");
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, ["en"], "second write must wait, even if it would finish faster");
  releaseFirst();
  await Promise.all([first, second]);
  assert.equal(await createLanguagePreferenceStore(storage).read(), "zh-Hans");
  await store.write("system");
  assert.equal(await createLanguagePreferenceStore(storage).read(), "system");
});

test("a failed preference write is observable and does not block later choices", async () => {
  let fail = true;
  let saved: string | null = null;
  const store = createLanguagePreferenceStore({
    getItem: async () => saved,
    setItem: async (_key, value) => { if (fail) { fail = false; throw new Error("disk full"); } saved = value; },
  });
  await assert.rejects(store.write("zh-Hans"), /disk full/);
  await store.write("en");
  assert.equal(await store.read(), "en");
});

test("every locale key has nonempty matching resources and interpolation parameters", () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zhHans).sort());
  const placeholders = (text: string) => [...text.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)].map((match) => match[1]).sort();
  for (const key of Object.keys(en) as (keyof typeof en)[]) {
    assert.ok(en[key].trim(), key);
    assert.ok(zhHans[key].trim(), key);
    assert.doesNotMatch(en[key], /\$\{|undefined|null/, key);
    assert.doesNotMatch(zhHans[key], /\$\{|undefined|null/, key);
    assert.deepEqual(placeholders(en[key]), placeholders(zhHans[key]), key);
    const params = Object.fromEntries(placeholders(en[key]).map((name) => [name!, name === "count" ? 2 : "VALUE"]));
    for (const t of [english, chinese]) assert.doesNotMatch(t(key, params), /\{\{|\$\{/, key);
  }
});

test("all 60 offline templates preserve canonical English, IDs, and provide Chinese", () => {
  assert.equal(FIRST_MOVE_TEMPLATES.length, 60);
  for (const template of FIRST_MOVE_TEMPLATES) {
    assert.equal(templateText(template.id, english), template.text, template.id);
    assert.match(templateText(template.id, chinese), /[\u3400-\u9fff]/, template.id);
    assert.equal(templateText(template.id, english), template.text, "Chinese lookup must not mutate templates");
  }
  assert.equal(templateText("unknown-template", chinese), "");
});

test("direction and stuck-state labels never replace persisted enum values", () => {
  for (const direction of DIRECTIONS) {
    assert.equal(directionLabel(direction, english), direction);
    assert.match(directionLabel(direction, chinese), /[\u3400-\u9fff]/);
  }
  for (const state of STUCK_STATES) {
    assert.equal(stuckStateLabel(state, english), state.charAt(0).toUpperCase() + state.slice(1));
    assert.match(stuckStateLabel(state, chinese), /[\u3400-\u9fff]/);
  }
});

test("cat presentation stays aligned with the canonical catalog and every growth boundary", () => {
  for (const item of CAT_CATALOG) {
    assert.equal(catItemName(item.id, english), item.name);
    assert.equal(catItemDescription(item.id, english), item.description);
    assert.match(catItemName(item.id, chinese), /[\u3400-\u9fff]/);
  }
  for (const days of [-1, 0, 1, 20, 21, 27, 28, 34, 35, 49, 50, 99, 100, 150]) {
    const story = catGrowthStory(days);
    assert.equal(catStage(days, english), story.title, String(days));
    assert.equal(catGrowthDescription(days, english), story.description, String(days));
  }
  for (const pose of CAT_POSES) for (const furniture of [undefined, "cat-bed", "window-cushion"] as const) {
    assert.equal(catReactionLabel(pose, english, furniture), catReactionCaption(pose, furniture));
    assert.match(catReactionLabel(pose, chinese, furniture), /[\u3400-\u9fff]/);
  }
});

test("owned auth, sync, local-save, and sound messages translate while literals stay untouched", () => {
  for (const [key, value] of Object.entries(domainResources.en)) {
    if (!key.startsWith("messages.")) continue;
    assert.equal(systemMessage(value, english), value, key);
    assert.match(systemMessage(value, chinese), /[\u3400-\u9fff]/, key);
  }
  assert.equal(systemMessage("server-internal-private-diagnostic", chinese), chinese("common.error.generic"));
  for (const literal of ["My journal 中文", "Enter a valid email address.", "{{language}}", "DELETE MY ACCOUNT"]) {
    assert.equal(renderMessage(literal, chinese), literal);
  }
  assert.equal(renderMessage(null, chinese), "");
});

test("retained messages resolve in the current locale, including nested values and plurals", async () => {
  const message = m("language.optionA11y", { language: m("language.followSystem") });
  try {
    await i18n.changeLanguage("en");
    assert.equal(currentLocale(), "en");
    assert.equal(renderMessage(message), "Language: Follow System");
    assert.equal(english("routes.cat.activeDays" as TranslationKey, { count: 1 }), "1 active day");
    assert.equal(english("routes.cat.activeDays" as TranslationKey, { count: 2 }), "2 active days");
    await i18n.changeLanguage("zh-Hans");
    assert.equal(currentLocale(), "zh-Hans");
    assert.equal(renderMessage(message), "语言：跟随系统");
    assert.equal(chinese("routes.cat.activeDays" as TranslationKey, { count: 1 }), "1 个行动日");
  } finally { await i18n.changeLanguage("en"); }
});

test("locale-aware date, number, and duration formatting handles invalid and boundary values", () => {
  const instant = "2026-12-10T23:59:00Z";
  const options = { timeZone: "Asia/Shanghai", year: "numeric", month: "long", day: "numeric" } as const;
  assert.equal(formatDate(instant, "en", options), "December 11, 2026");
  assert.equal(formatDate(instant, "zh-Hans", options), "2026年12月11日");
  assert.equal(formatDate("invalid", "en"), "");
  assert.doesNotThrow(() => formatDate(instant, "zh-Hans", { timeZone: "invalid" }));
  assert.equal(formatNumber(1234.5, "en"), "1,234.5");
  for (const [ms, expected] of [[-1, "0s"], [NaN, "0s"], [59000, "59s"], [60000, "1m"], [61000, "1m 1s"], [3600000, "1h"], [3660000, "1h 1m"]] as const) assert.equal(formatDurationWords(ms, english), expected);
  assert.equal(formatDurationWords(61000, chinese), "1分1秒");
});

test("provider integration never keys timer/auth/audio providers by language", () => {
  const root = readFileSync(new URL("../app/_layout.tsx", import.meta.url), "utf8");
  const provider = readFileSync(new URL("./language-provider.tsx", import.meta.url), "utf8");
  assert.match(root, /<LanguageProvider>[\s\S]*<SoundProvider>[\s\S]*<CelebrationProvider>[\s\S]*<AppProvider>/);
  assert.doesNotMatch(root, /key=/);
  assert.doesNotMatch(provider, /key=|setReady\(false\)|\.clear\(|removeItem/);
  assert.match(provider, /state === "active" && preferenceRef\.current === "system"/);
});
