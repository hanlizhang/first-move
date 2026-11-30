import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useSounds } from "../audio/sound-provider.tsx";
import { colors, radii, spacing, touchTarget, typography } from "../theme/tokens.ts";
import { Body, Heading, Label } from "./ui.tsx";

export function SoundSettingsPanel() {
  const { preferences, loaded, changePreferences, message } = useSounds();
  return (
    <View style={styles.section}>
      <Label>Sounds</Label>
      <Heading>A little company</Heading>
      <Body muted>Optional sounds, saved on this device. Both respect silent mode.</Body>
      <View style={styles.row}>
        <View style={styles.copy}>
          <Text style={styles.title}>Celebration meow</Text>
          <Body muted>One soft meow for full-screen celebrations and milestones.</Body>
        </View>
        <Switch accessibilityLabel="Celebration meow" disabled={!loaded} value={preferences.celebrationMeow}
          onValueChange={(celebrationMeow) => changePreferences({ celebrationMeow })}
          trackColor={{ false: colors.border, true: colors.primary }} />
      </View>
      <View style={styles.row}>
        <View style={styles.copy}>
          <Text style={styles.title}>Focus purring</Text>
          <Body muted>While Focus runs. Pauses when you lock your phone or leave the app.</Body>
        </View>
        <Switch accessibilityLabel="Focus purring" disabled={!loaded} value={preferences.focusPurring}
          onValueChange={(focusPurring) => changePreferences({ focusPurring })}
          trackColor={{ false: colors.border, true: colors.primary }} />
      </View>
      {preferences.focusPurring ? (
        <View style={styles.volume}>
          <Text style={styles.title}>Purring volume</Text>
          <View style={styles.choices}>
            {[{ label: "Soft", value: 0.15 }, { label: "Gentle", value: 0.25 }, { label: "Full", value: 0.4 }].map((option) => (
              <Pressable key={option.label} accessibilityRole="radio" accessibilityLabel={`${option.label} purring volume`}
                accessibilityState={{ checked: preferences.purringVolume === option.value }}
                onPress={() => changePreferences({ purringVolume: option.value })}
                style={[styles.choice, preferences.purringVolume === option.value && styles.selected]}>
                <Text style={styles.title}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text> : null}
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
