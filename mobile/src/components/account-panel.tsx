import { useI18n } from "../i18n/use-i18n.ts";
import { translate as t } from "../i18n/i18n.ts";
import { m, renderMessage, systemMessage, type Message } from "../i18n/messages.ts";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { EmailCodeForm } from "./email-code-form.tsx";
import { useFirstMoveApp } from "../app-state/app-provider.tsx";
import { colors, spacing } from "../theme/tokens.ts";
import {
  Body,
  Card,
  Heading,
  Label,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
} from "./ui.tsx";

export function AccountPanel() {
  useI18n();
  const {
    auth,
    cloud,
    sync,
    continueAsGuest,
    openSignIn,
    signOut,
    retryAuthRestore,
    refreshCloud,
    startFreshCloudWorkspace,
  } = useFirstMoveApp();
  const [pending, setPending] = useState(false);
  const [setupPending, setSetupPending] = useState(false);
  const [setupMessage, setSetupMessage] = useState<Message | undefined>();

  if (auth.status === "loading") return <LoadingState label={t("components.forms.account.restoring")} />;

  if (auth.status === "error") {
    return (
      <Card tone="danger">
        <Label>{t("components.forms.account.needsAttention")}</Label>
        <Heading>{t("components.forms.account.guestSafe")}</Heading>
        <Body>{systemMessage(auth.message, t)}</Body>
        <PrimaryButton title={t("components.forms.account.continueGuest")} onPress={continueAsGuest} />
        <SecondaryButton title={t("components.forms.account.retryRestore")} onPress={() => void retryAuthRestore()} />
      </Card>
    );
  }

  if (auth.status === "guest") {
    return (
      <Card tone="primary">
        <Label>{t("components.forms.account.guestMode")}</Label>
        <Heading>{t("components.forms.account.separateHeading")}</Heading>
        <Body>
          {t("components.forms.account.separateBody")}</Body>
        <PrimaryButton title={t("components.forms.account.syncAcrossDevices")} onPress={openSignIn} />
      </Card>
    );
  }

  if (auth.status === "authenticated") {
    return (
      <View style={styles.group}>
        <View style={styles.section}>
          <Label>{t("components.forms.account.account")}</Label>
          <Heading>{t("components.forms.account.signedIn")}</Heading>
          <Body>{auth.user.email ?? t("components.forms.account.emailUnavailable")}</Body>
          <SecondaryButton
            disabled={pending}
            title={pending ? t("components.forms.account.signingOut") : t("components.forms.account.signOut")}
            onPress={() =>
              void runPending(async () => {
                await signOut();
              })
            }
          />
          <Body muted>{t("components.forms.account.signOutKeepsSeparate")}</Body>
        </View>
        <CloudStatusCard
          onRefresh={() => void refreshCloud()}
          onStartFresh={() => void runStartFresh()}
        />
      </View>
    );
  }

  return (
    <Card>
      <Label>{t("components.forms.account.optional")}</Label>
      <Heading>{t("components.forms.account.syncAcrossDevices")}</Heading>
      <Body>
        {t("components.forms.account.emailSignInHelp")}</Body>
      <EmailCodeForm mode="sign-in" />
      {auth.message ? <Body>{systemMessage(auth.message, t)}</Body> : null}
    </Card>
  );

  async function runPending(action: () => Promise<void>) {
    setPending(true);
    try {
      await action();
    } finally {
      setPending(false);
    }
  }

  async function runStartFresh() {
    setSetupPending(true);
    setSetupMessage(undefined);
    try {
      const result = await startFreshCloudWorkspace();
      setSetupMessage(result.message);
    } catch {
      setSetupMessage(
        m("components.forms.account.freshFailed"),
      );
    } finally {
      setSetupPending(false);
    }
  }

  function CloudStatusCard({
    onRefresh,
    onStartFresh,
  }: {
    onRefresh: () => void;
    onStartFresh: () => void;
  }) {
  useI18n();
    if (sync.status === "local") return null;
    if (sync.status === "loading") {
      return (
        <Card>
          <Label>{t("components.forms.account.loadingCloud")}</Label>
          <Body>{t("components.forms.account.checkingCloud")}</Body>
        </Card>
      );
    }
    if (sync.status === "write-disabled") {
      return (
        <Card tone="warning">
          <Label>{t("components.forms.account.setUpSync")}</Label>
          <Heading>{t("components.forms.account.emptySyncedAccount")}</Heading>
          <Body>{systemMessage(sync.message, t)}</Body>
          <Body>
            {t("components.forms.account.freshSeparate")}</Body>
          <PrimaryButton
            disabled={setupPending}
            title={setupPending ? t("components.forms.account.startingFresh") : t("components.forms.account.startFresh")}
            onPress={onStartFresh}
          />
          <SecondaryButton title={t("components.forms.account.recheckCloud")} onPress={onRefresh} />
          <SecondaryButton title={t("components.forms.account.continueGuest")} onPress={continueAsGuest} />
          {setupMessage ? <Body>{typeof setupMessage === "string" ? systemMessage(setupMessage, t) : renderMessage(setupMessage, t)}</Body> : null}
        </Card>
      );
    }
    if (sync.status === "pending" || sync.status === "syncing") {
      return (
        <Card tone="warning">
          <Label>{sync.status === "pending" ? t("components.forms.account.pendingSync") : t("components.forms.account.syncing")}</Label>
          <Heading>
            {t("components.forms.account.queuedChange", { count: sync.pendingCount })}
          </Heading>
          <Body muted>
            {t("components.forms.account.savedOnDevice")}</Body>
          <SecondaryButton title={t("components.forms.account.retryRefresh")} onPress={onRefresh} />
        </Card>
      );
    }
    if (sync.status === "offline") {
      return (
        <Card tone="warning">
          <Label>{t("components.forms.account.offlineRetryPending")}</Label>
          <Heading>{t("components.forms.account.savedChangesSafe")}</Heading>
          <Body>{systemMessage(sync.message, t)}</Body>
          <SecondaryButton title={t("components.forms.account.retryRefresh")} onPress={onRefresh} />
        </Card>
      );
    }
    if (sync.status === "error") {
      return (
        <Card tone="danger">
          <Label>{t("components.forms.account.syncError")}</Label>
          <Body>{systemMessage(sync.message, t)}</Body>
          <SecondaryButton title={t("components.forms.account.retryRefresh")} onPress={onRefresh} />
        </Card>
      );
    }
    if (sync.status === "synced" && cloud.status === "ready") {
      return (
        <View style={styles.section}>
          <Label>{t("components.forms.account.syncedUpToDate")}</Label>
          <Heading>{t("components.forms.account.progressSynced")}</Heading>
          <Body muted>
            {t("components.forms.account.syncedFeatures")}</Body>
          <SecondaryButton title={t("components.forms.account.refreshCloud")} onPress={onRefresh} />
        </View>
      );
    }
    if (sync.status === "synced") {
      return (
        <View style={styles.section}>
          <Label>{t("components.forms.account.syncedUpToDate")}</Label>
          <Heading>{t("components.forms.account.progressSynced")}</Heading>
          <SecondaryButton title={t("components.forms.account.refreshCloud")} onPress={onRefresh} />
        </View>
      );
    }
    return null;
  }
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  section: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
});
