import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { currentLocale, type Translate } from "./i18n.ts";
import { renderMessage, type Message } from "./messages.ts";

export function useI18n() {
  const { t: nativeT } = useTranslation();
  const t = useMemo<Translate>(() => (key, values) => String(nativeT(key, values ?? {})), [nativeT]);
  return {
    t,
    locale: currentLocale(),
    renderMessage: (message: Message | undefined | null) => renderMessage(message, t),
  };
}
