import type { HabitSchedule, Weekday } from "../domain/models.ts";
import { FIRST_MOVE_TEMPLATES } from "../domain/templates.ts";
import type { Translate, TranslationKey } from "./i18n.ts";
import { templateText } from "./labels.ts";

const weekdayKeys: Record<Weekday, TranslationKey> = {
  sun: "routes.habits.sun.48c98",
  mon: "routes.habits.mon.24b2a",
  tue: "routes.habits.tue.52954",
  wed: "routes.habits.wed.23408",
  thu: "routes.habits.thu.3593c",
  fri: "routes.habits.fri.bbd6e",
  sat: "routes.habits.sat.6b782",
};

export function weekdayLabel(weekday: Weekday, t: Translate): string {
  return t(weekdayKeys[weekday]);
}

export function habitScheduleLabel(schedule: HabitSchedule, t: Translate): string {
  return schedule.kind === "daily"
    ? t("routes.habits.daily.72829")
    : schedule.weekdays.map((weekday) => weekdayLabel(weekday, t)).join(t("routes.habits.listSeparator"));
}

/** Only unsaved, unedited suggestions carry a template ID. Literal user/history text never does. */
export function firstMoveDraftText(templateId: string | undefined, text: string, t: Translate): string {
  if (templateId === "visual-preview-template") {
    return t("routes.first_moves.writeTheTaskTitleAndOneAction.5c975");
  }
  return templateId && FIRST_MOVE_TEMPLATES.some((template) => template.id === templateId)
    ? templateText(templateId, t)
    : text;
}

/** Preserve the domain's manual-title → linked-title → new-session-default precedence. */
export function newFocusLabel(label: string, mode: "countdown" | "stopwatch", t: Translate, linkedTitle?: string): string {
  if (label.trim()) return label;
  if (linkedTitle?.trim()) return linkedTitle;
  return t(mode === "countdown" ? "routes.focus.focusTime.b751e" : "routes.focus.trackedTime.7460f");
}
