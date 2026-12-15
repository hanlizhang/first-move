import { currentLocale, translate, type Translate } from "./i18n.ts";
import type { AppLanguage } from "./locale-policy.ts";

export function formatNumber(value: number, locale: AppLanguage = currentLocale(), options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(locale, options).format(value);
}

export function formatDate(value: Date | number | string, locale: AppLanguage = currentLocale(), options?: Intl.DateTimeFormatOptions): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  try { return new Intl.DateTimeFormat(locale, options).format(date); }
  catch {
    const safeOptions = { ...options };
    delete safeOptions.timeZone;
    return new Intl.DateTimeFormat(locale, safeOptions).format(date);
  }
}

/** Compact duration display; timing arithmetic remains in the domain layer. */
export function formatDurationWords(durationMs: number, t: Translate = translate): string {
  const totalSeconds = Math.max(0, Math.floor(Number.isFinite(durationMs) ? durationMs / 1_000 : 0));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return t(minutes > 0 ? "common.duration.hoursMinutes" : "common.duration.hours", { hours, minutes });
  if (minutes > 0) return t(seconds > 0 ? "common.duration.minutesSeconds" : "common.duration.minutes", { minutes, seconds });
  return t("common.duration.seconds", { seconds });
}
