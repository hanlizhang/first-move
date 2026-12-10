export type AppLanguage = "en" | "zh-Hans";
export type LanguagePreference = "system" | AppLanguage;

export function parseLanguagePreference(value: string | null | undefined): LanguagePreference {
  return value === "en" || value === "zh-Hans" ? value : "system";
}

export function supportedLanguage(tag: string): AppLanguage | undefined {
  const parts = tag.trim().replaceAll("_", "-").toLowerCase().split("-");
  if (parts[0] === "en") return "en";
  if (parts[0] !== "zh") return undefined;
  if (parts.includes("hant")) return undefined;
  if (parts.includes("hans")) return "zh-Hans";
  if (parts.some((part) => ["tw", "hk", "mo"].includes(part))) return undefined;
  return "zh-Hans";
}

export function resolveLanguage(preference: LanguagePreference, systemTags: readonly string[]): AppLanguage {
  if (preference !== "system") return preference;
  for (const tag of systemTags) {
    const language = supportedLanguage(tag);
    if (language) return language;
  }
  return "en";
}
