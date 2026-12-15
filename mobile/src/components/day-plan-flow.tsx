import { useI18n } from "../i18n/use-i18n.ts";
import { translate as t } from "../i18n/i18n.ts";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing, touchTarget, typography } from "../theme/tokens.ts";
import { DayPlanner } from "./day-planner.tsx";

export function DayPlanFlow({ dateKey }: { dateKey: string }) {
  useI18n();
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={styles.flow}>
      <View style={styles.shell}>
        <Pressable
          accessibilityLabel={t(expanded ? "components.celebration.planning.collapseA11y" : "components.celebration.planning.openA11y")}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((current) => !current)}
          style={({ pressed }) => [styles.summaryRow, pressed && styles.pressed]}
        >
          <View style={styles.summaryCopy}>
            <Text style={styles.kicker}>{t("components.celebration.planning.optionalKicker")}</Text>
            <Text style={styles.title}>{t("components.celebration.planning.title")}</Text>
            <Text style={styles.summary}>{t("components.celebration.planning.summary")}</Text>
          </View>
          <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.disclosure}>
            {expanded ? "−" : "+"}
          </Text>
        </Pressable>
      </View>
      {expanded ? <DayPlanner dateKey={dateKey} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flow: { gap: spacing.sm },
  shell: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    overflow: "hidden",
  },
  summaryRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: touchTarget,
    paddingHorizontal: 12,
    paddingVertical: spacing.sm,
  },
  summaryCopy: { flex: 1 },
  kicker: {
    color: colors.textMuted,
    fontSize: typography.label,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  title: { color: colors.text, fontSize: typography.body, fontWeight: "800", lineHeight: 22 },
  summary: { color: colors.textMuted, fontSize: typography.small, lineHeight: 19 },
  disclosure: { color: colors.primary, fontSize: 24, fontWeight: "700", minWidth: 24, textAlign: "center" },
  pressed: { opacity: 0.72 },
});
