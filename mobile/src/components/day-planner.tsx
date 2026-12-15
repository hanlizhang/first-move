import { directionLabel } from "../i18n/labels.ts";
import { useI18n } from "../i18n/use-i18n.ts";
import { translate as t } from "../i18n/i18n.ts";
import { m, renderMessage, type Message } from "../i18n/messages.ts";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useFirstMoveApp } from "../app-state/app-provider.tsx";
import {
  blankPlanningReviewItem,
  canMoveReviewItemToGroup,
  nextAvailableReviewGroup,
  validPlanningReview,
} from "../domain/day-planning.ts";
import {
  DIRECTIONS,
  INTENDED_DURATIONS,
  type Direction,
  type IntendedDuration,
  type PlanningReviewItem,
} from "../domain/models.ts";
import { getPendingIntent } from "../domain/app-state.ts";
import { colors, radii, spacing, touchTarget, typography } from "../theme/tokens.ts";
import {
  Body,
  Card,
  Heading,
  Label,
  PrimaryButton,
  SecondaryButton,
} from "./ui.tsx";

export function DayPlanner({ dateKey }: { dateKey: string }) {
  useI18n();
  const router = useRouter();
  const {
    confirmDailyPlan,
    dailyPlans,
    workspaceEditable,
  } = useFirstMoveApp();
  const existing = useMemo(
    () => dailyPlans.find((plan) => plan.dateKey === dateKey),
    [dailyPlans, dateKey],
  );
  const [items, setItems] = useState<PlanningReviewItem[]>();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Message>("");
  const [reviewingExisting, setReviewingExisting] = useState(false);

  if (existing && !reviewingExisting && !items) {
    const firstMove = existing.items.find((item) => item.group === "first-move");
    return (
      <Card tone="primary">
        <Label>{t("components.celebration.planning.title")}</Label>
        <Heading>{t("components.celebration.planning.ready")}</Heading>
        <Body muted>
          {t("components.celebration.planning.counts", { priorityCount: existing.items.filter((item) => item.group === "priority").length, optionalCount: existing.items.filter((item) => item.group === "optional").length })}
        </Body>
        {firstMove ? <Body>{t("components.celebration.planning.firstMoveLine", { firstStep: firstMove.firstStep })}</Body> : null}
        <SecondaryButton
          disabled={!workspaceEditable}
          onPress={() => {
            setItems(existing.items.map((item) => ({ ...item })));
            setReviewingExisting(true);
            setNotice(m("components.celebration.planning.reviewNotice"));
          }}
          title={t("components.celebration.planning.reviewButton")}
        />
        {firstMove ? (
          <PrimaryButton
            onPress={() => router.push("/(tabs)/focus")}
            title={t("components.celebration.planning.openFocus")}
          />
        ) : null}
      </Card>
    );
  }

  return (
    <Card tone="primary">
      <Label>{t("components.celebration.planning.optionalPlanning")}</Label>
      <Heading>{t("components.celebration.planning.title")}</Heading>
      {!items ? (
        <>
          <Body muted>
            {t("components.celebration.planning.intro")}</Body>
          <SecondaryButton
            disabled={!workspaceEditable}
            onPress={() => {
              setItems([blankPlanningReviewItem()]);
              setNotice(m("components.celebration.planning.reviewNotice"));
            }}
            title={t("components.celebration.planning.manual")}
          />
          <SecondaryButton
            onPress={() => router.push("/tasks")}
            title={t("components.celebration.planning.createTasks")}
          />
        </>
      ) : (
        <>
          <Body muted>
            {t("components.celebration.planning.reviewHelp")}</Body>
          {items.map((item, index) => (
            <ReviewItem
              first={index === 0}
              item={item}
              key={item.id}
              last={index === items.length - 1}
              onDelete={() => setItems((current) => current?.filter((candidate) => candidate.id !== item.id))}
              onMove={(offset) => moveItem(index, offset)}
              onPatch={(patch) => updateItem(item.id, patch)}
              onSetGroup={(group) => setGroup(item.id, group)}
            />
          ))}
          <SecondaryButton
            onPress={addItem}
            title={t("components.celebration.planning.addItem")}
          />
          <PrimaryButton
            disabled={saving || !workspaceEditable}
            onPress={() => void confirm()}
            title={saving ? t("components.celebration.planning.saving") : t("components.celebration.planning.confirm")}
          />
          <SecondaryButton
            disabled={saving}
            onPress={() => {
              setItems(undefined);
              setReviewingExisting(false);
              setNotice(m("components.celebration.planning.cancelNotice"));
            }}
            title={t("components.celebration.planning.cancelReview")}
          />
        </>
      )}
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {renderMessage(notice, t)}
        </Text>
      ) : null}
    </Card>
  );

  function updateItem(id: string, patch: Partial<PlanningReviewItem>) {
    setItems((current) =>
      current?.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  function setGroup(id: string, group: PlanningReviewItem["group"]) {
    if (!items || !canMoveReviewItemToGroup(items, id, group)) {
      setNotice(
        group === "first-move"
          ? m("components.celebration.planning.firstMoveLimit")
          : m("components.celebration.planning.groupLimit", { group: m(group === "priority" ? "components.celebration.planning.priorityAdjective" : "components.celebration.planning.optionalAdjective") }),
      );
      return;
    }
    updateItem(id, { group });
  }

  function moveItem(index: number, offset: -1 | 1) {
    setItems((current) => {
      if (!current) return current;
      const destination = index + offset;
      if (destination < 0 || destination >= current.length) return current;
      const next = [...current];
      [next[index], next[destination]] = [next[destination]!, next[index]!];
      return next;
    });
  }

  function addItem() {
    if (!items) return;
    const group = nextAvailableReviewGroup(items);
    if (!group) {
      setNotice(m("components.celebration.planning.taskLimit"));
      return;
    }
    setItems([...items, blankPlanningReviewItem(group)]);
  }

  async function confirm() {
    if (!items || !validPlanningReview(items)) {
      setNotice(m("components.celebration.planning.requiredFields"));
      return;
    }
    setSaving(true);
    setNotice("");
    const next = await confirmDailyPlan(dateKey, items);
    setSaving(false);
    if (!next) {
      setNotice(m("components.celebration.planning.saveFailed"));
      return;
    }
    const hasFirstMove = Boolean(getPendingIntent(next));
    setItems(undefined);
    setReviewingExisting(false);
    setNotice(
      hasFirstMove
        ? m("components.celebration.planning.savedWithFirstMove")
        : m("components.celebration.planning.savedWithoutFirstMove"),
    );
  }
}

function ReviewItem({
  first,
  item,
  last,
  onDelete,
  onMove,
  onPatch,
  onSetGroup,
}: {
  first: boolean;
  item: PlanningReviewItem;
  last: boolean;
  onDelete(): void;
  onMove(offset: -1 | 1): void;
  onPatch(patch: Partial<PlanningReviewItem>): void;
  onSetGroup(group: PlanningReviewItem["group"]): void;
}) {
  useI18n();
  return (
    <View style={styles.reviewItem}>
      <Text style={styles.itemLabel}>{groupLabel(item.group)}</Text>
      <TextInput
        accessibilityLabel={t("components.celebration.planning.itemTitleA11y", { group: groupLabel(item.group) })}
        maxLength={160}
        onChangeText={(title) => onPatch({ title })}
        placeholder={t("components.celebration.planning.titlePlaceholder")}
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        value={item.title}
      />
      <TextInput
        accessibilityLabel={t("components.celebration.planning.itemFirstStepA11y", { group: groupLabel(item.group) })}
        maxLength={160}
        onChangeText={(firstStep) => onPatch({ firstStep })}
        placeholder={t("components.celebration.planning.firstStepPlaceholder")}
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        value={item.firstStep}
      />
      <Text style={styles.controlLabel}>{t("components.celebration.planning.type")}</Text>
      <View style={styles.chips}>
        {(["first-move", "priority", "optional"] as const).map((group) => (
          <Chip
            key={group}
            label={groupLabel(group)}
            onPress={() => onSetGroup(group)}
            selected={item.group === group}
          />
        ))}
      </View>
      <Text style={styles.controlLabel}>{t("components.celebration.planning.direction")}</Text>
      <View style={styles.chips}>
        {DIRECTIONS.map((direction) => (
          <Chip
            key={direction}
            label={directionLabel(direction, t)}
            onPress={() => onPatch({ category: direction as Direction })}
            selected={item.category === direction}
          />
        ))}
      </View>
      <Text style={styles.controlLabel}>{t("components.celebration.planning.duration")}</Text>
      <View style={styles.chips}>
        {INTENDED_DURATIONS.map((duration) => (
          <Chip
            key={duration}
            label={t("components.celebration.planning.minutes", { duration })}
            onPress={() => onPatch({ durationMinutes: duration as IntendedDuration })}
            selected={item.durationMinutes === duration}
          />
        ))}
      </View>
      <View style={styles.itemActions}>
        <SmallButton disabled={first} label={t("components.celebration.planning.moveUp")} onPress={() => onMove(-1)} />
        <SmallButton disabled={last} label={t("components.celebration.planning.moveDown")} onPress={() => onMove(1)} />
        <SmallButton label={t("components.celebration.planning.delete")} onPress={onDelete} />
      </View>
    </View>
  );
}

function Chip({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress(): void;
  selected: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function SmallButton({
  disabled = false,
  label,
  onPress,
}: {
  disabled?: boolean;
  label: string;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.smallButton, disabled && styles.disabled]}
    >
      <Text style={styles.smallButtonText}>{label}</Text>
    </Pressable>
  );
}

function groupLabel(group: PlanningReviewItem["group"]): string {
  if (group === "first-move") return t("components.celebration.planning.groupFirstMove");
  if (group === "priority") return t("components.celebration.planning.groupPriority");
  return t("components.celebration.planning.groupOptional");
}

const styles = StyleSheet.create({
  notice: { color: colors.primary, fontSize: typography.small, lineHeight: 21 },
  reviewItem: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  itemLabel: { color: colors.primary, fontSize: typography.small, fontWeight: "800" },
  input: {
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: typography.body,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  controlLabel: { color: colors.textMuted, fontSize: typography.label, fontWeight: "800" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: typography.small, fontWeight: "700" },
  chipTextSelected: { color: "#FFFFFF" },
  itemActions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  smallButton: {
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  smallButtonText: { color: colors.text, fontSize: typography.small, fontWeight: "700" },
  disabled: { opacity: 0.45 },
});
