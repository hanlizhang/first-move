import "intl-pluralrules";
import { createInstance } from "i18next";

import { en } from "./resources/en.ts";
import { zhHans } from "./resources/zh-Hans.ts";
import type { AppLanguage } from "./locale-policy.ts";

type PluralBase<Key> = Key extends `${infer Base}_${"zero" | "one" | "two" | "few" | "many" | "other"}` ? Base : never;
export type TranslationKey = keyof typeof en | PluralBase<keyof typeof en>;
export type Translate = (key: TranslationKey, values?: Record<string, unknown>) => string;

// Pure JS: domain/presentation tests can use this without importing native modules.
export const i18n = createInstance();
void i18n.init({
  resources: { en: { translation: en }, "zh-Hans": { translation: zhHans } },
  lng: "en",
  fallbackLng: "en",
  supportedLngs: ["en", "zh-Hans"],
  keySeparator: false,
  initAsync: false,
  interpolation: { escapeValue: false },
  returnNull: false,
  returnObjects: false,
});

export function currentLocale(): AppLanguage {
  return i18n.resolvedLanguage === "zh-Hans" ? "zh-Hans" : "en";
}

export const translate: Translate = (key, values) => String(i18n.t(key, values ?? {}));

export function getTranslator(language: AppLanguage): Translate {
  const fixed = i18n.getFixedT(language);
  return (key, values) => String(fixed(key, values ?? {}));
}
