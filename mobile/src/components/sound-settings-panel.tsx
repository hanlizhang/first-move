import { systemMessage } from "../i18n/messages.ts";
import { useI18n } from "../i18n/use-i18n.ts";
import { translate as t } from "../i18n/i18n.ts";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useSounds } from "../audio/sound-provider.tsx";
import { colors, radii, spacing, touchTarget, typography } from "../theme/tokens.ts";
import { Body, Heading, Label } from "./ui.tsx";

export function SoundSettingsPanel() {
  useI18n();
  const { preferences, loaded, changePreferences, message } = useSounds();
  return (
    <View style={styles.section}>
      <Label>{t("components.forms.sound.section")}</Label>
      <Heading>{t("components.forms.sound.title")}</Heading>
      <Body muted>{t("components.forms.sound.description")}</Body>
      <View style={styles.row}>
        <View style={styles.copy}>
          <Text style={styles.title}>{t("components.forms.sound.meow")}</Text>
          <Body muted>{t("components.forms.sound.meowDescription")}</Body>
        </View>
        <Switch accessibilityLabel={t("components.forms.sound.meow")} disabled={!loaded} value={preferences.celebrationMeow}
          onValueChange={(celebrationMeow) => changePreferences({ celebrationMeow })}
          trackColor={{ false: colors.border, true: colors.primary }} />
      </View>
      <View style={styles.row}>
        <View style={styles.copy}>
          <Text style={styles.title}>{t("components.forms.sound.purr")}</Text>
          <Body muted>{t("components.forms.sound.purrDescription")}</Body>
        </View>
        <Switch accessibilityLabel={t("components.forms.sound.purr")} disabled={!loaded} value={preferences.focusPurring}
          onValueChange={(focusPurring) => changePreferences({ focusPurring })}
          trackColor={{ false: colors.border, true: colors.primary }} />
      </View>
      {preferences.focusPurring ? (
        <View style={styles.volume}>
          <Text style={styles.title}>{t("components.forms.sound.purrVolume")}</Text>
          <View style={styles.choices}>
            {[{ label: t("components.forms.sound.soft"), value: 0.15 }, { label: t("components.forms.sound.gentle"), value: 0.25 }, { label: t("components.forms.sound.full"), value: 0.4 }].map((option) => (
              <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={t("components.forms.sound.volumeA11y", { volume: option.label })}
                accessibilityState={{ checked: preferences.purringVolume === option.value }}
                onPress={() => changePreferences({ purringVolume: option.value })}
                style={[styles.choice, preferences.purringVolume === option.value && styles.selected]}>
                <Text style={styles.title}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{systemMessage(message, t)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth, gap: spacing.md, paddingTop: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: touchTarget },
  copy: { flex: 1, gap: spacing.xs },
  title: { color: colors.text, fontSize: typography.body, fontWeight: "600" },
  volume: { gap: spacing.sm },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  choice: { minHeight: touchTarget, justifyContent: "center", paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm },
  selected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  message: { color: colors.textMuted, fontSize: typography.small, lineHeight: 21 },
});
