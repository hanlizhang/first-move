import { catGrowthStory } from "../domain/cat.ts";
import type { CelebrationEvent } from "../domain/celebrations.ts";
import { catItemName, catStage } from "./labels.ts";
import { translate, type Translate, type TranslationKey } from "./i18n.ts";

/** Localized presentation only. Never enqueue this copy or use its text as an event ID. */
export function presentCelebration(event: CelebrationEvent, t: Translate = translate): CelebrationEvent {
  const sourceLabel = celebrationSourceLabel(event, t);
  const milestone = event.milestone ? {
    ...event.milestone,
    chapter: milestoneChapter(event, t),
    reward: event.milestone.unlockedItemIds.length
      ? t("celebrations.milestone.itemsUnlocked", {
          items: itemList(event.milestone.unlockedItemIds.map((id) => catItemName(id, t)), t),
        })
      : t("celebrations.milestone.activeDayReached"),
  } : undefined;
  const display = { ...event, sourceLabel, ...(milestone ? { milestone } : {}) };
  return { ...display, accessibleLabel: celebrationAccessibleLabel(display, t) };
}

function celebrationSourceLabel(event: CelebrationEvent, t: Translate): string {
  if (event.focus) return t(event.focus.outcome === "completed" ? "celebrations.focus.complete" : "celebrations.focus.saved");
  if (event.sourceKey.startsWith("qa:points")) return t("celebrations.task.complete");
  if (event.sourceKey.startsWith("qa:milestone") || event.sourceKey.startsWith("qa:combined")) {
    return t("components.celebration.source.catRoom");
  }
  const sources = [...new Set(event.sourceKey.split("|").map((source) => source.split(":")[0]))];
  const keys: Record<string, TranslationKey> = {
    task: "celebrations.task.complete",
    habit: "celebrations.habit.checked",
    session: "celebrations.focus.complete",
    morning: "celebrations.morning.complete",
    reflection: "celebrations.reflection.saved",
  };
  return t(sources.length === 1 ? keys[sources[0]!] ?? "celebrations.progress.saved" : "celebrations.progress.saved");
}

function milestoneChapter(event: CelebrationEvent, t: Translate): string {
  const afterDays = event.activeDayTotal ?? event.milestone?.day ?? 0;
  const beforeDays = afterDays - (event.activeDayDelta ?? 0);
  const changed = catGrowthStory(beforeDays).title !== catGrowthStory(afterDays).title;
  const preview = event.sourceKey.startsWith("qa:milestone") || event.sourceKey.startsWith("qa:combined");
  return changed || preview ? catStage(afterDays, t) : t("celebrations.milestone.somethingNew");
}

function itemList(items: string[], t: Translate): string {
  if (items.length < 2) return items[0] ?? t("celebrations.milestone.fallback");
  if (items.length === 2) return t("celebrations.milestone.listTwo", { first: items[0]!, second: items[1]! });
  return t("celebrations.milestone.listMany", { prefix: items.slice(0, -1).join(t("components.celebration.listSeparator")), last: items.at(-1)! });
}

export function positivePoints(points: number, t: Translate = translate): string {
  const value = Number.isInteger(points) ? String(points) : points.toFixed(1);
  return t("celebrations.points.positive", { count: points, value });
}

export function focusDurationSaved(durationMs: number, t: Translate = translate): string {
  return t("celebrations.focus.durationSaved", { count: Math.max(1, Math.round(durationMs / 60_000)) });
}

function celebrationAccessibleLabel(event: CelebrationEvent, t: Translate): string {
  const focusCopy = event.focus
    ? t(event.focus.linkedFirstMove
      ? event.focus.outcome === "completed" ? "celebrations.focus.firstMoveCompletedA11y" : "celebrations.focus.firstMoveStoppedA11y"
      : event.focus.outcome === "completed" ? "celebrations.focus.completedA11y" : "celebrations.focus.stoppedA11y",
    { label: event.focus.label })
    : undefined;
  const activeDayCopy = event.activeDayDelta ? t("celebrations.activeDay.incrementA11y", { count: event.activeDayDelta }) : undefined;
  const pointsCopy = event.points ? t("components.celebration.sentence", { text: positivePoints(event.points, t) }) : undefined;
  if (event.milestone) return [focusCopy, t("celebrations.milestone.dayA11y", { day: event.milestone.day }),
    t("components.celebration.sentence", { text: event.milestone.chapter }),
    t("components.celebration.sentence", { text: event.milestone.reward }), activeDayCopy, pointsCopy].filter(Boolean).join(" ");
  if (event.activeDayDelta) return [focusCopy, t("celebrations.activeDay.showedUp"), activeDayCopy, pointsCopy].filter(Boolean).join(" ");
  if (event.focus) return [focusCopy, focusDurationSaved(event.focus.durationMs, t), pointsCopy].filter(Boolean).join(" ");
  return [t("components.celebration.sentence", { text: event.sourceLabel }), pointsCopy].filter(Boolean).join(" ");
}
