import { translate as tr } from "../../i18n/i18n.ts";
import { useI18n } from "../../i18n/use-i18n.ts";
import { Tabs, useGlobalSearchParams, usePathname } from "expo-router";
import Svg, { Path } from "react-native-svg";

import { useFirstMoveApp } from "../../app-state/app-provider.tsx";
import { getOpenSession } from "../../domain/sessions.ts";
import { colors } from "../../theme/tokens.ts";

// One grid unit is 2 pt. Keep the tab bar's existing active and inactive colors.
const icons: Record<string, string> = {
  "first-moves": "M0 7H4V4H8V1H12V11H0Z M1 8H4V10H1Z M5 5H8V10H5Z M9 2H11V10H9Z",
  today: "M1 2H3V1H4V2H8V1H9V2H11V11H1Z M2 5H10V10H2Z M3 6H5V8H3Z",
  focus: "M4 0H8V1H4Z M4 2H8V3H10V5H11V9H10V10H9V11H3V10H2V9H1V5H2V3H4Z M4 3V4H3V5H2V9H3V10H9V9H10V5H9V4H8V3Z M5 4H6V7H8V8H5Z",
  cat: "M0 1H2V2H3V3H4V4H8V3H9V2H10V1H12V9H11V10H10V11H2V10H1V9H0Z M1 3V9H2V10H10V9H11V3H10V4H9V5H3V4H2V3Z M3 6H4V8H3Z M8 6H9V8H8Z M5 8H7V9H5Z",
  settings: "M5 0H7V2H9V1H11V3H10V5H12V7H10V9H11V11H9V10H7V12H5V10H3V11H1V9H2V7H0V5H2V3H1V1H3V2H5Z M4 3H8V4H9V8H8V9H4V8H3V4H4Z M5 5H7V7H5Z",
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
          <Svg width={24} height={24} viewBox="0 0 12 12" accessibilityElementsHidden>
            <Path d={icons[route.name]} fill={color} fillRule="evenodd" />
          </Svg>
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
