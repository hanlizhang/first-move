import { router } from "expo-router";
import { Screen, Body, PrimaryButton } from "../components/ui.tsx";
import { useI18n } from "../i18n/use-i18n.ts";

export default function NotFound() {
  const { t } = useI18n();
  return <Screen title={t("notFound.title")}>
    <Body>{t("notFound.description")}</Body>
    <PrimaryButton title={t("notFound.return")} onPress={() => router.replace("/")} />
  </Screen>;
}
