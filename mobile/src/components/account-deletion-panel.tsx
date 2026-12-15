import { m, renderMessage, type Message } from "../i18n/messages.ts";
import { systemMessage } from "../i18n/messages.ts";
import { useI18n } from "../i18n/use-i18n.ts";
import { translate as t } from "../i18n/i18n.ts";
import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import {
  MOBILE_ACCOUNT_DELETION_CONFIRMATION,
  type MobileAccountDeletionOutcome,
} from "../account-deletion/account-deletion.ts";
import { useFirstMoveApp } from "../app-state/app-provider.tsx";
import { colors, radii, spacing, touchTarget, typography } from "../theme/tokens.ts";
import {
  Body,
  Card,
  DangerButton,
  Heading,
  Label,
  SecondaryButton,
} from "./ui.tsx";

export function AccountDeletionPanel() {
  useI18n();
  const {
    auth,
    deleteAccount,
    sendDeletionReauthenticationLink,
  } = useFirstMoveApp();
  const [expanded, setExpanded] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState<"reauth" | "delete">();
  const [feedback, setFeedback] = useState<Message>();

  if (auth.status !== "authenticated") return null;

  return (
    <Card tone="danger">
      <Label>{t("components.forms.deletion.section")}</Label>
      <Heading>{t("components.forms.deletion.title")}</Heading>
      <Body>
        {t("components.forms.deletion.warning")}</Body>
      {!expanded ? (
        <DangerButton title={t("components.forms.deletion.title")} onPress={() => setExpanded(true)} />
      ) : (
        <View style={styles.confirmationGroup}>
          <Body>
            {t("components.forms.deletion.reauthHelp")}</Body>
          <SecondaryButton
            disabled={Boolean(pending)}
            title={pending === "reauth" ? t("components.forms.deletion.sendingSecureLink") : t("components.forms.deletion.emailFreshLink")}
            onPress={() => void reauthenticate()}
          />
          <Text style={styles.inputLabel}>
            {t("components.forms.deletion.typeToConfirm", { confirmation: MOBILE_ACCOUNT_DELETION_CONFIRMATION })}
          </Text>
          <TextInput
            accessibilityLabel={t("components.forms.deletion.confirmationA11y")}
            autoCapitalize="characters"
            autoCorrect={false}
            onChangeText={setConfirmation}
            placeholder={MOBILE_ACCOUNT_DELETION_CONFIRMATION}
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={confirmation}
          />
          <DangerButton
            disabled={
              Boolean(pending) ||
              confirmation !== MOBILE_ACCOUNT_DELETION_CONFIRMATION
            }
            title={pending === "delete" ? t("components.forms.deletion.startingDeletion") : t("components.forms.deletion.permanentDelete")}
            onPress={() => void confirmDeletion()}
          />
          <SecondaryButton
            disabled={Boolean(pending)}
            title={t("components.forms.deletion.keepAccount")}
            onPress={() => {
              setExpanded(false);
              setConfirmation("");
              setFeedback(undefined);
            }}
          />
        </View>
      )}
      {feedback ? (
        <Text accessibilityLiveRegion="polite" style={styles.feedback}>
          {typeof feedback === "string" ? systemMessage(feedback, t) : renderMessage(feedback, t)}
        </Text>
      ) : null}
    </Card>
  );

  async function reauthenticate() {
    setPending("reauth");
    const result = await sendDeletionReauthenticationLink();
    setFeedback(result.message);
    setPending(undefined);
  }

  async function confirmDeletion() {
    setPending("delete");
    const outcome = await deleteAccount(confirmation);
    setFeedback(deletionFeedback(outcome));
    setPending(undefined);
  }
}

function deletionFeedback(outcome: MobileAccountDeletionOutcome): Message {
  switch (outcome) {
    case "accepted":
      return m("components.forms.deletion.inProgress");
    case "reauthentication-required":
      return m("components.forms.deletion.reauthRequired");
    case "confirmation-required":
      return m("components.forms.deletion.typeExactly", { confirmation: MOBILE_ACCOUNT_DELETION_CONFIRMATION });
    case "denied":
      return m("components.forms.deletion.sessionUnverified");
    case "unavailable":
      return m("components.forms.deletion.unavailable");
  }
}

const styles = StyleSheet.create({
  confirmationGroup: { gap: spacing.sm },
  inputLabel: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: "800",
    marginTop: spacing.xs,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.danger,
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: typography.body,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
  },
  feedback: {
    color: colors.text,
    fontSize: typography.small,
    lineHeight: 20,
  },
});
