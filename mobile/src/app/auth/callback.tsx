import { systemMessage } from "../../i18n/messages.ts";
import { translate as tr } from "../../i18n/i18n.ts";
import { useI18n } from "../../i18n/use-i18n.ts";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";

import { handleAuthCallback, type CallbackResult } from "../../auth/callback.ts";
import { getSupabaseClient } from "../../supabase/client.ts";
import { Body, Card, Heading, Label, LoadingState, PrimaryButton, Screen } from "../../components/ui.tsx";

export default function AuthCallbackScreen() {
  useI18n();
  const callbackUrl = Linking.useLinkingURL();
  const router = useRouter();
  const handledUrl = useRef<string | undefined>(undefined);
  const [result, setResult] = useState<CallbackResult>();

  useEffect(() => {
    if (!callbackUrl || handledUrl.current === callbackUrl) return;
    handledUrl.current = callbackUrl;
    let active = true;
    let callbackAuth;
    try {
      callbackAuth = getSupabaseClient().auth;
    } catch {
      const timer = setTimeout(() => {
        setResult({
          status: "invalid",
          message: "Account services are not configured. Return to Settings to use Guest Mode.",
        });
      }, 0);
      return () => clearTimeout(timer);
    }
    void handleAuthCallback(callbackUrl, callbackAuth)
      .then((nextResult) => {
        if (!active) return;
        setResult(nextResult);
        Linking.clearInitialURL();
        if (nextResult.status === "success") {
          router.replace("/(tabs)/settings");
        }
      })
      .catch(() => {
        if (active) {
          setResult({
            status: "invalid",
            message: "This sign-in link is invalid or expired. Request an email code from Settings.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [callbackUrl, router]);

  return (
    <Screen eyebrow={tr("routes.authCallback.secureSignIn.30d65")} title={tr("routes.authCallback.openingFirstMove.025aa")}>
      {!result ? (
        <LoadingState label={tr("routes.authCallback.finishingSignIn.efd68")} />
      ) : result.status === "invalid" ? (
        <Card tone="danger">
          <Label>{tr("routes.authCallback.linkNeedsAttention.7dea3")}</Label>
          <Heading>{tr("routes.authCallback.requestANewSignInLink.0f1f7")}</Heading>
          <Body>{result.message === "Account services are not configured. Return to Settings to use Guest Mode."
            ? tr("routes.authCallback.accountServicesAreNotConfiguredReturnTo.3e508")
            : systemMessage(result.message, tr)}</Body>
          <PrimaryButton title={tr("routes.authCallback.openSettings.13463")} onPress={() => router.replace("/(tabs)/settings")} />
        </Card>
      ) : (
        <Card tone="success">
          <Heading>{tr("routes.authCallback.signedIn.1b6c5")}</Heading>
          <Body>{tr("routes.authCallback.loadingYourAccountState.24cca")}</Body>
        </Card>
      )}
    </Screen>
  );
}
