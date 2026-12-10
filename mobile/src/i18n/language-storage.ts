import { parseLanguagePreference, type LanguagePreference } from "./locale-policy.ts";

export const LANGUAGE_STORAGE_KEY = "first-move:mobile:language:v1";
export interface LanguageStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export function createLanguagePreferenceStore(storage: LanguageStorage) {
  let tail: Promise<void> = Promise.resolve();
  return {
    async read(): Promise<LanguagePreference> {
      try { return parseLanguagePreference(await storage.getItem(LANGUAGE_STORAGE_KEY)); }
      catch { return "system"; }
    },
    write(preference: LanguagePreference): Promise<void> {
      // Recover after a failed write; serial order guarantees last choice wins.
      const next = tail.catch(() => undefined).then(() => storage.setItem(LANGUAGE_STORAGE_KEY, preference));
      tail = next;
      return next;
    },
  };
}
