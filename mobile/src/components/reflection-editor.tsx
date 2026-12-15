import { useI18n } from "../i18n/use-i18n.ts";
import { translate as t } from "../i18n/i18n.ts";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type { JournalEntry } from "../domain/models.ts";
import {
  hasReflectionContent,
  type ReflectionInput,
} from "../domain/reflections.ts";
import { colors, radii, spacing, touchTarget, typography } from "../theme/tokens.ts";
import { Body, PrimaryButton, SecondaryButton } from "./ui.tsx";

interface ReflectionEditorProps {
  disabled: boolean;
  existing?: JournalEntry;
  onDelete(): Promise<boolean>;
  onSave(input: ReflectionInput): Promise<boolean>;
}

function textFields(): {
  key: keyof Pick<
    ReflectionInput,
    "whatHelped" | "completed" | "difficult" | "nextStep" | "freeText"
  >;
  label: string;
  placeholder: string;
}[] { return [
  { key: "whatHelped", label: t("components.forms.reflection.whatHelpedQuestion"), placeholder: t("components.forms.reflection.whatHelpedPlaceholder") },
  { key: "completed", label: t("components.forms.reflection.whatDidQuestion"), placeholder: t("components.forms.reflection.whatDidPlaceholder") },
  { key: "difficult", label: t("components.forms.reflection.difficultQuestion"), placeholder: t("components.forms.reflection.difficultPlaceholder") },
  { key: "nextStep", label: t("components.forms.reflection.nextStepQuestion"), placeholder: t("components.forms.reflection.nextStepPlaceholder") },
  { key: "freeText", label: t("components.forms.reflection.notes"), placeholder: t("components.forms.reflection.notesPlaceholder") },
]; }

export function ReflectionEditor({
  disabled,
  existing,
  onDelete,
  onSave,
}: ReflectionEditorProps) {
  useI18n();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<ReflectionInput>(() => toInput(existing));

  if (!editing) {
    return (
      <View style={styles.editor}>
        {existing ? <ReflectionPreview reflection={existing} /> : (
          <Body muted>{t("components.forms.reflection.empty")}</Body>
        )}
        <Text style={styles.privacy}>{t("components.forms.reflection.privacy")}</Text>
        <SecondaryButton
          disabled={disabled}
          onPress={() => {
            setDraft(toInput(existing));
            setEditing(true);
          }}
          title={existing ? t("components.forms.reflection.edit") : t("components.forms.reflection.add")}
        />
      </View>
    );
  }

  return (
    <View style={styles.editor}>
      <RatingRow
        disabled={disabled || saving}
        label={t("components.forms.reflection.mood")}
        onChange={(mood) => setDraft((current) => ({ ...current, mood }))}
        value={draft.mood}
      />
      <RatingRow
        disabled={disabled || saving}
        label={t("components.forms.reflection.energy")}
        onChange={(energy) => setDraft((current) => ({ ...current, energy }))}
        value={draft.energy}
      />
      {textFields().map((field) => (
        <View key={field.key} style={styles.field}>
          <Text style={styles.label}>{field.label}</Text>
          <TextInput
            accessibilityLabel={field.label}
            editable={!disabled && !saving}
            maxLength={1_000}
            multiline
            onChangeText={(value) =>
              setDraft((current) => ({ ...current, [field.key]: value }))
            }
            placeholder={field.placeholder}
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            textAlignVertical="top"
            value={draft[field.key] ?? ""}
          />
        </View>
      ))}
      <Text style={styles.privacy}>{t("components.forms.reflection.privacy")}</Text>
      <View style={styles.actions}>
        <PrimaryButton
          disabled={disabled || saving || !hasReflectionContent(draft)}
          onPress={() => void submitSave()}
          title={saving ? t("components.forms.reflection.saving") : t("components.forms.reflection.save")}
        />
        <SecondaryButton
          disabled={saving}
          onPress={() => {
            setDraft(toInput(existing));
            setEditing(false);
          }}
          title={t("components.forms.reflection.cancel")}
        />
        {existing ? (
          <Pressable
            accessibilityRole="button"
            disabled={disabled || saving}
            onPress={() => void submitDelete()}
            style={({ pressed }) => [
              styles.deleteButton,
              pressed && styles.pressed,
              (disabled || saving) && styles.disabled,
            ]}
          >
            <Text style={styles.deleteText}>{t("components.forms.reflection.delete")}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  async function submitSave(): Promise<void> {
    if (disabled || saving || !hasReflectionContent(draft)) return;
    setSaving(true);
    const saved = await onSave(draft);
    setSaving(false);
    if (saved) setEditing(false);
  }

  async function submitDelete(): Promise<void> {
    if (disabled || saving || !existing) return;
    setSaving(true);
    const deleted = await onDelete();
    setSaving(false);
    if (deleted) {
      setDraft({});
      setEditing(false);
    }
  }
}

function RatingRow({
  disabled,
  label,
  onChange,
  value,
}: {
  disabled: boolean;
  label: string;
  onChange(value?: 1 | 2 | 3 | 4 | 5): void;
  value?: 1 | 2 | 3 | 4 | 5;
}) {
  useI18n();
  return (
    <View style={styles.ratingBlock}>
      <Text style={styles.label}>{label}</Text>
      <View accessibilityRole="radiogroup" style={styles.ratingRow}>
        {([1, 2, 3, 4, 5] as const).map((rating) => {
          const selected = value === rating;
          return (
            <Pressable
              accessibilityLabel={t("components.forms.reflection.ratingA11y", { label, rating })}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              key={rating}
              onPress={() => onChange(selected ? undefined : rating)}
              style={({ pressed }) => [
                styles.rating,
                selected && styles.ratingSelected,
                pressed && styles.pressed,
                disabled && styles.disabled,
              ]}
            >
              <Text style={[styles.ratingText, selected && styles.ratingTextSelected]}>
                {rating}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ReflectionPreview({ reflection }: { reflection: JournalEntry }) {
  useI18n();
  const fields = reflectionFields(reflection);
  return (
    <View style={styles.preview}>
      <Text style={styles.saved}>{t("components.forms.reflection.savedToday")}</Text>
      {fields.slice(0, 3).map((field) => (
        <View key={field.label}>
          <Text style={styles.previewLabel}>{field.label}</Text>
          <Text numberOfLines={3} style={styles.previewValue}>{field.value}</Text>
        </View>
      ))}
      {fields.length > 3 ? <Text style={styles.more}>{t("components.forms.reflection.more", { count: fields.length - 3 })}</Text> : null}
    </View>
  );
}

function reflectionFields(reflection: JournalEntry): { label: string; value: string }[] {
  return [
    reflection.whatHelped ? { label: t("components.forms.reflection.whatHelpedLabel"), value: reflection.whatHelped } : undefined,
    reflection.completed ? { label: t("components.forms.reflection.whatDidLabel"), value: reflection.completed } : undefined,
    reflection.difficult ? { label: t("components.forms.reflection.difficultLabel"), value: reflection.difficult } : undefined,
    reflection.nextStep ? { label: t("components.forms.reflection.nextStepLabel"), value: reflection.nextStep } : undefined,
    reflection.freeText ? { label: t("components.forms.reflection.notes"), value: reflection.freeText } : undefined,
    reflection.mood ? { label: t("components.forms.reflection.mood"), value: t("components.forms.reflection.ratingFraction", { rating: reflection.mood }) } : undefined,
    reflection.energy ? { label: t("components.forms.reflection.energy"), value: t("components.forms.reflection.ratingFraction", { rating: reflection.energy }) } : undefined,
  ].filter((field): field is { label: string; value: string } => Boolean(field));
}

function toInput(entry?: JournalEntry): ReflectionInput {
  if (!entry) return {};
  return {
    mood: entry.mood,
    energy: entry.energy,
    whatHelped: entry.whatHelped,
    completed: entry.completed,
    difficult: entry.difficult,
    nextStep: entry.nextStep,
    freeText: entry.freeText,
  };
}

const styles = StyleSheet.create({
  editor: {
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    paddingVertical: 12,
  },
  preview: { gap: spacing.xs },
  saved: { color: colors.success, fontSize: typography.small, fontWeight: "800" },
  previewLabel: { color: colors.primary, fontSize: typography.small, fontWeight: "800" },
  previewValue: { color: "#4A2F21", fontSize: typography.body, lineHeight: 20, marginTop: 1 },
  more: { color: colors.textMuted, fontSize: typography.small },
  privacy: { color: colors.textMuted, fontSize: typography.small, lineHeight: 20 },
  ratingBlock: { gap: spacing.xs },
  ratingRow: { flexDirection: "row", gap: spacing.sm },
  label: { color: colors.text, fontSize: typography.small, fontWeight: "800" },
  rating: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    height: touchTarget,
    justifyContent: "center",
    width: touchTarget,
  },
  ratingSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  ratingText: { color: colors.text, fontSize: typography.body, fontWeight: "800" },
  ratingTextSelected: { color: "#FFFFFF" },
  field: { gap: spacing.xs },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: typography.body,
    lineHeight: 22,
    minHeight: 72,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  actions: { gap: spacing.sm },
  deleteButton: { alignItems: "center", justifyContent: "center", minHeight: touchTarget },
  deleteText: { color: colors.danger, fontSize: typography.small, fontWeight: "800" },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
});
