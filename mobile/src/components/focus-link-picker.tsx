import { directionLabel } from "../i18n/labels.ts";
import { useI18n } from "../i18n/use-i18n.ts";
import { translate as t } from "../i18n/i18n.ts";
import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  filterFocusLinkOptions,
  findFocusLinkOption,
  type FocusLinkOption,
} from "../domain/focus.ts";
import {
  colors,
  radii,
  spacing,
  touchTarget,
  typography,
} from "../theme/tokens.ts";

export function FocusLinkPicker({
  label,
  onSelect,
  options,
  selectedKey,
}: {
  label: string;
  onSelect(value: string): void;
  options: readonly FocusLinkOption[];
  selectedKey: string;
}) {
  const { locale } = useI18n();
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState("");
  const selected = findFocusLinkOption(options, selectedKey);
  const filtered = useMemo(
    () => {
      const original = new Set(filterFocusLinkOptions(options, query));
      const needle = query.trim().toLocaleLowerCase(locale);
      return options.filter((option) => original.has(option) ||
        `${directionLabel(option.direction, t)} ${t(option.kind === "task" ? "components.forms.focusLink.task" : "components.forms.focusLink.habit")}`.toLocaleLowerCase(locale).includes(needle));
    },
    [locale, options, query],
  );
  const tasks = filtered.filter((option) => option.kind === "task");
  const habits = filtered.filter((option) => option.kind === "habit");
  const selectedLabel = selected
    ? t("components.forms.focusLink.selectedItem", { kind: t(selected.kind === "task" ? "components.forms.focusLink.task" : "components.forms.focusLink.habit"), title: selected.title })
    : selectedKey
      ? t("components.forms.focusLink.unavailable")
      : t("components.forms.focusLink.none");

  function open(): void {
    setQuery("");
    setVisible(true);
  }

  function choose(key: string): void {
    onSelect(key);
    setVisible(false);
  }

  return (
    <>
      <Text style={styles.inputLabel}>{label}</Text>
      <Pressable
        accessibilityHint={t("components.forms.focusLink.openHint")}
        accessibilityLabel={t("components.forms.focusLink.selectedA11y", { label, selectedLabel })}
        accessibilityRole="button"
        onPress={open}
        style={({ pressed }) => [styles.field, pressed && styles.pressed]}
      >
        <Text numberOfLines={2} style={styles.fieldText}>
          {selectedLabel}
        </Text>
        <Text accessibilityElementsHidden style={styles.chevron}>
          ›
        </Text>
      </Pressable>

      <Modal
        animationType="slide"
        onRequestClose={() => setVisible(false)}
        presentationStyle="pageSheet"
        visible={visible}
      >
        <SafeAreaView style={styles.safeArea}>
          <View accessibilityViewIsModal style={styles.modalHeader}>
            <View style={styles.headerText}>
              <Text accessibilityRole="header" style={styles.title}>
                {t("components.forms.focusLink.title")}</Text>
              <Text style={styles.description}>
                {t("components.forms.focusLink.description")}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setVisible(false)}
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}
            >
              <Text style={styles.closeText}>{t("components.forms.focusLink.close")}</Text>
            </Pressable>
          </View>
          <TextInput
            accessibilityLabel={t("components.forms.focusLink.searchA11y")}
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setQuery}
            placeholder={t("components.forms.focusLink.searchPlaceholder")}
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            style={styles.search}
            value={query}
          />
          <ScrollView
            accessibilityRole="radiogroup"
            contentContainerStyle={styles.options}
            keyboardShouldPersistTaps="handled"
          >
            <PickerOption
              detail={t("components.forms.focusLink.withoutLink")}
              label={t("components.forms.focusLink.none")}
              onPress={() => choose("")}
              selected={!selectedKey}
            />
            <OptionGroup
              emptyLabel={query ? t("components.forms.focusLink.noMatchingTasks") : t("components.forms.focusLink.noActiveTasks")}
              label={t("components.forms.focusLink.tasks")}
              onSelect={choose}
              options={tasks}
              selectedKey={selectedKey}
            />
            <OptionGroup
              emptyLabel={query ? t("components.forms.focusLink.noMatchingHabits") : t("components.forms.focusLink.noActiveHabits")}
              label={t("components.forms.focusLink.habits")}
              onSelect={choose}
              options={habits}
              selectedKey={selectedKey}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

function OptionGroup({
  emptyLabel,
  label,
  onSelect,
  options,
  selectedKey,
}: {
  emptyLabel: string;
  label: string;
  onSelect(key: string): void;
  options: readonly FocusLinkOption[];
  selectedKey: string;
}) {
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={styles.groupLabel}>
        {label}
      </Text>
      {options.length ? (
        options.map((option) => (
          <PickerOption
            detail={directionLabel(option.direction, t)}
            key={option.key}
            label={option.title}
            onPress={() => onSelect(option.key)}
            selected={selectedKey === option.key}
          />
        ))
      ) : (
        <Text style={styles.empty}>{emptyLabel}</Text>
      )}
    </View>
  );
}

function PickerOption({
  detail,
  label,
  onPress,
  selected,
}: {
  detail: string;
  label: string;
  onPress(): void;
  selected: boolean;
}) {
  useI18n();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        selected && styles.optionSelected,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.optionText}>
        <Text style={styles.optionTitle}>{label}</Text>
        <Text style={styles.optionDetail}>{detail}</Text>
      </View>
      <Text style={[styles.selection, selected && styles.selectionSelected]}>
        {selected ? t("components.forms.focusLink.selected") : t("components.forms.focusLink.choose")}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  inputLabel: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: "800",
    marginTop: spacing.xs,
  },
  field: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  fieldText: {
    color: colors.text,
    flex: 1,
    fontSize: typography.body,
    fontWeight: "700",
  },
  chevron: { color: colors.primary, fontSize: 28, fontWeight: "700" },
  pressed: { opacity: 0.8 },
  safeArea: { backgroundColor: colors.background, flex: 1 },
  modalHeader: {
    alignItems: "flex-start",
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.md,
  },
  headerText: { flex: 1, gap: spacing.xs },
  title: { color: colors.text, fontSize: typography.heading, fontWeight: "800" },
  description: { color: colors.textMuted, fontSize: typography.small, lineHeight: 20 },
  close: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: touchTarget,
    paddingHorizontal: spacing.sm,
  },
  closeText: { color: colors.primary, fontSize: typography.body, fontWeight: "800" },
  search: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: typography.body,
    margin: spacing.md,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
  },
  options: { gap: spacing.sm, padding: spacing.md, paddingTop: 0 },
  group: { gap: spacing.sm, marginTop: spacing.sm },
  groupLabel: {
    color: colors.textMuted,
    fontSize: typography.label,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: spacing.sm,
    textTransform: "uppercase",
  },
  empty: { color: colors.textMuted, fontSize: typography.small, paddingVertical: spacing.sm },
  option: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    minHeight: touchTarget,
    padding: spacing.md,
  },
  optionSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  optionText: { flex: 1, gap: spacing.xs },
  optionTitle: { color: colors.text, fontSize: typography.body, fontWeight: "800" },
  optionDetail: { color: colors.textMuted, fontSize: typography.label },
  selection: { color: colors.textMuted, fontSize: typography.label, fontWeight: "800" },
  selectionSelected: { color: colors.primary },
});
