import "react-native-url-polyfill/auto";

import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AppProvider } from "../app-state/app-provider.tsx";
import { SoundProvider } from "../audio/sound-provider.tsx";
import { FocusSoundBridge } from "../audio/focus-sound-bridge.tsx";
import { CelebrationProvider } from "../components/celebration-provider.tsx";
import { colors } from "../theme/tokens.ts";
import { LanguageProvider } from "../i18n/language-provider.tsx";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <SoundProvider>
          <CelebrationProvider>
            <AppProvider>
              <FocusSoundBridge />
              <StatusBar style="dark" />
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="tasks" />
                <Stack.Screen name="habits" />
                <Stack.Screen name="auth/callback" options={{ gestureEnabled: false }} />
              </Stack>
            </AppProvider>
          </CelebrationProvider>
        </SoundProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
