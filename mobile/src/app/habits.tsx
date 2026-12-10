import { translate as t } from "../i18n/i18n.ts";
import { m, renderMessage, systemMessage, type Message } from "../i18n/messages.ts";
import { habitScheduleLabel, weekdayLabel } from "../i18n/flow-presenters.ts";
import { useI18n } from "../i18n/use-i18n.ts";
import { directionLabel } from "../i18n/labels.ts";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import { useFirstMoveApp } from "../app-state/app-provider.tsx";
import {
  DirectionPicker,
  FormLabel,
  SelectionButton,
  TitleInput,
} from "../components/domain-controls.tsx";
import { useCurrentLocalDate } from "../components/use-current-local-date.ts";
import {
  Body,
  Card,
  Heading,
  Label,
  LoadingState,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "../components/ui.tsx";
import {
  DIRECTIONS,
  WEEKDAYS,
  type AppState,
  type Direction,
  type Habit,
  type HabitSchedule,
  type Weekday,
} from "../domain/models.ts";
import {
  addHabit,
  editHabit,
  isHabitActive,
  isHabitScheduled,
  softDeleteHabit,
  toggleHabitCompletion,
} from "../domain/tasks-habits.ts";
import { colors, radii, spacing, touchTarget, typography } from "../theme/tokens.ts";

const DEFAULT_WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri"];


export default function HabitsScreen() {
  useI18n();
  const router = useRouter();
  const {
    auth,
    localWorkspace,
    localWorkspaceMessage,
    localWorkspaceStatus,
    updateLocalWorkspace,
    workspaceEditable,
  } = useFirstMoveApp();
  const today = useCurrentLocalDate();
  const [editingId, setEditingId] = useState<string>();
  const [title, setTitle] = useState("");
  const [direction, setDirection] = useState<Direction>(DIRECTIONS[0]);
  const [scheduleKind, setScheduleKind] = useState<"daily" | "weekdays">("daily");
  const [weekdays, setWeekdays] = useState<Weekday[]>(DEFAULT_WEEKDAYS);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | Message>("");
  const schedule: HabitSchedule | undefined =
    scheduleKind === "daily"
      ? { kind: "daily" }
      : weekdays.length > 0
        ? { kind: "weekdays", weekdays }
        : undefined;

  if (localWorkspaceStatus === "loading") {
    return (
      <Screen title={t("routes.habits.habits.45ab3")}>
        <LoadingState label={t("routes.habits.loadingHabitsFromThisDevice.199d4")} />
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow={t("routes.habits.today.24345")}
      title={t("routes.habits.habits.45ab3")}
      description={t("routes.habits.useADailyRhythmOrChooseSpecific.ec2fc")}
    >
      <SecondaryButton title={t("routes.habits.backToToday.b4e79")} onPress={() => router.back()} />
      {localWorkspaceMessage ? (
        <Card tone="danger">
          <Body>{systemMessage(localWorkspaceMessage)}</Body>
        </Card>
      ) : null}
      {notice ? (
        <Card>
          <Body>{renderMessage(notice)}</Body>
        </Card>
      ) : null}
      {!workspaceEditable && auth.status === "authenticated" ? (
        <Card tone="warning">
          <Label>{t("routes.habits.editingUnavailable.f31f6")}</Label>
          <Body>
            {t("routes.habits.finishLoadingYourAccountInSettingsBefore.c6d36")} </Body>
        </Card>
      ) : null}

      <Card>
        <Label>{editingId ? t("routes.habits.editHabit.4246d") : t("routes.habits.newHabit.bc5fe")}</Label>
        <FormLabel>{t("routes.habits.habitTitle.f9978")}</FormLabel>
        <TitleInput
          accessibilityLabel={t("routes.habits.habitTitle.f9978")}
          onChangeText={setTitle}
          placeholder={t("routes.habits.takeAShortWalk.854f4")}
          value={title}
        />
        <DirectionPicker onSelect={setDirection} selected={direction} />
        <FormLabel>{t("routes.habits.schedule.0a8ad")}</FormLabel>
        <View accessibilityRole="radiogroup" style={styles.choiceList}>
          <SelectionButton
            detail={t("routes.habits.everyLocalCalendarDay.f86b3")}
            label={t("routes.habits.daily.72829")}
            onPress={() => setScheduleKind("daily")}
            selected={scheduleKind === "daily"}
          />
          <SelectionButton
            detail={t("routes.habits.onlyTheWeekdaysYouChoose.d2251")}
            label={t("routes.habits.selectedWeekdays.b2b2e")}
            onPress={() => setScheduleKind("weekdays")}
            selected={scheduleKind === "weekdays"}
          />
        </View>
        {scheduleKind === "weekdays" ? (
          <>
            <FormLabel>{t("routes.habits.weekdays.4ffc6")}</FormLabel>
            <View style={styles.weekdayRow}>
              {WEEKDAYS.map((weekday) => {
                const selected = weekdays.includes(weekday);
                return (
                  <Pressable
                    accessibilityLabel={t("routes.habits.selectedRemoveAddWeekdayLabelsWeekday.89cd7", { action: selected ? t("routes.habits.remove.e9639") : t("routes.habits.add.61cc5"), weekday: weekdayLabel(weekday, t) })}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    key={weekday}
                    onPress={() => toggleWeekday(weekday)}
                    style={({ pressed }) => [
                      styles.weekday,
                      selected && styles.weekdaySelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.weekdayText,
                        selected && styles.weekdayTextSelected,
                      ]}
                    >
                      {weekdayLabel(weekday, t)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {!weekdays.length ? (
              <Text accessibilityLiveRegion="polite" style={styles.validationText}>
                {t("routes.habits.chooseAtLeastOneWeekday.b2f84")} </Text>
            ) : null}
          </>
        ) : null}
        <PrimaryButton
          disabled={saving || !workspaceEditable || !title.trim() || !schedule}
          title={editingId ? t("routes.habits.saveHabitChanges.faee7") : t("routes.habits.createHabit.9bac0")}
          onPress={() => void submitHabit()}
        />
        {editingId ? (
          <SecondaryButton
            disabled={saving}
            title={t("routes.habits.cancelEditing.26bbc")}
            onPress={resetEditor}
          />
        ) : null}
      </Card>

      <View style={styles.sectionHeader}>
        <Label>{t("routes.habits.activeHabits.f69e2")}</Label>
        <Text style={styles.count}>{localWorkspace.habits.length}</Text>
      </View>
      {localWorkspace.habits.length === 0 ? (
        <Card>
          <Heading>{t("routes.habits.noHabitsYet.d4081")}</Heading>
          <Body muted>{t("routes.habits.keepTheFirstOneLightAndForgiving.e2fb6")}</Body>
        </Card>
      ) : (
        localWorkspace.habits.map((habit) => (
          <EditableHabitCard
            key={habit.id}
            disabled={saving || !workspaceEditable}
            habit={habit}
            onDelete={() => confirmDelete(habit)}
            onEdit={() => beginEdit(habit)}
            onToggle={() =>
              void saveChange(
                (state) => toggleHabitCompletion(state, habit.id, today),
                !isHabitActive(habit, today)
                  ? m("routes.habits.habitCheckInRemovedForToday.d13ae")
                  : m("routes.habits.habitCheckedForToday.6bc51"),
              )
            }
            today={today}
          />
        ))
      )}

    </Screen>
  );

  async function submitHabit(): Promise<void> {
    if (!schedule) return;
    const editing = editingId;
    const changed = await saveChange(
      (state) =>
        editing
          ? editHabit(state, editing, { title, direction, schedule })
          : addHabit(state, { title, direction, schedule }),
      editing ? m("routes.habits.habitChangesSaved.c45d7") : m("routes.habits.habitCreated.ebcc5"),
    );
    if (changed) resetEditor();
  }

  function beginEdit(habit: Habit): void {
    setEditingId(habit.id);
    setTitle(habit.title);
    setDirection(habit.direction);
    setScheduleKind(habit.schedule.kind);
    setWeekdays(
      habit.schedule.kind === "weekdays"
        ? [...habit.schedule.weekdays]
        : DEFAULT_WEEKDAYS,
    );
    setNotice("");
  }

  function resetEditor(): void {
    setEditingId(undefined);
    setTitle("");
    setDirection(DIRECTIONS[0]);
    setScheduleKind("daily");
    setWeekdays(DEFAULT_WEEKDAYS);
  }

  function toggleWeekday(weekday: Weekday): void {
    setWeekdays((current) =>
      current.includes(weekday)
        ? current.filter((candidate) => candidate !== weekday)
        : WEEKDAYS.filter(
            (candidate) => candidate === weekday || current.includes(candidate),
          ),
    );
  }

  function confirmDelete(habit: Habit): void {
    Alert.alert(
      t("routes.habits.deleteThisHabit.002e3"),
      t("routes.habits.itWillLeaveTheActiveListExisting.28a8d"),
      [
        { text: t("routes.habits.keepHabit.af33b"), style: "cancel" },
        {
          text: t("routes.habits.delete.f6fdb"),
          style: "destructive",
          onPress: () => {
            void saveChange(
              (state) => softDeleteHabit(state, habit.id),
              m("routes.habits.habitRemovedFromTheActiveList.4e368"),
            ).then((changed) => {
              if (changed && editingId === habit.id) resetEditor();
            });
          },
        },
      ],
    );
  }

  async function saveChange(
    recipe: (state: AppState) => AppState,
    successNotice: Message,
  ): Promise<boolean> {
    if (saving) return false;
    setSaving(true);
    setNotice("");
    let changed = false;
    const next = await updateLocalWorkspace((state) => {
      const updated = recipe(state);
      changed = updated !== state;
      return updated;
    });
    setSaving(false);
    if (next && changed) setNotice(successNotice);
    else if (next) setNotice(m("routes.habits.thatHabitChangeIsNoLongerAvailable.04cfc"));
    return Boolean(next && changed);
  }
}

function EditableHabitCard({
  disabled,
  habit,
  onDelete,
  onEdit,
  onToggle,
  today,
}: {
  disabled: boolean;
  habit: Habit;
  onDelete(): void;
  onEdit(): void;
  onToggle(): void;
  today: string;
}) {
  const scheduled = isHabitScheduled(habit, today);
  const completed = !isHabitActive(habit, today);
  return (
    <Card tone={completed ? "success" : "default"}>
      <View style={styles.itemHeading}>
        <View style={styles.itemText}>
          <Heading>{habit.title}</Heading>
          <Body muted>
            {directionLabel(habit.direction, t)} · {habitScheduleLabel(habit.schedule, t)}
            {!scheduled ? t("routes.habits.notScheduledToday.12556") : ""}
          </Body>
        </View>
        <HabitCheckButton
          completed={completed}
          disabled={disabled || !scheduled}
          label={habit.title}
          onPress={onToggle}
          scheduled={scheduled}
        />
      </View>
      <View style={styles.actionRow}>
        <SecondaryButton
          accessibilityLabel={t("routes.habits.editHabitTitle.b7440", { title: habit.title })}
          disabled={disabled}
          title={t("routes.habits.edit.53016")}
          onPress={onEdit}
        />
        <SecondaryButton
          accessibilityLabel={t("routes.habits.deleteHabitTitle.03bf6", { title: habit.title })}
          disabled={disabled}
          title={t("routes.habits.delete.f6fdb")}
          onPress={onDelete}
        />
      </View>
    </Card>
  );
}

function HabitCheckButton({
  completed,
  disabled,
  label,
  onPress,
  scheduled,
}: {
  completed: boolean;
  disabled: boolean;
  label: string;
  onPress(): void;
  scheduled: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={
        scheduled
          ? t("routes.habits.completedUncheckCheckLabelForToday.f01cb", { action: completed ? t("routes.habits.uncheck.35e11") : t("routes.habits.check.4b5e8"), label })
          : t("routes.habits.labelIsNotScheduledToday.fb9b8", { label })
      }
      accessibilityRole="checkbox"
      accessibilityState={{ checked: completed, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.completion,
        completed && styles.completionSelected,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.completionText, completed && styles.completionTextSelected]}>
        {!scheduled ? t("routes.habits.notToday.80bed") : completed ? t("routes.habits.checkedToday.5537e") : t("routes.habits.checkToday.ae613")}
      </Text>
    </Pressable>
  );
}



const styles = StyleSheet.create({
  choiceList: { gap: spacing.sm },
  weekdayRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  weekday: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: touchTarget,
    minWidth: touchTarget,
    paddingHorizontal: spacing.sm,
  },
  weekdaySelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  weekdayText: { color: colors.text, fontSize: typography.small, fontWeight: "800" },
  weekdayTextSelected: { color: "#FFFFFF" },
  validationText: { color: colors.danger, fontSize: typography.small, fontWeight: "700" },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.sm,
  },
  count: { color: colors.textMuted, fontSize: typography.small, fontWeight: "800" },
  itemHeading: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  itemText: { flex: 1, gap: spacing.xs },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  completion: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
  },
  completionSelected: { backgroundColor: colors.success, borderColor: colors.success },
  completionText: { color: colors.text, fontSize: typography.small, fontWeight: "800" },
  completionTextSelected: { color: "#FFFFFF" },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.55 },
});
