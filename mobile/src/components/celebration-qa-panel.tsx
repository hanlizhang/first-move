import { useI18n } from "../i18n/use-i18n.ts";
import { translate as t } from "../i18n/i18n.ts";
import { StyleSheet, View } from "react-native";

import { useCelebrations } from "./celebration-provider.tsx";
import { Body, Card, Heading, Label, SecondaryButton } from "./ui.tsx";

export function CelebrationQaPanel() {
  useI18n();
  const {
    previewCelebration,
    previewReducedMotion,
    setPreviewReducedMotion,
  } = useCelebrations();

  if (!__DEV__) return null;

  return (
    <Card tone="primary">
      <Label>{t("components.celebration.qa.developmentPreview")}</Label>
      <Heading>{t("components.celebration.qa.title")}</Heading>
      <Body muted>
        {t("components.celebration.qa.notice")}</Body>
      <View style={styles.actions}>
        <SecondaryButton
          onPress={() => previewCelebration("points")}
          title={t("components.celebration.qa.points")}
        />
        <SecondaryButton
          onPress={() => previewCelebration("active-day")}
          title={t("components.celebration.qa.activeDay")}
        />
        <SecondaryButton
          onPress={() => previewCelebration("milestone")}
          title={t("components.celebration.qa.milestone")}
        />
        <SecondaryButton
          onPress={() => previewCelebration("combined")}
          title={t("components.celebration.qa.combined")}
        />
        <SecondaryButton
          onPress={() => previewCelebration("focus-completed")}
          title={t("components.celebration.qa.focusComplete")}
        />
        <SecondaryButton
          onPress={() => previewCelebration("focus-stopped")}
          title={t("components.celebration.qa.focusStopped")}
        />
        <SecondaryButton
          onPress={() => setPreviewReducedMotion(!previewReducedMotion)}
          title={
            previewReducedMotion
              ? t("components.celebration.qa.systemMotion")
              : t("components.celebration.qa.reduceMotion")
          }
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 8 },
});
