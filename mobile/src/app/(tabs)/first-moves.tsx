import { translate as t } from "../../i18n/i18n.ts";
import { m, renderMessage, systemMessage, type Message } from "../../i18n/messages.ts";
import { firstMoveDraftText } from "../../i18n/flow-presenters.ts";
import { useI18n } from "../../i18n/use-i18n.ts";
import { directionLabel, stuckStateLabel } from "../../i18n/labels.ts";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useFirstMoveApp } from "../../app-state/app-provider.tsx";
import {
  cancelPendingIntent,
  createPendingIntent,
  getPendingIntent,
} from "../../domain/app-state.ts";
import {
  DIRECTIONS,
  INTENDED_DURATIONS,
  STUCK_STATES,
  type Direction,
  type IntendedDuration,
  type StuckState,
} from "../../domain/models.ts";
import { getOpenSession } from "../../domain/sessions.ts";
import {
  nextShorterDuration,
  selectFirstMoveTemplate,
} from "../../domain/templates.ts";
import { recentFirstMoveRepository } from "../../local/recent-first-moves.ts";
import {
  Body,
  Card,
  Heading,
  Label,
  LoadingState,
  PrimaryButton,
  Screen,
} from "../../components/ui.tsx";
import {
  PixelDirectionIcon,
  PixelKittenScene,
} from "../../components/pixel-scenes.tsx";
import {
  colors,
  radii,
  spacing,
  touchTarget,
  typography,
} from "../../theme/tokens.ts";

type FlowStep = "landing" | "stuck-state" | "direction" | "move";

export default function FirstMovesScreen() {
  useI18n();
  const router = useRouter();
  const { fontScale, height: viewportHeight } = useWindowDimensions();
  const { visualPreview } = useLocalSearchParams<{ visualPreview?: string }>();
  const {
    auth,
    localWorkspace,
    localWorkspaceMessage,
    localWorkspaceStatus,
    updateLocalWorkspace,
    workspaceEditable,
  } = useFirstMoveApp();
  const [step, setStep] = useState<FlowStep>(
    __DEV__ && visualPreview === "step-1"
      ? "stuck-state"
      : __DEV__ && visualPreview === "step-2"
        ? "direction"
        : __DEV__ && visualPreview === "step-3"
          ? "move"
          : "landing",
  );
  const [stuckState, setStuckState] = useState<StuckState>(STUCK_STATES[0]);
  const [direction, setDirection] = useState<Direction>(DIRECTIONS[0]);
  const [templateId, setTemplateId] = useState<string | undefined>();
  const [moveText, setMoveText] = useState(
    __DEV__ && visualPreview === "step-3"
      ? "Write the task title and one action that takes under two minutes."
      : "",
  );
  const [duration, setDuration] = useState<IntendedDuration>(2);
  const [notice, setNotice] = useState<string | Message>("");
  const [saving, setSaving] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const pendingIntent = getPendingIntent(localWorkspace);
  const openSession = getOpenSession(localWorkspace);
  // Translate only a fresh, unedited suggestion. Saved intents and manual text stay literal.
  const draftText = firstMoveDraftText(templateId, moveText, t);

  useEffect(() => {
    if (!__DEV__ || !visualPreview) return undefined;
    const frame = requestAnimationFrame(() => {
      if (visualPreview === "step-3") {
        setStuckState("overwhelmed by a large task");
        setDirection("Work & Study");
        setTemplateId("visual-preview-template");
        setMoveText(
          "Write the task title and one action that takes under two minutes.",
        );
        setDuration(2);
      }
      setStep(
        visualPreview === "step-1"
          ? "stuck-state"
          : visualPreview === "step-2"
            ? "direction"
            : visualPreview === "step-3"
              ? "move"
              : "landing",
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [visualPreview]);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  async function chooseTemplate(
    stateChoice: StuckState,
    directionChoice: Direction,
    durationChoice?: IntendedDuration,
  ) {
    const select = (recentTemplateIds: readonly string[]) =>
      selectFirstMoveTemplate({
        stuckState: stateChoice,
        direction: directionChoice,
        durationMinutes: durationChoice,
        recentTemplateIds,
      });
    const recentOwner =
      auth.status === "guest"
        ? ({ kind: "guest" } as const)
        : auth.status === "authenticated"
          ? ({ kind: "account", userId: auth.user.id } as const)
          : undefined;
    const selected = recentOwner
      ? await recentFirstMoveRepository.chooseAndRemember(recentOwner, select)
      : select([]);
    setTemplateId(selected.id);
    setMoveText(selected.text);
    setDuration(durationChoice ?? selected.suggestedDurationMinutes);
    setNotice("");
  }

  function chooseStuckState(value: StuckState) {
    setStuckState(value);
    setStep("direction");
  }

  async function chooseDirection(value: Direction) {
    setDirection(value);
    await chooseTemplate(stuckState, value);
    setStep("move");
  }

  async function savePendingIntent() {
    if (!draftText.trim() || saving || !workspaceEditable) return;
    setSaving(true);
    setNotice("");
    const next = await updateLocalWorkspace((state) =>
      createPendingIntent(state, {
        stuckState,
        direction,
        moveText: draftText,
        intendedDurationMinutes: duration,
      }),
    );
    setSaving(false);
    if (next && getPendingIntent(next)) {
      router.push("/(tabs)/focus");
      return;
    }
    setNotice(m("routes.first_moves.thisMoveCouldNotBeSavedYet.5028c"));
  }

  async function clearPending(nextStep: FlowStep) {
    if (!pendingIntent || saving || !workspaceEditable) return;
    setSaving(true);
    const next = await updateLocalWorkspace((state) =>
      cancelPendingIntent(state, pendingIntent.id),
    );
    setSaving(false);
    if (next && !getPendingIntent(next)) {
      if (nextStep === "move") {
        // A saved move is historical text, even if it originally came from a suggestion.
        setTemplateId(undefined);
        setMoveText(pendingIntent.moveText);
        setDirection(pendingIntent.direction);
        setStuckState(pendingIntent.stuckState);
        setDuration(pendingIntent.intendedDurationMinutes);
      }
      setNotice(nextStep === "stuck-state" ? m("routes.first_moves.cancelledNothingWasLost.ce9e4") : "");
      setStep(nextStep);
    }
  }

  if (localWorkspaceStatus === "loading") {
    return (
      <Screen title={t("routes.first_moves.iMStuck.3f82f")}>
        <LoadingState label={t("routes.first_moves.loadingLocalFirstMoves.0976f")} />
      </Screen>
    );
  }

  if (pendingIntent) {
    return (
      <Screen
        eyebrow={t("routes.first_moves.firstMoves.90460")}
        title={openSession ? t("routes.first_moves.yourSessionIsInProgress.c32ba") : t("routes.first_moves.readyWhenYouAre.aec13")}
        description={
          openSession
            ? t("routes.first_moves.returnToFocusToPauseResumeStop.00d2f")
            : t("routes.first_moves.thisPendingMoveIsSavedOnThis.b6c1c")
        }
      >
        {localWorkspaceMessage ? (
          <Card tone="danger">
            <Body>{systemMessage(localWorkspaceMessage)}</Body>
          </Card>
        ) : null}
        <View style={[styles.flowSurface, styles.resultSurface]}>
          <Label>{t("routes.first_moves.pendingFirstMove.70dfb")}</Label>
          <Heading>{pendingIntent.moveText}</Heading>
          <View style={styles.details}>
            <Detail label={t("routes.first_moves.direction.fd8e4")} value={directionLabel(pendingIntent.direction, t)} />
            <Detail
              label={t("routes.first_moves.intendedDuration.e8428")}
              value={t("routes.first_moves.pendingintentIntendeddurationminutesMinutes.ecf10", { count: pendingIntent.intendedDurationMinutes })}
            />
            <Detail label={t("routes.first_moves.rightNow.afc65")} value={stuckStateLabel(pendingIntent.stuckState, t)} />
          </View>
          <PrimaryButton
            title={t("routes.first_moves.continueToFocus.6076a")}
            onPress={() => router.push("/(tabs)/focus")}
          />
          {!openSession ? (
            <>
              <TextAction
                label={t("routes.first_moves.changeThisMove.a391b")}
                disabled={saving || !workspaceEditable}
                onPress={() => void clearPending("move")}
              />
              <TextAction
                label={t("routes.first_moves.cancelForNow.b4c88")}
                disabled={saving || !workspaceEditable}
                onPress={() => void clearPending("stuck-state")}
              />
            </>
          ) : null}
        </View>
      </Screen>
    );
  }

  if (step === "landing") {
    return (
      <SafeAreaView edges={["top", "left", "right"]} style={styles.landingSafeArea}>
        <View style={styles.landingScreen}>
          <View style={styles.landingCopy}>
            <Text accessibilityRole="header" style={styles.landingTitle}>{t("routes.first_moves.feelingStuck.29bd8")}</Text>
            <Text style={styles.landingDescription}>{t("routes.first_moves.tryOneSmallActionToday.814dd")}</Text>
          </View>
          {localWorkspaceMessage ? (
            <Card tone="danger">
              <Body>{systemMessage(localWorkspaceMessage)}</Body>
            </Card>
          ) : null}
          <View style={styles.landingHero}>
            <PixelKittenScene
              accessibilityLabel={t("routes.first_moves.anAttentivePixelKittenReadyToHelp.ccf5b")}
              attention
            />
          </View>
          <View style={styles.landingActionZone}>
            <View style={styles.landingAction}>
              <PrimaryButton
                title={t("routes.first_moves.startSmall.b1a59")}
                onPress={() => setStep("stuck-state")}
              />
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (step === "move") {
    const needsOverflow =
      keyboardVisible || fontScale > 1.3 || viewportHeight < 650;
    const editor = (
      <View style={styles.moveScreen}>
        <View style={styles.moveMain}>
          <View style={styles.moveHeader}>
            <Label>{t("routes.first_moves.stepOf.195a1")}</Label>
            <Heading>{t("routes.first_moves.yourFirstMove.96bbe")}</Heading>
            <Text style={styles.moveMeta}>
              {stuckStateLabel(stuckState, t)} · {directionLabel(direction, t)}
            </Text>
          </View>

          {localWorkspaceMessage ? (
            <Card tone="danger">
              <Body>{systemMessage(localWorkspaceMessage)}</Body>
            </Card>
          ) : null}

          <View style={styles.editorGroup}>
            <Text style={styles.inputLabel}>{t("routes.first_moves.editTheWording.977f3")}</Text>
            <TextInput
              accessibilityLabel={t("routes.first_moves.firstMoveWording.1caf8")}
              maxLength={160}
              multiline
              numberOfLines={3}
              onChangeText={(value) => {
                setMoveText(value);
                setTemplateId(undefined);
                setNotice("");
              }}
              placeholder={t("routes.first_moves.writeOneVisibleActionYouCanBegin.59d6b")}
              placeholderTextColor={colors.textMuted}
              scrollEnabled
              style={styles.textInput}
              textAlignVertical="top"
              value={draftText}
            />
            <Text style={styles.counter}>{draftText.length}/160</Text>
          </View>

          <View style={styles.durationGroup}>
            <Text style={styles.inputLabel}>{t("routes.first_moves.intendedDuration.e8428")}</Text>
            <View accessibilityRole="radiogroup" style={styles.durationRow}>
              {INTENDED_DURATIONS.map((minutes) => (
                <ChoiceButton
                  compact
                  key={minutes}
                  label={t("routes.first_moves.minutesMin.d039e", { count: minutes })}
                  onPress={() => setDuration(minutes)}
                  selected={duration === minutes}
                />
              ))}
            </View>
          </View>

          <View style={styles.utilityActions}>
            <UtilityAction
              label={t("routes.first_moves.chooseAnother.49adb")}
              onPress={() => void chooseTemplate(stuckState, direction, duration)}
            />
            <UtilityAction
              label={t("routes.first_moves.makeDurationShorter.71c59")}
              disabled={duration === 2}
              onPress={() => setDuration(nextShorterDuration(duration))}
            />
            <UtilityAction
              label={t("routes.first_moves.enterMyOwnMove.06052")}
              onPress={() => {
                setTemplateId(undefined);
                setMoveText("");
                setDuration(2);
                setNotice(m("routes.first_moves.writeOneSmallActionInYourOwn.6a184"));
              }}
            />
          </View>

          {notice ? (
            <Text accessibilityLiveRegion="polite" style={styles.notice}>
              {renderMessage(notice)}
            </Text>
          ) : templateId ? (
            <Text style={styles.sourceNote}>{t("routes.first_moves.offlineSuggestion.62f1b")}</Text>
          ) : null}
        </View>

        <View style={styles.moveBottomActions}>
          <PrimaryButton
            title={saving ? t("routes.first_moves.saving.56a22") : t("routes.first_moves.saveThisFirstMove.c23ea")}
            disabled={!draftText.trim() || saving || !workspaceEditable}
            onPress={() => void savePendingIntent()}
          />
          <View style={styles.moveFooterLinks}>
            <TextAction
              label={t("routes.first_moves.changeDirection.70437")}
              disabled={saving}
              onPress={() => setStep("direction")}
            />
            <TextAction
              label={t("routes.first_moves.cancel.77dfd")}
              disabled={saving}
              onPress={() => {
                setNotice(m("routes.first_moves.cancelledNothingWasLost.ce9e4"));
                setStep("stuck-state");
              }}
            />
          </View>
        </View>
      </View>
    );

    return (
      <SafeAreaView
        edges={["top", "left", "right"]}
        style={styles.moveSafeArea}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.moveKeyboardView}
        >
          {needsOverflow ? (
            <ScrollView
              contentContainerStyle={styles.moveOverflowContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {editor}
            </ScrollView>
          ) : (
            editor
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <Screen
      eyebrow={t("routes.first_moves.iMStuck.3f82f")}
      title={t("routes.first_moves.chooseOneSmallMove.60f13")}
      description={t("routes.first_moves.oneDecisionAtATimeRestAnd.1db65")}
    >
      {localWorkspaceMessage ? (
        <Card tone="danger">
          <Body>{systemMessage(localWorkspaceMessage)}</Body>
        </Card>
      ) : null}
      {step === "stuck-state" ? (
        <View style={styles.flowSurface}>
          <Label>{t("routes.first_moves.stepOf.575dc")}</Label>
          <Heading>{t("routes.first_moves.whatFeelsClosestRightNow.5c77b")}</Heading>
          <Body muted>{t("routes.first_moves.youDoNotNeedToExplainOr.e49c8")}</Body>
          <View style={styles.choiceList}>
            {STUCK_STATES.map((value) => (
              <ChoiceButton
                icon={<StuckStateSymbol state={value} />}
                key={value}
                label={stuckStateLabel(value, t)}
                onPress={() => chooseStuckState(value)}
                tile
              />
            ))}
          </View>
          <TextAction label={t("routes.first_moves.back.b52b3")} onPress={() => setStep("landing")} />
        </View>
      ) : null}

      {step === "direction" ? (
        <View style={styles.flowSurface}>
          <Label>{t("routes.first_moves.stepOf.d8061")}</Label>
          <Heading>{t("routes.first_moves.whereWouldYouLikeToMove.674d7")}</Heading>
          <Body muted>{t("routes.first_moves.thereIsNoBestDirectionYouCan.ca503")}</Body>
          <View style={styles.choiceList}>
            {DIRECTIONS.map((value) => (
              <ChoiceButton
                icon={<PixelDirectionIcon direction={value} />}
                key={value}
                label={directionLabel(value, t)}
                onPress={() => void chooseDirection(value)}
                tile
              />
            ))}
          </View>
          <TextAction
            label={t("routes.first_moves.back.b52b3")}
            onPress={() => setStep("stuck-state")}
          />
        </View>
      ) : null}

      {notice ? (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {renderMessage(notice)}
        </Text>
      ) : null}
    </Screen>
  );
}

function ChoiceButton({
  compact = false,
  icon,
  label,
  onPress,
  selected = false,
  tile = false,
}: {
  compact?: boolean;
  icon?: ReactNode;
  label: string;
  onPress(): void;
  selected?: boolean;
  tile?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={compact ? "radio" : "button"}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        compact && styles.compactChoice,
        tile && styles.tileChoice,
        selected && styles.selectedChoice,
        pressed && styles.pressedChoice,
      ]}
    >
      {icon ? <View style={styles.choiceIcon}>{icon}</View> : null}
      <Text style={[
        styles.choiceText,
        compact && styles.compactChoiceText,
        tile && styles.tileChoiceText,
        selected && styles.selectedChoiceText,
      ]}>
        {label}
      </Text>
    </Pressable>
  );
}

function StuckStateSymbol({ state }: { state: StuckState }) {
  const index = STUCK_STATES.indexOf(state);
  return (
    <View accessibilityElementsHidden style={styles.symbolCanvas}>
      {index === 0 ? (
        <>
          <View style={styles.phoneBody} />
          <View style={styles.phoneScroll} />
        </>
      ) : null}
      {index === 1 ? (
        <>
          <View style={styles.bedPillow} />
          <View style={styles.bedBlanket} />
          <View style={styles.bedLeg} />
        </>
      ) : null}
      {index === 2 ? (
        <>
          <View style={styles.pausedStepLow} />
          <View style={styles.pausedStepHigh} />
          <View style={styles.pauseBarOne} />
          <View style={styles.pauseBarTwo} />
        </>
      ) : null}
      {index === 3 ? (
        <>
          <View style={styles.blockOne} />
          <View style={styles.blockTwo} />
          <View style={styles.blockThree} />
        </>
      ) : null}
      {index === 4 ? <View style={styles.moonSymbol}><View style={styles.moonCutout} /></View> : null}
      {index === 5 ? (
        <>
          <Text style={styles.questionSymbol}>?</Text>
          <View style={styles.questionSpark} />
        </>
      ) : null}
    </View>
  );
}

function UtilityAction({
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
      style={({ pressed }) => [
        styles.utilityAction,
        pressed && styles.pressedChoice,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.utilityActionText}>{label}</Text>
    </Pressable>
  );
}

function TextAction({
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
      style={({ pressed }) => [
        styles.textAction,
        pressed && styles.pressedChoice,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.textActionText}>{label}</Text>
    </Pressable>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}


const styles = StyleSheet.create({
  landingSafeArea: { backgroundColor: colors.background, flex: 1 },
  moveSafeArea: { backgroundColor: colors.background, flex: 1 },
  moveKeyboardView: { flex: 1 },
  moveOverflowContent: { flexGrow: 1 },
  moveScreen: {
    flex: 1,
    gap: spacing.sm,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  moveMain: { flex: 1, gap: spacing.sm },
  moveHeader: { gap: spacing.xs },
  moveMeta: {
    color: colors.textMuted,
    fontSize: typography.small,
    fontWeight: "700",
    lineHeight: 20,
  },
  editorGroup: { gap: spacing.xs },
  durationGroup: { gap: spacing.xs },
  moveBottomActions: { gap: spacing.xs, marginTop: "auto" },
  moveFooterLinks: {
    flexDirection: "row",
    justifyContent: "center",
  },
  sourceNote: {
    color: colors.textMuted,
    fontSize: typography.label,
    lineHeight: 16,
  },
  landingScreen: {
    flex: 1,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  landingCopy: {
    alignItems: "center",
    flex: 23,
    gap: spacing.sm,
    justifyContent: "center",
  },
  landingTitle: {
    color: colors.text,
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: -0.7,
    lineHeight: 39,
    textAlign: "center",
  },
  landingDescription: {
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 23,
    textAlign: "center",
  },
  landingHero: {
    alignItems: "center",
    flex: 52,
    justifyContent: "center",
    minHeight: 0,
    overflow: "hidden",
    width: "100%",
  },
  landingActionZone: {
    alignItems: "center",
    flex: 25,
    justifyContent: "flex-end",
    paddingBottom: spacing.lg,
    width: "100%",
  },
  landingAction: {
    alignSelf: "center",
    maxWidth: 360,
    width: "100%",
  },
  flowSurface: {
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  resultSurface: {
    backgroundColor: colors.primarySoft,
    borderLeftColor: colors.primary,
    borderLeftWidth: 4,
    borderRadius: radii.sm,
    padding: spacing.md,
  },
  choiceList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  choice: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: "transparent",
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    minHeight: touchTarget,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
  },
  tileChoice: {
    alignItems: "flex-start",
    flexBasis: "47%",
    flexDirection: "column",
    flexGrow: 1,
    justifyContent: "space-between",
    minHeight: 116,
    padding: spacing.md,
  },
  compactChoice: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexGrow: 1,
    minWidth: 72,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  selectedChoice: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pressedChoice: { opacity: 0.78 },
  choiceText: {
    color: colors.text,
    flex: 1,
    fontSize: typography.body,
    fontWeight: "700",
    textAlign: "left",
  },
  tileChoiceText: { flex: 0, fontSize: typography.small, lineHeight: 19 },
  choiceIcon: { alignItems: "center", height: 40, justifyContent: "center", width: 48 },
  compactChoiceText: { flex: 0, textAlign: "center" },
  selectedChoiceText: { color: "#FFFFFF" },
  inputLabel: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: "800",
  },
  textInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: typography.body,
    height: 88,
    lineHeight: 24,
    maxHeight: 104,
    minHeight: 72,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  counter: {
    color: colors.textMuted,
    fontSize: typography.label,
    textAlign: "right",
  },
  durationRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  utilityActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  utilityAction: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    flexBasis: "46%",
    flexGrow: 1,
    justifyContent: "center",
    minHeight: touchTarget,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  utilityActionText: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: "700",
    textAlign: "center",
  },
  textAction: {
    alignItems: "center",
    alignSelf: "center",
    justifyContent: "center",
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
  },
  textActionText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: "800",
  },
  disabled: { opacity: 0.5 },
  notice: {
    color: colors.primaryPressed,
    fontSize: typography.small,
    lineHeight: 20,
  },
  details: { gap: spacing.sm },
  detail: { gap: spacing.xs },
  detailLabel: {
    color: colors.textMuted,
    fontSize: typography.label,
    fontWeight: "700",
  },
  detailValue: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: "700",
  },
  symbolCanvas: { height: 40, position: "relative", width: 48 },
  phoneBody: { borderColor: colors.primaryPressed, borderRadius: 4, borderWidth: 3, height: 36, left: 13, position: "absolute", top: 1, width: 22 },
  phoneScroll: { backgroundColor: colors.primary, height: 4, left: 19, position: "absolute", top: 15, width: 10 },
  bedPillow: { backgroundColor: "#E6A8A8", borderColor: colors.primaryPressed, borderRadius: 3, borderWidth: 2, height: 13, left: 5, position: "absolute", top: 9, width: 15 },
  bedBlanket: { backgroundColor: "#EFCBA2", borderColor: colors.primaryPressed, borderWidth: 3, bottom: 6, height: 21, left: 4, position: "absolute", width: 40 },
  bedLeg: { backgroundColor: colors.primaryPressed, bottom: 1, height: 6, left: 35, position: "absolute", width: 4 },
  pausedStepLow: { backgroundColor: "#EFCBA2", bottom: 4, height: 11, left: 3, position: "absolute", width: 17 },
  pausedStepHigh: { backgroundColor: "#C6864F", bottom: 4, height: 22, left: 20, position: "absolute", width: 18 },
  pauseBarOne: { backgroundColor: colors.primaryPressed, height: 16, position: "absolute", right: 7, top: 1, width: 4 },
  pauseBarTwo: { backgroundColor: colors.primaryPressed, height: 16, position: "absolute", right: 0, top: 1, width: 4 },
  blockOne: { backgroundColor: "#E6A8A8", borderColor: colors.primaryPressed, borderWidth: 2, bottom: 2, height: 16, left: 2, position: "absolute", width: 20 },
  blockTwo: { backgroundColor: "#C6864F", borderColor: colors.primaryPressed, borderWidth: 2, bottom: 2, height: 16, left: 26, position: "absolute", width: 20 },
  blockThree: { backgroundColor: "#EFCBA2", borderColor: colors.primaryPressed, borderWidth: 2, bottom: 20, height: 16, left: 14, position: "absolute", width: 20 },
  moonSymbol: { backgroundColor: "#C6864F", borderRadius: 18, height: 36, left: 6, overflow: "hidden", position: "absolute", top: 1, width: 36 },
  moonCutout: { backgroundColor: colors.surfaceMuted, borderRadius: 14, height: 29, left: 11, position: "absolute", top: -2, width: 29 },
  questionSymbol: { color: colors.primaryPressed, fontSize: 34, fontWeight: "900", left: 7, lineHeight: 39, position: "absolute", top: -2 },
  questionSpark: { backgroundColor: "#E6A8A8", height: 9, position: "absolute", right: 6, top: 4, transform: [{ rotate: "15deg" }], width: 9 },
});
