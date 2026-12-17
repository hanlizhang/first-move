import { translate as tr } from "../../i18n/i18n.ts";
import { useI18n } from "../../i18n/use-i18n.ts";
import { StyleSheet, View } from "react-native";

import { AccountPanel } from "../../components/account-panel.tsx";
import { AccountDeletionPanel } from "../../components/account-deletion-panel.tsx";
import { CelebrationQaPanel } from "../../components/celebration-qa-panel.tsx";
import { LegalLinksPanel } from "../../components/legal-links-panel.tsx";
import { LanguageSettingsPanel } from "../../components/language-settings-panel.tsx";
import { SoundSettingsPanel } from "../../components/sound-settings-panel.tsx";
import { Body, Heading, Label, Screen } from "../../components/ui.tsx";
import { colors, spacing } from "../../theme/tokens.ts";

export default function SettingsScreen() {
  useI18n();
  return (
    <Screen
      automaticallyAdjustKeyboardInsets
      eyebrow={tr("routes.settings.settings.c7f73")}
      title={tr("routes.settings.settings.c7f73")}
      description={tr("routes.settings.anAccountIsOptionalSignInTo.acec7")}
    >
      <AccountPanel />
      <LanguageSettingsPanel />
      <SoundSettingsPanel />
      <LegalLinksPanel />
      <AccountDeletionPanel />
      {__DEV__ ? <CelebrationQaPanel /> : null}
      <View style={styles.section}>
        <Label>{tr("routes.settings.privacy.cf014")}</Label>
        <Heading>{tr("routes.settings.yourPrivateDataStaysPrivate.fbae3")}</Heading>
        <Body>
          {tr("routes.settings.signInSessionsUseSecurePlatformStorage.b1b12")}</Body>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
});
