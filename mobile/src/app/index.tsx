import { translate as tr } from "../i18n/i18n.ts";
import { useI18n } from "../i18n/use-i18n.ts";
import { Redirect } from "expo-router";

import { useFirstMoveApp } from "../app-state/app-provider.tsx";
import { AccountPanel } from "../components/account-panel.tsx";
import { LoadingState, Screen } from "../components/ui.tsx";

export default function WelcomeScreen() {
  useI18n();
  const { auth } = useFirstMoveApp();
  if (auth.status === "loading") {
    return (
      <Screen title={tr("routes.index.firstMove.1fd58")}>
        <LoadingState />
      </Screen>
    );
  }
  if (auth.status === "guest" || auth.status === "authenticated") {
    return <Redirect href="/(tabs)/first-moves" />;
  }
  return (
    <Screen
      automaticallyAdjustKeyboardInsets
      eyebrow={tr("routes.index.aGentleBeginning.bda82")}
      title={tr("routes.index.makeOneSmallMove.8d036")}
      description={tr("routes.index.useGuestModeWithoutAnAccountOr.06491")}
    >
      <AccountPanel />
    </Screen>
  );
}
