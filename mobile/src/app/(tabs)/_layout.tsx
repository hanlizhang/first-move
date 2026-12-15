import { translate as tr } from "../../i18n/i18n.ts";
import { useI18n } from "../../i18n/use-i18n.ts";
import { Tabs, useGlobalSearchParams, usePathname } from "expo-router";
import { Text } from "react-native";

import { useFirstMoveApp } from "../../app-state/app-provider.tsx";
import { getOpenSession } from "../../domain/sessions.ts";
import { colors, typography } from "../../theme/tokens.ts";

const icons: Record<string, string> = {
  "first-moves": "●",
  today: "□",
  focus: "◎",
  cat: "◇",
  settings: "⚙",
};

export default function TabsLayout() {
  useI18n();
  const pathname = usePathname();
  const { visualPreview } = useGlobalSearchParams<{ visualPreview?: string }>();
  const { localWorkspace } = useFirstMoveApp();
  const onFocus = pathname.endsWith("/focus");
  const previewActive =
    __DEV__ && (visualPreview === "running" || visualPreview === "paused");
  const hideFocusTabs =
    onFocus && (Boolean(getOpenSession(localWorkspace)) || previewActive);

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "700" },
        tabBarStyle: hideFocusTabs
          ? { display: "none" }
          : {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              minHeight: 62,
            },
        tabBarIcon: ({ color }) => (
          <Text accessibilityElementsHidden style={{ color, fontSize: typography.body }}>
            {icons[route.name] ?? "•"}
          </Text>
        ),
      })}
    >
      <Tabs.Screen
        name="first-moves"
        options={{
          tabBarAccessibilityLabel: tr("routes.navigation.firstMove.1fd58"),
          title: tr("routes.navigation.firstMove.1fd58"),
        }}
      />
      <Tabs.Screen name="today" options={{ title: tr("routes.navigation.today.24345") }} />
      <Tabs.Screen name="focus" options={{ title: tr("routes.navigation.focus.fe7f5") }} />
      <Tabs.Screen name="cat" options={{ title: tr("routes.navigation.cat.cebe5") }} />
      <Tabs.Screen name="settings" options={{ title: tr("routes.navigation.settings.c7f73") }} />
    </Tabs>
  );
}
