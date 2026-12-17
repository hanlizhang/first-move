import { m, renderMessage, type MessageDescriptor } from "../i18n/messages.ts";
import { useI18n } from "../i18n/use-i18n.ts";
import { useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import {
  MOBILE_ACCOUNT_DELETION_CONFIRMATION,
  type MobileAccountDeletionOutcome,
  type MobileDeletionSessionSource,
} from "../account-deletion/account-deletion.ts";
import { EmailCodeForm } from "./email-code-form.tsx";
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
  const { auth } = useFirstMoveApp();
  if (auth.status !== "authenticated") return null;
  return <DeletionForm key={JSON.stringify([auth.user.id, auth.user.email])} />;
}

function DeletionForm() {
  const { t } = useI18n();
  const { deleteAccount } = useFirstMoveApp();
  const [expanded, setExpanded] = useState(false);
  const [proof, setProof] = useState<MobileDeletionSessionSource>();
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<MessageDescriptor>();
  const submitting = useRef(false);

  function cancel() {
    setExpanded(false);
    setProof(undefined);
    setConfirmation("");
    setFeedback(undefined);
  }

  async function confirmDeletion() {
    if (!proof || submitting.current || confirmation !== MOBILE_ACCOUNT_DELETION_CONFIRMATION) return;
    submitting.current = true;
    setPending(true);
    try {
      const outcome = await deleteAccount(confirmation, proof);
      if (outcome === "reauthentication-required" || outcome === "denied") {
        setProof(undefined);
        setConfirmation("");
      }
      setFeedback(deletionFeedback(outcome));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <Card tone="danger">
      <Label>{t("components.forms.deletion.section")}</Label>
      <Heading>{t("components.forms.deletion.title")}</Heading>
      <Body>{t("components.forms.deletion.warning")}</Body>
      {!expanded ? (
        <DangerButton title={t("components.forms.deletion.title")} onPress={() => setExpanded(true)} />
      ) : !proof ? (
        <>
          <Body>{t("components.forms.deletion.reauthHelp")}</Body>
          <EmailCodeForm
            mode="deletion"
            onVerified={(session) => { setProof(session); setFeedback(undefined); }}
            onCancel={cancel}
          />
        </>
      ) : (
        <View style={styles.confirmationGroup}>
          <Body>{t("components.forms.deletion.verified")}</Body>
          <Text style={styles.inputLabel}>
            {t("components.forms.deletion.typeToConfirm", { confirmation: MOBILE_ACCOUNT_DELETION_CONFIRMATION })}
          </Text>
          <TextInput
            accessibilityLabel={t("components.forms.deletion.confirmationA11y")}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!pending}
            onChangeText={setConfirmation}
            placeholder={MOBILE_ACCOUNT_DELETION_CONFIRMATION}
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={confirmation}
          />
          <DangerButton
            disabled={pending || confirmation !== MOBILE_ACCOUNT_DELETION_CONFIRMATION}
            title={pending ? t("components.forms.deletion.startingDeletion") : t("components.forms.deletion.permanentDelete")}
            onPress={() => void confirmDeletion()}
          />
          <SecondaryButton
            disabled={pending}
            title={t("components.forms.deletion.keepAccount")}
            onPress={cancel}
          />
        </View>
      )}
      {feedback ? (
        <Text accessibilityLiveRegion="polite" style={styles.feedback}>
          {renderMessage(feedback, t)}
        </Text>
      ) : null}
    </Card>
  );
}

function deletionFeedback(outcome: MobileAccountDeletionOutcome): MessageDescriptor {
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
