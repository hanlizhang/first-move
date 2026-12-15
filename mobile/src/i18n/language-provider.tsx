import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, AppState, Text, View } from "react-native";
import { I18nextProvider } from "react-i18next";

import { i18n, getTranslator } from "./i18n.ts";
import { createLanguagePreferenceStore } from "./language-storage.ts";
import { resolveLanguage, type AppLanguage, type LanguagePreference } from "./locale-policy.ts";
import { colors } from "../theme/tokens.ts";

interface LanguageContextValue {
  preference: LanguagePreference;
  locale: AppLanguage;
  saveFailed: boolean;
  changePreference(preference: LanguagePreference): void;
}
const LanguageContext = createContext<LanguageContextValue | null>(null);
function systemTags(): string[] {
  try { return getLocales().map((locale) => locale.languageTag); } catch { return ["en"]; }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createLanguagePreferenceStore(AsyncStorage));
  const [preference, setPreference] = useState<LanguagePreference>("system");
  const [locale, setLocale] = useState<AppLanguage>(() => resolveLanguage("system", systemTags()));
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const preferenceRef = useRef<LanguagePreference>("system");
  const writeGeneration = useRef(0);
  const applyLanguage = useCallback((next: LanguagePreference) => {
    const resolved = resolveLanguage(next, systemTags());
    preferenceRef.current = next;
    setPreference(next);
    setLocale(resolved);
    void i18n.changeLanguage(resolved);
  }, []);

  useEffect(() => {
    let active = true;
    void store.read().then((stored) => {
      if (!active) return;
      applyLanguage(stored);
      setReady(true);
    });
    return () => { active = false; };
  }, [store, applyLanguage]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && preferenceRef.current === "system") applyLanguage("system");
    });
    return () => subscription.remove();
  }, [applyLanguage]);

  const changePreference = useCallback((next: LanguagePreference) => {
    applyLanguage(next);
    setSaveFailed(false);
    const generation = ++writeGeneration.current;
    void store.write(next).catch(() => {
      if (generation === writeGeneration.current) setSaveFailed(true);
    });
  }, [applyLanguage, store]);

  // Gate only initial hydration. Language changes never key/remount child providers.
  return <I18nextProvider i18n={i18n}>
    <LanguageContext.Provider value={{ preference, locale, changePreference, saveFailed }}>
      {ready ? children : <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
        <Text accessibilityRole="progressbar" style={{ color: colors.text }}>{getTranslator(locale)("common.loading")}</Text>
      </View>}
    </LanguageContext.Provider>
  </I18nextProvider>;
}

export function useLanguagePreference(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("LanguageProvider is required.");
  return context;
}
