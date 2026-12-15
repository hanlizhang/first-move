import { translate, type Translate, type TranslationKey } from "./i18n.ts";
import { domainResources } from "./resources/domain.ts";

export interface MessageDescriptor {
  key: TranslationKey;
  values?: Record<string, string | number | boolean | null | undefined | MessageDescriptor>;
}
export type Message = string | MessageDescriptor;

export function m(key: TranslationKey, values?: MessageDescriptor["values"]): MessageDescriptor {
  return { key, ...(values ? { values } : {}) };
}

export function renderMessage(message: Message | undefined | null, t: Translate = translate): string {
  if (message == null) return "";
  if (typeof message === "string") return message;
  const values = Object.fromEntries(Object.entries(message.values ?? {}).map(([key, value]) => [
    key, value && typeof value === "object" ? renderMessage(value, t) : value,
  ]));
  return t(message.key, values);
}

// Existing auth/sync result interfaces return fixed English diagnostics. Map only
// those owned messages at their UI boundary, never arbitrary user-entered text.
const systemKeys = new Map<string, TranslationKey>(Object.entries(domainResources.en)
  .filter(([key]) => key.startsWith("messages."))
  .map(([key, value]) => [value, key as TranslationKey]));

export function systemMessage(message: string | undefined | null, t: Translate = translate): string {
  if (!message) return "";
  const key = systemKeys.get(message);
  return key ? t(key) : t("common.error.generic");
}
