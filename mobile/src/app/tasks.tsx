import { translate as t } from "../i18n/i18n.ts";
import { m, renderMessage, systemMessage, type Message } from "../i18n/messages.ts";
import { useI18n } from "../i18n/use-i18n.ts";
import { directionLabel } from "../i18n/labels.ts";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

import { useFirstMoveApp } from "../app-state/app-provider.tsx";
import {
  DirectionPicker,
  FormLabel,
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
import { DIRECTIONS, type AppState, type Direction, type Task } from "../domain/models.ts";
import {
  addTask,
  editTask,
  isTaskActive,
  isTaskVisibleToday,
  softDeleteTask,
  toggleTaskCompletion,
} from "../domain/tasks-habits.ts";
import { colors, radii, spacing, touchTarget, typography } from "../theme/tokens.ts";

export default function TasksScreen() {
  useI18n();
  const router = useRouter();
  const { edit: requestedEdit } = useLocalSearchParams<{
    edit?: string | string[];
  }>();
  const {
    auth,
    localWorkspace,
    localWorkspaceMessage,
    localWorkspaceStatus,
    updateLocalWorkspace,
    workspaceEditable,
  } = useFirstMoveApp();
  const today = useCurrentLocalDate();
  const visibleTasks = localWorkspace.tasks.filter((task) =>
    isTaskVisibleToday(task, today),
  );
  const requestedId = Array.isArray(requestedEdit) ? requestedEdit[0] : requestedEdit;
  const requestedTask = visibleTasks.find(
    (candidate) => candidate.id === requestedId,
  );
  const [editingId, setEditingId] = useState<string | undefined>(requestedTask?.id);
  const [title, setTitle] = useState(requestedTask?.title ?? "");
  const [direction, setDirection] = useState<Direction>(
    requestedTask?.direction ?? DIRECTIONS[0],
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | Message>("");
  const editingTask = editingId
    ? visibleTasks.find((candidate) => candidate.id === editingId)
    : undefined;
  const editorTitle = editingId && !editingTask ? "" : title;
  const editorDirection = editingId && !editingTask ? DIRECTIONS[0] : direction;

  if (editingId && !editingTask) {
    setEditingId(undefined);
    setTitle("");
    setDirection(DIRECTIONS[0]);
  }

  if (localWorkspaceStatus === "loading") {
    return (
      <Screen title={t("routes.tasks.tasks.090ec")}>
        <LoadingState label={t("routes.tasks.loadingTasksFromThisDevice.59621")} />
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow={t("routes.tasks.today.24345")}
      title={t("routes.tasks.tasks.090ec")}
      description={t("routes.tasks.keepOneOffActionsSmallAndConcrete.3d300")}
    >
      <SecondaryButton title={t("routes.tasks.backToToday.b4e79")} onPress={() => router.back()} />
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
          <Label>{t("routes.tasks.editingUnavailable.f31f6")}</Label>
          <Body>
            {t("routes.tasks.finishLoadingYourAccountInSettingsBefore.113d6")} </Body>
        </Card>
      ) : null}

      <Card>
        <Label>{editingTask ? t("routes.tasks.editTask.9d0e0") : t("routes.tasks.newTask.cc3db")}</Label>
        <FormLabel>{t("routes.tasks.taskTitle.624d9")}</FormLabel>
        <TitleInput
          accessibilityLabel={t("routes.tasks.taskTitle.624d9")}
          onChangeText={setTitle}
          placeholder={t("routes.tasks.openTheDocument.b970d")}
          value={editorTitle}
        />
        <DirectionPicker onSelect={setDirection} selected={editorDirection} />
        <PrimaryButton
          disabled={saving || !workspaceEditable || !editorTitle.trim()}
          title={editingTask ? t("routes.tasks.saveTaskChanges.4d614") : t("routes.tasks.createTask.00c78")}
          onPress={() => void submitTask()}
        />
        {editingTask ? (
          <SecondaryButton
            disabled={saving}
            title={t("routes.tasks.cancelEditing.26bbc")}
            onPress={resetEditor}
          />
        ) : null}
      </Card>

      <View style={styles.sectionHeader}>
        <Label>{t("routes.tasks.tasks.090ec")}</Label>
        <Text style={styles.count}>{visibleTasks.length}</Text>
      </View>
      {visibleTasks.length === 0 ? (
        <Card>
          <Heading>{t("routes.tasks.noActiveTasks.5f739")}</Heading>
          <Body muted>{t("routes.tasks.addOneSmallActionAbove.cc44f")}</Body>
        </Card>
      ) : (
        visibleTasks.map((task) => (
          <EditableTaskCard
            key={task.id}
            disabled={saving || !workspaceEditable}
            onDelete={() => confirmDelete(task)}
            onEdit={() => beginEdit(task)}
            onToggle={() =>
              void saveChange(
                (state) => toggleTaskCompletion(state, task.id, today),
                task.completedOn.includes(today)
                  ? m("routes.tasks.taskMarkedIncomplete.a497e")
                  : m("routes.tasks.taskCompleted.133e7"),
              )
            }
            task={task}
            today={today}
          />
        ))
      )}

    </Screen>
  );

  async function submitTask(): Promise<void> {
    const editing = editingTask?.id;
    const changed = await saveChange(
      (state) =>
        editing
          ? editTask(state, editing, {
              title: editorTitle,
              direction: editorDirection,
            })
          : addTask(state, { title: editorTitle, direction: editorDirection }),
      editing ? m("routes.tasks.taskChangesSaved.ef1b5") : m("routes.tasks.taskCreated.88722"),
    );
    if (changed) resetEditor();
  }

  function beginEdit(task: Task): void {
    setEditingId(task.id);
    setTitle(task.title);
    setDirection(task.direction);
    setNotice("");
  }

  function resetEditor(): void {
    setEditingId(undefined);
    setTitle("");
    setDirection(DIRECTIONS[0]);
  }

  function confirmDelete(task: Task): void {
    Alert.alert(
      t("routes.tasks.deleteThisTask.1bd57"),
      t("routes.tasks.itWillLeaveTheActiveListExisting.28a8d"),
      [
        { text: t("routes.tasks.keepTask.c6b9e"), style: "cancel" },
        {
          text: t("routes.tasks.delete.f6fdb"),
          style: "destructive",
          onPress: () => {
            void saveChange(
              (state) => softDeleteTask(state, task.id),
              m("routes.tasks.taskRemovedFromTheActiveList.e83b7"),
            ).then((changed) => {
              if (changed && editingId === task.id) resetEditor();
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
    else if (next) setNotice(m("routes.tasks.thatTaskChangeIsNoLongerAvailable.274ec"));
    return Boolean(next && changed);
  }
}

function EditableTaskCard({
  disabled,
  onDelete,
  onEdit,
  onToggle,
  task,
  today,
}: {
  disabled: boolean;
  onDelete(): void;
  onEdit(): void;
  onToggle(): void;
  task: Task;
  today: string;
}) {
  const completed = !isTaskActive(task);
  const completedToday = task.completedOn.includes(today);
  return (
    <Card tone={completed ? "success" : "default"}>
      <View style={styles.itemHeading}>
        <View style={styles.itemText}>
          <Heading>{task.title}</Heading>
          <Body muted>{directionLabel(task.direction, t)}</Body>
        </View>
        <CompletionButton
          completed={completed}
          disabled={disabled || (completed && !completedToday)}
          label={task.title}
          onPress={onToggle}
          sameDay={completedToday}
        />
      </View>
      <View style={styles.actionRow}>
        <SecondaryButton
          accessibilityLabel={t("routes.tasks.editTaskTitle.47519", { title: task.title })}
          disabled={disabled}
          title={t("routes.tasks.edit.53016")}
          onPress={onEdit}
        />
        <SecondaryButton
          accessibilityLabel={t("routes.tasks.deleteTaskTitle.dedf3", { title: task.title })}
          disabled={disabled}
          title={t("routes.tasks.delete.f6fdb")}
          onPress={onDelete}
        />
      </View>
    </Card>
  );
}

function CompletionButton({
  completed,
  disabled,
  label,
  onPress,
  sameDay,
}: {
  completed: boolean;
  disabled: boolean;
  label: string;
  onPress(): void;
  sameDay: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={t("routes.tasks.completedSamedayMarkIncompleteCompletedCompleteLabel.40fa3", { action: completed ? sameDay ? t("routes.tasks.markIncomplete.3ae75") : t("routes.tasks.completed.1798b") : t("routes.tasks.complete.1f5a1"), label })}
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
        {completed ? sameDay ? t("routes.tasks.completedToday.f86a2") : t("routes.tasks.completed.1798b") : t("routes.tasks.completeTask.810ee")}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.sm,
  },
  count: {
    color: colors.textMuted,
    fontSize: typography.small,
    fontWeight: "800",
  },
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
