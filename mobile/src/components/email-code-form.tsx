import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput } from "react-native";

import type { MobileDeletionSessionSource } from "../account-deletion/account-deletion.ts";
import { useFirstMoveApp } from "../app-state/app-provider.tsx";
import { resendSeconds, type EmailCodeError } from "../auth/email-code.ts";
import { useI18n } from "../i18n/use-i18n.ts";
import { colors, radii, spacing, touchTarget, typography } from "../theme/tokens.ts";
import { Body, PrimaryButton, SecondaryButton } from "./ui.tsx";

type EmailCodeFormProps =
  | { mode: "sign-in" }
  | {
      mode: "deletion";
      onVerified(proof: MobileDeletionSessionSource): void;
      onCancel(): void;
    };

export function EmailCodeForm(props: EmailCodeFormProps) {
  const { t } = useI18n();
  const { auth, emailCode, continueAsGuest } = useFirstMoveApp();
  const [email, setEmail] = useState("");
  const [recipient, setRecipient] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<EmailCodeError>();
  const [pending, setPending] = useState<"sending" | "verifying">();
  const busy = useRef(false);
  const [resendAt, setResendAt] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const signingIn = props.mode === "sign-in";

  useEffect(() => {
    if (!resendAt) return;
    const timer = setInterval(() => {
      const remaining = resendSeconds(resendAt, Date.now());
      setSeconds(remaining);
      if (!remaining) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  if (signingIn ? auth.status !== "signed-out" : auth.status !== "authenticated") return null;

  async function send() {
    if (busy.current || resendSeconds(resendAt, Date.now())) return;
    busy.current = true;
    setPending("sending");
    setError(undefined);
    try {
      const result = await emailCode.send(recipient || email);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setRecipient(result.email);
      setCode("");
      setResendAt(Date.now() + 60_000);
      setSeconds(60);
    } finally {
      busy.current = false;
      setPending(undefined);
    }
  }

  async function verify() {
    if (busy.current || !recipient) return;
    busy.current = true;
    setPending("verifying");
    setError(undefined);
    setCode("");
    try {
      const result = await emailCode.verify(recipient, code);
      if (!result.ok) setError(result.error);
      else if (props.mode === "deletion" && result.deletionSession) {
        props.onVerified(result.deletionSession);
      }
      // Normal sign-in continues through the provider's live session check.
    } finally {
      busy.current = false;
      setPending(undefined);
    }
  }

  function changeEmail() {
    setRecipient("");
    setCode("");
    setError(undefined);
    setResendAt(0);
    setSeconds(0);
  }

  const SendButton = signingIn ? PrimaryButton : SecondaryButton;
  return (
    <>
      {signingIn ? (
        <>
          <Text style={styles.inputLabel}>{t("components.forms.account.email")}</Text>
          <TextInput
            accessibilityLabel={t("components.forms.account.email")}
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!pending && !recipient}
            keyboardType="email-address"
            onChangeText={(value) => { setEmail(value); setError(undefined); }}
            onSubmitEditing={() => void send()}
            placeholder={t("components.forms.account.emailPlaceholder")}
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={recipient || email}
          />
        </>
      ) : auth.status === "authenticated" ? (
        <Body>{auth.user.email ?? t("components.forms.account.emailUnavailable")}</Body>
      ) : null}
      {recipient ? (
        <>
          <Body>{t("components.forms.otp.hint")}</Body>
          <Text style={styles.inputLabel}>{t("components.forms.otp.code")}</Text>
          <TextInput
            accessibilityLabel={t("components.forms.otp.code")}
            autoComplete="one-time-code"
            autoCorrect={false}
            autoFocus
            editable={!pending}
            keyboardType="number-pad"
            onChangeText={(value) => { setCode(value); setError(undefined); }}
            onSubmitEditing={() => void verify()}
            style={styles.input}
            value={code}
          />
          <PrimaryButton
            disabled={Boolean(pending) || !code.trim()}
            title={pending === "verifying" ? t("components.forms.otp.verifying") : t("components.forms.otp.verify")}
            onPress={() => void verify()}
          />
        </>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
          {t(`components.forms.otp.${error}`)}
        </Text>
      ) : null}
      {recipient ? (
        <SecondaryButton
          disabled={Boolean(pending) || seconds > 0}
          title={pending === "sending" ? t("components.forms.otp.sending")
            : seconds ? t("components.forms.otp.countdown", { seconds }) : t("components.forms.otp.resend")}
          onPress={() => void send()}
        />
      ) : (
        <SendButton
          disabled={Boolean(pending)}
          title={pending ? t("components.forms.otp.sending") : t("components.forms.otp.send")}
          onPress={() => void send()}
        />
      )}
      {signingIn && recipient ? (
        <SecondaryButton disabled={Boolean(pending)} title={t("components.forms.otp.changeEmail")} onPress={changeEmail} />
      ) : null}
      <SecondaryButton
        disabled={pending === "verifying"}
        title={signingIn ? t("components.forms.account.continueGuest") : t("components.forms.deletion.keepAccount")}
        onPress={props.mode === "sign-in" ? continueAsGuest : props.onCancel}
      />
    </>
  );
}

const styles = StyleSheet.create({
  inputLabel: { color: colors.text, fontSize: typography.small, fontWeight: "800", marginTop: spacing.sm },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: typography.body,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
  },
  error: { color: colors.danger, fontSize: typography.small, lineHeight: 20 },
});
