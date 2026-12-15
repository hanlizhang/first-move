import type { Direction, StuckState } from "../domain/models.ts";
import { FIRST_MOVE_TEMPLATES } from "../domain/templates.ts";
import { CAT_ITEM_IDS, type CatItemId } from "../domain/cat-items.ts";
import type { CatPose } from "../domain/cat.ts";
import type { CatInteractionPhase } from "../domain/cat-interactions.ts";
import { domainResources } from "./resources/domain.ts";
import { translate, type Translate, type TranslationKey } from "./i18n.ts";
import { m } from "./messages.ts";

const directions: Record<Direction, TranslationKey> = {
  "Work & Study": "directions.work", "Daily Life": "directions.daily",
  "Exercise & Movement": "directions.movement", "Intentional Entertainment": "directions.entertainment", Rest: "directions.rest",
};
const stuckStates: Record<StuckState, TranslationKey> = {
  "scrolling and unable to stop": "stuckStates.scrolling",
  "in bed and unable to get up": "stuckStates.inBed",
  "knows what to do but cannot start": "stuckStates.cannotStart",
  "overwhelmed by a large task": "stuckStates.overwhelmed",
  "needs intentional rest": "stuckStates.needsRest",
  "unsure what is needed": "stuckStates.unsure",
};
export function directionLabel(value: Direction, t: Translate = translate): string { return t(directions[value]); }
export function stuckStateLabel(value: StuckState, t: Translate = translate): string {
  const label = t(stuckStates[value]);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Only use for new, unedited suggestions. Never infer a template from saved text. */
export function templateText(id: string, t: Translate = translate): string {
  return FIRST_MOVE_TEMPLATES.some((entry) => entry.id === id) ? t(`templates.${id}` as TranslationKey) : "";
}

export function catItemNameMessage(id: CatItemId) { return m(`cat.items.${id}.name` as TranslationKey); }
export function catItemName(id: string, t: Translate = translate): string {
  return CAT_ITEM_IDS.includes(id as CatItemId) ? t(`cat.items.${id}.name` as TranslationKey) : id;
}
export function catItemDescription(id: string, t: Translate = translate): string {
  return CAT_ITEM_IDS.includes(id as CatItemId) ? t(`cat.items.${id}.description` as TranslationKey) : "";
}

const chapterDays = [1, 21, 28, 35, 50, 100] as const;
function chapterDay(days: number) { return [...chapterDays].reverse().find((day) => days >= day) ?? 1; }
export function catStage(days: number, t: Translate = translate): string { return t(`cat.growth.day${chapterDay(days)}.title` as TranslationKey); }
export function catGrowthDescription(days: number, t: Translate = translate): string { return t(`cat.growth.day${chapterDay(days)}.description` as TranslationKey); }
export function catUnlockLabel(day: number, t: Translate = translate): string {
  const key = `cat.unlocks.day${day}`;
  return key in domainResources.en ? t(key as TranslationKey) : "";
}
export function catCaption(phase: CatInteractionPhase, t: Translate = translate): string { return t(`cat.interactions.${phase}` as TranslationKey); }

const posePhases: Record<CatPose, CatInteractionPhase> = {
  sitting: "sitting", walking: "walking", sleeping: "sleeping", milk: "milk", "wet-food": "wet-food", food: "kibble", treat: "soft-treat",
  "freeze-dried-treat": "freeze-dried-treat", yarn: "yarn-action", wand: "wand-follow", anticipating: "yarn-anticipate", pouncing: "wand-pounce",
  mouse: "mouse-chase", "scratching-left": "scratch", "scratching-right": "scratch", watching: "perch", climbing: "tree-climb", perched: "tree-perch",
  "high-five": "high-five", "paw-shake": "paw-shake", butterfly: "butterfly-chase", garden: "garden",
};
export function catReactionLabel(pose: CatPose, t: Translate = translate, furnitureId?: CatItemId): string {
  if (pose === "sleeping" && furnitureId === "cat-bed") return t("cat.reactions.bedNap");
  if (pose === "sleeping" && furnitureId === "window-cushion") return t("cat.reactions.windowNap");
  return catCaption(posePhases[pose], t);
}

// Existing animation state carries catalog-owned captions. Translate them only at
// display, avoiding any change to animation phase/effect dependencies or timers.
const captionKeys = new Map<string, TranslationKey>(Object.entries(domainResources.en)
  .filter(([key]) => key.startsWith("cat.interactions.") || key.startsWith("cat.reactions."))
  .map(([key, value]) => [value, key as TranslationKey]));
export function catCaptionFromEnglish(caption: string, t: Translate = translate): string {
  const key = captionKeys.get(caption);
  return key ? t(key) : caption;
}
/** The domain layer already decides whether this message is eligible to appear. */
export function gentleReturnLabel(_days?: number, t: Translate = translate): string { return t("cat.returnAfterAbsence"); }
