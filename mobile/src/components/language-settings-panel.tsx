import { Pressable, StyleSheet, Text, View } from "react-native";
import { Card, Body, Heading } from "./ui.tsx";
import { useLanguagePreference } from "../i18n/language-provider.tsx";
import { useI18n } from "../i18n/use-i18n.ts";
import { colors, radii, spacing, touchTarget } from "../theme/tokens.ts";
import type { LanguagePreference } from "../i18n/locale-policy.ts";

export function LanguageSettingsPanel() {
  const { preference, changePreference, saveFailed } = useLanguagePreference();
  const { t } = useI18n();
  const options: { value: LanguagePreference; label: string }[] = [
    { value: "system", label: t("language.followSystem") },
    { value: "en", label: t("language.english") },
    { value: "zh-Hans", label: t("language.simplifiedChinese") },
  ];
  return <Card>
    <Heading>{t("language.title")}</Heading>
    <Body muted>{t("language.description")}</Body>
    <View style={styles.options}>
      {options.map(({ value, label }) => <Pressable key={value}
        accessibilityRole="radio" accessibilityState={{ checked: preference === value }}
        accessibilityLabel={t("language.optionA11y", { language: label })}
        onPress={() => changePreference(value)}
        style={[styles.option, preference === value && styles.selected]}>
        <Text style={styles.text}>{label}</Text>
        <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.mark}>{preference === value ? "●" : "○"}</Text>
      </Pressable>)}
    </View>
    {saveFailed ? <Text accessibilityRole="alert" style={styles.error}>{t("language.saveFailed")}</Text> : null}
  </Card>;
}

const styles = StyleSheet.create({
  options: { gap: spacing.sm },
  option: { minHeight: touchTarget, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border },
  selected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  text: { color: colors.text, fontSize: 16, flexShrink: 1 },
  mark: { color: colors.primary, fontSize: 20 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 21 },
});
