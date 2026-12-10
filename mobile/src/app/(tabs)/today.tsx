import { m, renderMessage, systemMessage, type Message } from "../../i18n/messages.ts";
import { directionLabel } from "../../i18n/labels.ts";
import { formatDate, formatDurationWords, formatNumber } from "../../i18n/formatters.ts";
import { translate as tr, currentLocale } from "../../i18n/i18n.ts";
import { useI18n } from "../../i18n/use-i18n.ts";
import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import type { AuthState } from "../../auth/auth-state.ts";
import { useFirstMoveApp, type AppSyncState } from "../../app-state/app-provider.tsx";
import { ReflectionEditor } from "../../components/reflection-editor.tsx";
import { DayPlanFlow } from "../../components/day-plan-flow.tsx";
import { PixelStepScene } from "../../components/pixel-scenes.tsx";
import { useCurrentLocalDate } from "../../components/use-current-local-date.ts";
import {
  Body,
  Card,
  LoadingState,
  PrimaryButton,
  Screen,
} from "../../components/ui.tsx";
import { captureLocalDay } from "../../domain/dates.ts";
import { type AppState, type Habit, type Task } from "../../domain/models.ts";
import {
  deleteReflection,
  saveReflection,
  type ReflectionInput,
} from "../../domain/reflections.ts";
import {
  isHabitActive,
  isTaskActive,
  toggleHabitCompletion,
  toggleTaskCompletion,
} from "../../domain/tasks-habits.ts";
import {
  getTodayView,
  type TodayFocusItem,
  type TodayTimelineItem,
} from "../../domain/today.ts";
import { colors, radii, spacing, touchTarget, typography } from "../../theme/tokens.ts";

export default function TodayScreen() {
  useI18n();
  const router = useRouter();
  const {
    auth,
    localWorkspace,
    localWorkspaceMessage,
    localWorkspaceStatus,
    sync,
    updateLocalWorkspace,
    workspaceEditable,
  } = useFirstMoveApp();
  const today = useCurrentLocalDate();
  const view = useMemo(() => getTodayView(localWorkspace, today), [localWorkspace, today]);
  const [savingId, setSavingId] = useState<string>();
  const [notice, setNotice] = useState<Message>("");

  if (localWorkspaceStatus === "loading") {
    return (
      <Screen title={tr("routes.today.today.24345")}>
        <LoadingState label={tr("routes.today.loadingToday.a7146")} />
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow={formatCurrentDate(today)}
      title={tr("routes.today.today.24345")}
      description={tr("routes.today.whatMattersTodayAndYourNextSmall.65202")}
    >
      <TodaySummary totalFocusedMs={view.totalFocusedMs} />

      <View style={styles.statusRow}>
        <SyncStatus auth={auth} sync={sync} />
      </View>

      <PrimaryButton
        title={tr("routes.today.iMStuck.3f82f")}
        onPress={() => router.push("/(tabs)/first-moves")}
      />

      {localWorkspaceMessage ? (
        <Card tone="danger">
          <Body>{systemMessage(localWorkspaceMessage, tr)}</Body>
        </Card>
      ) : null}
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {renderMessage(notice, tr)}
        </Text>
      ) : null}
      {!workspaceEditable && auth.status === "authenticated" ? (
        <Card tone="warning">
          <Body>{tr("routes.today.todayIsReadOnlyUntilThisAccount.d626f")}</Body>
        </Card>
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          count={view.tasks.length}
          onPress={() => router.push("/tasks")}
          title={tr("routes.today.tasks.090ec")}
        />
        <View style={styles.sectionList}>
          {view.tasks.length === 0 ? (
            <EmptyRow message={tr("routes.today.noActiveTasksAddOneSmallNext.fde98")} />
          ) : (
            view.tasks.map((task, index) => (
              <TaskRow
                completed={!isTaskActive(task)}
                disabled={Boolean(savingId) || !workspaceEditable}
                first={index === 0}
                key={task.id}
                onOpen={() =>
                  router.push({ pathname: "/tasks", params: { edit: task.id } })
                }
                onToggle={() =>
                  void saveToggle(
                    task.id,
                    (state) => toggleTaskCompletion(state, task.id, today),
                    isTaskActive(task)
                      ? m("routes.today.taskCompleted.133e7")
                      : m("routes.today.taskMarkedIncomplete.a497e"),
                  )
                }
                task={task}
              />
            ))
          )}
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader
          count={view.habits.length}
          onPress={() => router.push("/habits")}
          title={tr("routes.today.habits.45ab3")}
        />
        <View style={styles.sectionList}>
          {view.habits.length === 0 ? (
            <EmptyRow message={tr("routes.today.noHabitsAreScheduledForToday.a9880")} />
          ) : (
            view.habits.map((habit, index) => (
              <HabitRow
                checked={!isHabitActive(habit, today)}
                disabled={Boolean(savingId) || !workspaceEditable}
                first={index === 0}
                habit={habit}
                key={habit.id}
                onToggle={() =>
                  void saveToggle(
                    habit.id,
                    (state) => toggleHabitCompletion(state, habit.id, today),
                    isHabitActive(habit, today)
                      ? m("routes.today.habitCheckedForToday.6bc51")
                      : m("routes.today.habitCheckInRemovedForToday.d13ae"),
                  )
                }
              />
            ))
          )}
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader
          detail={formatFocusedDuration(view.totalFocusedMs)}
          onPress={() => router.push("/(tabs)/focus")}
          title={tr("routes.today.focusToday.02ed7")}
          focus
        />
        <View style={styles.sectionList}>
          {view.focusItems.length === 0 ? (
            <EmptyRow message={tr("routes.today.noCompletedOrIntentionallyStoppedFocusSessions.40d94")} />
          ) : (
            view.focusItems.map((item, index) => (
              <FocusRow first={index === 0} item={item} key={item.id} />
            ))
          )}
        </View>
      </View>

      <DayPlanFlow dateKey={today} />

      <View style={styles.section}>
        <StaticSectionHeader detail={formatNumber(view.timeline.length, currentLocale())} title={tr("routes.today.activityTimeline.3e53c")} />
        <View style={[styles.sectionList, styles.timelineList]}>
          {view.timeline.length === 0 ? (
            <EmptyRow message={tr("routes.today.yourCompletedTasksHabitCheckInsAnd.b5e33")} />
          ) : (
            view.timeline.map((item, index) => (
              <TimelineRow first={index === 0} item={item} key={item.id} />
            ))
          )}
        </View>
      </View>

      <View style={styles.section}>
        <StaticSectionHeader title={tr("routes.today.reflection.fda05")} />
        <ReflectionEditor
          disabled={Boolean(savingId) || !workspaceEditable}
          existing={view.reflection}
          key={today}
          onDelete={removeTodayReflection}
          onSave={saveTodayReflection}
        />
      </View>
    </Screen>
  );

  async function saveToggle(
    id: string,
    recipe: (state: AppState) => AppState,
    successNotice: Message,
  ): Promise<void> {
    if (savingId) return;
    setSavingId(id);
    setNotice("");
    let changed = false;
    const next = await updateLocalWorkspace((state) => {
      const updated = recipe(state);
      changed = updated !== state;
      return updated;
    });
    setSavingId(undefined);
    if (next && changed) setNotice(successNotice);
    else if (next) setNotice(m("routes.today.thatItemIsNoLongerAvailableNothing.f184f"));
  }

  async function saveTodayReflection(input: ReflectionInput): Promise<boolean> {
    if (savingId) return false;
    setSavingId("reflection");
    setNotice("");
    const captured = captureLocalDay();
    const next = await updateLocalWorkspace((state) =>
      saveReflection(state, today, input, {
        rewardAuthority:
          auth.status === "authenticated" ? "server-authoritative" : "guest-local",
        timezone: captured.timezone,
      }),
    );
    setSavingId(undefined);
    if (!next) return false;
    setNotice(
      auth.status === "authenticated"
        ? m("routes.today.reflectionSavedToYourPrivateWorkspace.82594")
        : m("routes.today.reflectionSavedOnThisDevice.09e05"),
    );
    return true;
  }

  async function removeTodayReflection(): Promise<boolean> {
    if (savingId) return false;
    setSavingId("reflection");
    setNotice("");
    let changed = false;
    const next = await updateLocalWorkspace((state) => {
      const updated = deleteReflection(state, today);
      changed = updated !== state;
      return updated;
    });
    setSavingId(undefined);
    if (!next || !changed) return false;
    setNotice(m("routes.today.reflectionDeletedAnyFirstSavePointsRemain.769a9"));
    return true;
  }
}

function TodaySummary({
  totalFocusedMs,
}: {
  totalFocusedMs: number;
}) {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return (
    <View accessibilityLabel={tr("routes.today.todayFormatfocuseddurationTotalfocusedmsFocusedTodaySmallSteps.8ce33", { duration: formatFocusedDuration(totalFocusedMs) })} style={styles.todayHero}>
      <PixelStepScene reduceMotion={reduceMotion} variant="daily" />
      <View style={styles.todayHeroCopy}>
        <Text style={styles.todayHeroValue}>{tr("routes.today.focusedSummary", { duration: formatFocusedDuration(totalFocusedMs) })}</Text>
        <Text style={styles.todayHeroMessage}>{tr("routes.today.smallStepsAddUp.612b0")}</Text>
      </View>
    </View>
  );
}

function StaticSectionHeader({ detail, title }: { detail?: string; title: string }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionTitleRow}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
        {detail ? <Text style={styles.count}>{detail}</Text> : null}
      </View>
    </View>
  );
}

function SectionHeader({
  count,
  detail,
  focus = false,
  onPress,
  title,
}: {
  count?: number;
  detail?: string;
  focus?: boolean;
  onPress(): void;
  title: string;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionTitleRow}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {title}
        </Text>
        {count !== undefined ? <Text style={styles.count}>{formatNumber(count, currentLocale())}</Text> : null}
        {detail ? <Text style={styles.total}>{detail}</Text> : null}
      </View>
      <Pressable
        accessibilityLabel={tr("routes.today.openTitle.1c0ad", { title })}
        accessibilityRole="button"
        hitSlop={8}
        onPress={onPress}
        style={({ pressed }) => [styles.manageButton, pressed && styles.pressed]}
      >
        <Text style={styles.manageText}>{focus ? tr("routes.today.openFocus.d49e2") : tr("routes.today.manage.bf58d")}</Text>
      </Pressable>
    </View>
  );
}

function TaskRow({
  completed,
  disabled,
  first,
  onOpen,
  onToggle,
  task,
}: {
  completed: boolean;
  disabled: boolean;
  first: boolean;
  onOpen(): void;
  onToggle(): void;
  task: Task;
}) {
  return (
    <View style={[styles.itemRow, !first && styles.itemBorder]}>
      <CheckButton
        checked={completed}
        dateScoped={false}
        disabled={disabled}
        label={task.title}
        onPress={onToggle}
        verb={completed ? tr("routes.today.markIncomplete.3ae75") : tr("routes.today.complete.1f5a1")}
      />
      <Pressable
        accessibilityHint={tr("routes.today.opensThisTaskInTheEditor.53d67")}
        accessibilityLabel={tr("routes.today.editTaskTitle.47519", { title: task.title })}
        accessibilityRole="button"
        onPress={onOpen}
        style={({ pressed }) => [styles.itemCopy, pressed && styles.pressed]}
      >
        <Text style={[styles.itemTitle, completed && styles.completedText]}>
          {task.title}
        </Text>
        <Text style={styles.itemMeta}>{directionLabel(task.direction, tr)}</Text>
      </Pressable>
      <Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.chevron}>
        ›
      </Text>
    </View>
  );
}

function HabitRow({
  checked,
  disabled,
  first,
  habit,
  onToggle,
}: {
  checked: boolean;
  disabled: boolean;
  first: boolean;
  habit: Habit;
  onToggle(): void;
}) {
  return (
    <View style={[styles.itemRow, !first && styles.itemBorder]}>
      <CheckButton
        checked={checked}
        disabled={disabled}
        label={habit.title}
        onPress={onToggle}
        verb={checked ? tr("routes.today.uncheck.35e11") : tr("routes.today.check.4b5e8")}
      />
      <View style={styles.itemCopy}>
        <Text style={[styles.itemTitle, checked && styles.completedText]}>
          {habit.title}
        </Text>
        <Text style={styles.itemMeta}>{directionLabel(habit.direction, tr)}</Text>
      </View>
    </View>
  );
}

function CheckButton({
  checked,
  dateScoped = true,
  disabled,
  label,
  onPress,
  verb,
}: {
  checked: boolean;
  dateScoped?: boolean;
  disabled: boolean;
  label: string;
  onPress(): void;
  verb: string;
}) {
  return (
    <Pressable
      accessibilityLabel={tr("routes.today.verbLabelDatescopedForToday.9c505", { action: verb, label, dateScope: dateScoped ? tr("routes.today.forToday.d411d") : "" })}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.checkboxTouch,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
        <Text style={styles.checkmark}>{checked ? "✓" : ""}</Text>
      </View>
    </Pressable>
  );
}

function FocusRow({ first, item }: { first: boolean; item: TodayFocusItem }) {
  return (
    <View style={[styles.focusRow, !first && styles.itemBorder]}>
      <View style={styles.focusHeading}>
        <Text style={[styles.itemTitle, styles.focusTitle]}>{item.title}</Text>
        <Text style={styles.duration}>{formatFocusedDuration(item.durationMs)}</Text>
      </View>
      <Text style={styles.itemMeta}>
        {directionLabel(item.direction, tr)} · {item.status === "completed" ? tr("routes.today.completed.1798b") : tr("routes.today.stoppedIntentionally.c9c0f")}
      </Text>
      {item.linkedKind && item.linkedLabel ? (
        <Text style={styles.linkedLabel}>
          {todayKindLabel(item.linkedKind)} · {item.linkedLabel}
        </Text>
      ) : null}
    </View>
  );
}

function TimelineRow({ first, item }: { first: boolean; item: TodayTimelineItem }) {
  return (
    <View style={[styles.timelineRow, !first && styles.itemBorder]}>
      <View style={styles.timelineTimeColumn}>
        <Text style={styles.timelineTime}>
          {formatTimelineTime(item.occurredAt, item.timezone)}
        </Text>
        <Text style={styles.timelineKind}>{todayKindLabel(item.kind)}</Text>
      </View>
      <View style={styles.timelineCopy}>
        <Text style={styles.itemTitle}>{item.label}</Text>
        <Text style={styles.itemMeta}>
          {directionLabel(item.direction, tr)}
          {item.durationMs !== undefined
            ? tr("routes.today.formatfocuseddurationItemDurationmsItemSessionstatusStoppedStopped.904c7", { duration: formatFocusedDuration(item.durationMs), statusLabel: item.sessionStatus === "stopped" ? tr("routes.today.stoppedIntentionally.c9c0f") : tr("routes.today.completed.1798b") })
            : ""}
        </Text>
      </View>
      {item.points !== undefined ? (
        <Text style={styles.pointChange}>{formatPointChange(item.points)}</Text>
      ) : null}
    </View>
  );
}

function EmptyRow({ message }: { message: string }) {
  return <Text style={styles.emptyText}>{message}</Text>;
}

function SyncStatus({ auth, sync }: { auth: AuthState; sync: AppSyncState }) {
  const display = syncDisplay(auth, sync);
  return (
    <View
      accessibilityLabel={tr("routes.today.syncStatusDisplayLabel.40352", { statusLabel: display.label })}
      style={styles.syncStatus}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={[styles.syncDot, display.tone === "good" ? styles.syncGood : styles.syncCaution]}
      />
      <Text style={[styles.syncText, display.tone === "good" ? styles.syncGoodText : styles.syncCautionText]}>
        {display.label}
      </Text>
    </View>
  );
}

function syncDisplay(
  auth: AuthState,
  sync: AppSyncState,
): { label: string; tone: "good" | "caution" } {
  if (auth.status !== "authenticated" || sync.status === "local") {
    return { label: tr("routes.today.local.dc99d"), tone: "good" };
  }
  if (sync.status === "synced") return { label: tr("routes.today.synced.b2ef6"), tone: "good" };
  if (sync.status === "offline") return { label: tr("routes.today.offline.e01fa"), tone: "caution" };
  if (sync.status === "pending" || sync.status === "syncing") {
    return {
      label: sync.pendingCount > 0 ? tr("routes.today.pendingSyncPendingcount.febf3", { count: sync.pendingCount }) : tr("routes.today.pending.96f60"),
      tone: "caution",
    };
  }
  if (sync.status === "error") return { label: tr("routes.today.syncIssue.a1281"), tone: "caution" };
  if (sync.status === "write-disabled") return { label: tr("routes.today.local.dc99d"), tone: "caution" };
  return { label: tr("routes.today.loading.8f26c"), tone: "caution" };
}

function formatCurrentDate(dateKey: string): string {
  return new Intl.DateTimeFormat(currentLocale(), {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(`${dateKey}T12:00:00`));
}

function formatPoints(points: number): string {
  return formatNumber(points, currentLocale(), { maximumFractionDigits: 1 });
}

function formatPointChange(points: number): string {
  return tr("routes.today.pointsFormatpointsPointsPts.b61d9", { signedCount: `${points > 0 ? "+" : ""}${formatPoints(points)}` });
}

function formatFocusedDuration(milliseconds: number): string {
  return formatDurationWords(milliseconds, tr);
}

function formatTimelineTime(timestamp?: string, timezone?: string): string {
  if (!timestamp || Number.isNaN(Date.parse(timestamp))) return tr("routes.today.today.24345");
  const options: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
  try {
    return formatDate(new Date(timestamp), currentLocale(), { ...options, ...(timezone ? { timeZone: timezone } : {}) });
  } catch {
    return formatDate(new Date(timestamp), currentLocale(), options);
  }
}

function todayKindLabel(kind: "Task" | "Habit" | "Focus" | "First Move"): string {
  const keys = { Task: "routes.today.kind.task", Habit: "routes.today.kind.habit", Focus: "routes.today.kind.focus", "First Move": "routes.today.kind.firstMove" } as const;
  return tr(keys[kind]);
}

const styles = StyleSheet.create({
  section: { gap: spacing.xs },
  sectionList: {},
  timelineList: {},
  statusRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  syncStatus: { alignItems: "center", flexDirection: "row", gap: 6, minHeight: 24 },
  syncDot: { borderRadius: radii.pill, height: 7, width: 7 },
  syncGood: { backgroundColor: colors.success },
  syncCaution: { backgroundColor: colors.warning },
  syncText: { fontSize: typography.small, fontWeight: "700" },
  syncGoodText: { color: colors.success },
  syncCautionText: { color: colors.warning },
  notice: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    color: colors.text,
    fontSize: typography.small,
    padding: spacing.sm,
  },
  todayHero: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radii.lg,
    gap: spacing.xs,
    overflow: "hidden",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  todayHeroCopy: { alignItems: "center", gap: 2, paddingBottom: spacing.lg },
  todayHeroValue: { color: colors.text, fontSize: 24, fontWeight: "900", lineHeight: 31, textAlign: "center" },
  todayHeroMessage: { color: colors.primary, fontSize: typography.body, fontWeight: "700", lineHeight: 22, textAlign: "center" },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    justifyContent: "space-between",
  },
  sectionTitleRow: { alignItems: "center", flexDirection: "row", flexShrink: 1, gap: spacing.sm },
  sectionTitle: {
    color: "#4A2F21",
    fontSize: 20,
    fontWeight: "800",
  },
  count: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    color: colors.textMuted,
    fontSize: typography.small,
    fontWeight: "800",
    minWidth: 28,
    overflow: "hidden",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    textAlign: "center",
  },
  total: { color: colors.primary, fontSize: typography.body, fontWeight: "800" },
  manageButton: { justifyContent: "center", minHeight: touchTarget, paddingLeft: spacing.md },
  manageText: { color: colors.primary, fontSize: typography.small, fontWeight: "800" },
  itemRow: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: touchTarget,
    paddingVertical: spacing.xs,
  },
  itemBorder: { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
  checkboxTouch: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: touchTarget,
    minWidth: touchTarget,
  },
  checkbox: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 2,
    height: 26,
    justifyContent: "center",
    width: 26,
  },
  checkboxChecked: { backgroundColor: colors.success, borderColor: colors.success },
  checkmark: { color: "#FFFFFF", fontSize: typography.body, fontWeight: "900" },
  itemCopy: { flex: 1, justifyContent: "center", minHeight: touchTarget, paddingVertical: 2 },
  itemTitle: { color: "#4A2F21", fontSize: typography.body, fontWeight: "800", lineHeight: 21 },
  completedText: { color: colors.textMuted, textDecorationLine: "line-through" },
  itemMeta: { color: colors.textMuted, fontSize: typography.small, lineHeight: 18, marginTop: 1 },
  chevron: { color: colors.textMuted, fontSize: 28, paddingLeft: spacing.sm },
  focusRow: { paddingVertical: 6 },
  focusHeading: { alignItems: "flex-start", flexDirection: "row", gap: spacing.sm, justifyContent: "space-between" },
  focusTitle: { flex: 1 },
  duration: { color: "#4A2F21", fontSize: typography.body, fontWeight: "800" },
  linkedLabel: { color: colors.primary, fontSize: typography.small, lineHeight: 18, marginTop: 2 },
  timelineRow: { alignItems: "flex-start", flexDirection: "row", gap: spacing.sm, paddingVertical: 6 },
  timelineTimeColumn: { flexShrink: 0, minWidth: 64 },
  timelineTime: { color: "#4A2F21", fontSize: typography.small, fontWeight: "800" },
  timelineKind: { color: colors.textMuted, fontSize: typography.label, marginTop: 1 },
  timelineCopy: { flex: 1 },
  pointChange: { color: colors.success, fontSize: typography.small, fontWeight: "800" },
  emptyText: { color: colors.textMuted, fontSize: typography.body, lineHeight: 22, paddingVertical: spacing.sm },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
});
