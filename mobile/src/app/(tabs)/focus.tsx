import { translate as t } from "../../i18n/i18n.ts";
import { m, renderMessage, systemMessage, type Message } from "../../i18n/messages.ts";
import { newFocusLabel } from "../../i18n/flow-presenters.ts";
import { useI18n } from "../../i18n/use-i18n.ts";
import { directionLabel } from "../../i18n/labels.ts";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { useFirstMoveApp } from "../../app-state/app-provider.tsx";
import { useCelebrations } from "../../components/celebration-provider.tsx";
import {
  Body,
  Card,
  Heading,
  Label,
  LoadingState,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "../../components/ui.tsx";
import { FocusLinkPicker } from "../../components/focus-link-picker.tsx";
import { PixelKitten } from "../../components/pixel-kitten.tsx";
import { PixelFocusRing } from "../../components/pixel-scenes.tsx";
import { useCurrentLocalDate } from "../../components/use-current-local-date.ts";
import { getPendingIntent } from "../../domain/app-state.ts";
import {
  buildFocusLinkOptions,
  findFocusLinkOption,
  focusLinkFields,
  focusLinkKey,
  parseFocusDurationInput,
  sessionReferenceCatalog,
  type FocusLinkOption,
} from "../../domain/focus.ts";
import {
  DIRECTIONS,
  FOCUS_COUNTDOWN_PRESETS,
  type ActivityIntent,
  type ActivitySession,
  type AppState,
  type Direction,
} from "../../domain/models.ts";
import {
  acknowledgeSession,
  cancelSession,
  continueLinkedSession,
  elapsedMs,
  getLatestClosedSession,
  getOpenSession,
  pauseSession,
  reconcileRunningCountdown,
  remainingMs,
  resumeSession,
  reviewSession,
  startCountdown,
  startCountdownFromIntent,
  startStopwatch,
  stopSession,
  type SessionReferenceCatalog,
} from "../../domain/sessions.ts";
import {
  colors,
  radii,
  spacing,
  touchTarget,
  typography,
} from "../../theme/tokens.ts";

export default function FocusScreen() {
  useI18n();
  const { presentFocusCompletion } = useCelebrations();
  const router = useRouter();
  const {
    fontScale,
    height: viewportHeight,
    width: viewportWidth,
  } = useWindowDimensions();
  const { visualPreview } = useLocalSearchParams<{ visualPreview?: string }>();
  const {
    localWorkspace,
    localWorkspaceMessage,
    localWorkspaceStatus,
    updateLocalWorkspace,
    workspaceEditable,
  } = useFirstMoveApp();
  const [nowMs, setNowMs] = useState(Date.now);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | Message>("");
  const [standaloneSetupForIntentId, setStandaloneSetupForIntentId] =
    useState<string>();
  const visualPreviewIntent = useMemo<ActivityIntent>(() => ({
    createdAt: "2026-10-07T09:00:00.000Z",
    direction: "Work & Study",
    id: "visual-preview-intent",
    intendedDurationMinutes: 2,
    moveText: "Write the task title and one action that takes under two minutes.",
    status: visualPreview === "pending" ? "pending" : "consumed",
    stuckState: "overwhelmed by a large task",
  }), [visualPreview]);
  const visualPreviewSession = useMemo<ActivitySession>(() => {
    const startedAt = "2026-10-07T09:00:00.000Z";
    const closed =
      visualPreview === "completed" ||
      visualPreview === "idle-with-history" ||
      visualPreview === "post-focus" ||
      visualPreview === "stopped";
    return {
      accumulatedElapsedMs: closed ? 120_000 : 15_000,
      actualElapsedMs: closed ? 120_000 : undefined,
      direction: visualPreviewIntent.direction,
      endedAt: closed ? "2026-10-07T09:02:00.000Z" : undefined,
      id: "visual-preview-running-focus",
      label: visualPreviewIntent.moveText,
      lastResumedAt: visualPreview === "paused" || closed ? undefined : startedAt,
      linkedIntentId: visualPreviewIntent.id,
      mode: "countdown",
      startedAt,
      status: closed
        ? visualPreview === "stopped"
          ? "stopped"
          : "completed"
        : visualPreview === "paused"
          ? "paused"
          : "running",
      targetDurationMinutes: visualPreviewIntent.intendedDurationMinutes,
    };
  }, [visualPreview, visualPreviewIntent]);
  const completionRequested = useRef<string | undefined>(undefined);
  const today = useCurrentLocalDate();
  const linkOptions = useMemo(
    () => buildFocusLinkOptions(localWorkspace, today),
    [localWorkspace, today],
  );
  const references = useMemo(
    () => sessionReferenceCatalog(linkOptions),
    [linkOptions],
  );
  const pendingIntent = getPendingIntent(localWorkspace);
  const openSession = getOpenSession(localWorkspace);
  const latestClosedSession = getLatestClosedSession(localWorkspace);
  const linkedResultSession =
    latestClosedSession?.linkedIntentId && !latestClosedSession.reviewedAt
      ? latestClosedSession
      : undefined;
  const linkedResultIntent = linkedResultSession?.linkedIntentId
    ? localWorkspace.activityIntents.find(
        (intent) => intent.id === linkedResultSession.linkedIntentId,
      )
    : undefined;
  const visualPreviewActive =
    __DEV__ && (visualPreview === "running" || visualPreview === "paused");
  const focusParentWidth = Math.min(viewportWidth - spacing.md * 2, 420);
  const focusRingSize = Math.round(
    Math.min(
      284,
      Math.max(
        228,
        Math.min(
          focusParentWidth * 0.78,
          viewportHeight * 0.33,
        ),
      ),
    ),
  );
  const requiresFocusOverflow = fontScale > 1.3 || viewportHeight < 600;
  const focusSetup = (
    <FocusSetup
      disabled={saving || !workspaceEditable}
      linkOptions={linkOptions}
      parentWidth={focusParentWidth}
      ringSize={focusRingSize}
      onStartCountdown={(input) =>
        void saveChange(
          (state, current) =>
            startCountdown(state, input, current, undefined, references),
          "",
        )
      }
      onStartStopwatch={(input) =>
        void saveChange(
          (state, current) =>
            startStopwatch(state, input, current, undefined, references),
          "",
        )
      }
    />
  );
  const idleSessionReview =
    latestClosedSession &&
    !openSession &&
    !(linkedResultSession && linkedResultIntent) &&
    !pendingIntent ? (
      <SessionReview
        key={latestClosedSession.id}
        linkOptions={linkOptions}
        references={references}
        session={latestClosedSession}
        state={localWorkspace}
        updateLocalWorkspace={updateLocalWorkspace}
        workspaceEditable={workspaceEditable}
      />
    ) : undefined;

  useEffect(() => {
    if (openSession?.status !== "running") {
      completionRequested.current = undefined;
      return;
    }
    if (completionRequested.current !== openSession?.id) {
      completionRequested.current = undefined;
    }
    const session = openSession;
    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      if (
        session.mode === "countdown" &&
        workspaceEditable &&
        remainingMs(session, current) === 0 &&
        completionRequested.current !== session.id
      ) {
        completionRequested.current = session.id;
        setNotice("");
        void updateLocalWorkspace((state) =>
          reconcileRunningCountdown(state, current),
        ).then((next) => {
          const completed = next?.sessions.find(
            (candidate) => candidate.id === session.id,
          );
          if (completed?.status === "completed") {
            presentFocusCompletion(completed);
            setNotice("");
          } else {
            completionRequested.current = undefined;
          }
        });
      }
    };
    const initialTick = setTimeout(tick, 0);
    const interval = setInterval(tick, 500);
    return () => {
      clearTimeout(initialTick);
      clearInterval(interval);
    };
  }, [
    openSession,
    presentFocusCompletion,
    updateLocalWorkspace,
    workspaceEditable,
  ]);

  useEffect(() => {
    if (!__DEV__ || visualPreview !== "completed") return;
    presentFocusCompletion(visualPreviewSession);
  }, [presentFocusCompletion, visualPreview, visualPreviewSession]);

  if (localWorkspaceStatus === "loading") {
    return (
      <Screen title={t("routes.focus.focus.fe7f5")}>
        <LoadingState label={t("routes.focus.loadingYourLocalFocusSession.34819")} />
      </Screen>
    );
  }

  if (
    __DEV__ &&
    ["idle", "idle-with-history", "pending", "running", "paused", "stopped", "completed", "post-focus"].includes(
      visualPreview ?? "",
    )
  ) {
    return (
      <FocusPage
        immersive={visualPreviewActive}
        scroll={requiresFocusOverflow}
        secondary={
          visualPreview === "idle-with-history" ? (
            <SessionReview
              linkOptions={linkOptions}
              references={references}
              session={visualPreviewSession}
              state={localWorkspace}
              updateLocalWorkspace={() => Promise.resolve(undefined)}
              workspaceEditable={false}
            />
          ) : undefined
        }
        title={visualPreviewActive ? undefined : t("routes.focus.focus.fe7f5")}
      >
        {visualPreview === "idle" || visualPreview === "idle-with-history" ? (
          focusSetup
        ) : visualPreviewActive ? (
          <ActiveSessionCard
            parentWidth={focusParentWidth}
            ringSize={focusRingSize}
            nowMs={new Date(visualPreviewSession.startedAt).getTime() + 15_000}
            onCancel={() => undefined}
            onPause={() => undefined}
            onResume={() => undefined}
            onStop={() => undefined}
            saving={false}
            session={visualPreviewSession}
          />
        ) : visualPreview === "pending" ? (
          <PendingFirstMoveCard
            disabled={false}
            intent={visualPreviewIntent}
            onAlternate={() => undefined}
            onStart={() => undefined}
            parentWidth={focusParentWidth}
            ringSize={focusRingSize}
          />
        ) : (
          <LinkedFirstMoveResult
            disabled={false}
            intent={visualPreviewIntent}
            onAnotherFirstMove={() => undefined}
            onDone={() => undefined}
            onKeepGoing={() => undefined}
            session={visualPreviewSession}
          />
        )}
      </FocusPage>
    );
  }

  return (
    <FocusPage
      immersive={Boolean(openSession)}
      scroll={requiresFocusOverflow}
      secondary={idleSessionReview}
      title={openSession ? undefined : t("routes.focus.focus.fe7f5")}
    >
      {localWorkspaceMessage ? (
        <Card tone="danger">
          <Body>{systemMessage(localWorkspaceMessage)}</Body>
        </Card>
      ) : null}
      {notice && !openSession ? (
        <Card>
          <Body>{renderMessage(notice)}</Body>
        </Card>
      ) : null}

      {openSession ? (
        <ActiveSessionCard
          parentWidth={focusParentWidth}
          ringSize={focusRingSize}
          nowMs={nowMs}
          onCancel={() => {
            const assisted = Boolean(openSession.linkedIntentId);
            const pendingAssisted = localWorkspace.activityIntents.some(
              (intent) =>
                intent.id === openSession.linkedIntentId &&
                intent.status === "pending",
            );
            void saveChange(
              (state) => cancelSession(state, openSession.id),
              pendingAssisted
                ? m("routes.focus.cancelledYourPendingFirstMoveIsStill.6fe0d")
                : assisted
                  ? m("routes.focus.cancelledYourSavedFirstMoveIsUnchanged.e00ab")
                  : m("routes.focus.cancelledNoFocusTimeWasSaved.932ec"),
            );
          }}
          onPause={() =>
            void saveChange(
              (state, current) => pauseSession(state, openSession.id, current),
              (next) =>
                next.sessions.find((session) => session.id === openSession.id)
                  ?.status === "completed"
                  ? ""
                  : m("routes.focus.pausedYourElapsedTimeIsSaved.017d3"),
            )
          }
          onResume={() =>
            void saveChange(
              (state, current) => resumeSession(state, openSession.id, current),
              m("routes.focus.resumedFromYourSavedTime.9d4f7"),
            )
          }
          onStop={() =>
            void saveChange(
              (state, current) => stopSession(state, openSession.id, current),
              "",
            )
          }
          saving={saving || !workspaceEditable}
          session={openSession}
        />
      ) : linkedResultSession && linkedResultIntent ? (
        <LinkedFirstMoveResult
          disabled={saving || !workspaceEditable}
          intent={linkedResultIntent}
          onAnotherFirstMove={() => {
            void saveChange(
              (state, current) =>
                acknowledgeSession(state, linkedResultSession.id, current),
              "",
            ).then((changed) => {
              if (changed) router.push("/(tabs)/first-moves");
            });
          }}
          onDone={() =>
            void saveChange(
              (state, current) =>
                acknowledgeSession(state, linkedResultSession.id, current),
              m("routes.focus.firstMoveFinishedForNow.63b47"),
            )
          }
          onKeepGoing={() =>
            void saveChange(
              (state, current) =>
                continueLinkedSession(state, linkedResultSession.id, current),
              m("routes.focus.youAreContinuingWithTheSameFirst.a3d4f"),
            )
          }
          session={linkedResultSession}
        />
      ) : (
        <>
          {pendingIntent ? (
            standaloneSetupForIntentId === pendingIntent.id ? (
              <View style={styles.alternateFocusSetup}>
                <SecondaryButton
                  disabled={saving || !workspaceEditable}
                  title={t("routes.focus.backToMyFirstMove.9b23d")}
                  onPress={() => setStandaloneSetupForIntentId(undefined)}
                />
                {focusSetup}
              </View>
            ) : (
              <>
                <PendingFirstMoveCard
                  disabled={saving || !workspaceEditable}
                  intent={pendingIntent}
                  onAlternate={() =>
                    setStandaloneSetupForIntentId(pendingIntent.id)
                  }
                  onStart={() =>
                    void saveChange(
                      (state, current) =>
                        startCountdownFromIntent(state, pendingIntent.id, current),
                      "",
                    )
                  }
                  parentWidth={focusParentWidth}
                  ringSize={focusRingSize}
                />
              </>
            )
          ) : (
            focusSetup
          )}
        </>
      )}

    </FocusPage>
  );

  async function saveChange(
    recipe: (state: AppState, current: number) => AppState,
    successNotice: Message | ((next: AppState) => Message),
  ): Promise<boolean> {
    if (saving || !workspaceEditable) return false;
    const current = Date.now();
    setNowMs(current);
    setSaving(true);
    setNotice("");
    let changed = false;
    let closedSession: ActivitySession | undefined;
    const next = await updateLocalWorkspace((state) => {
      const previousOpenSession = getOpenSession(state);
      const updated = recipe(state, current);
      changed = updated !== state;
      if (changed && previousOpenSession) {
        const candidate = updated.sessions.find(
          (session) => session.id === previousOpenSession.id,
        );
        if (candidate?.status === "completed" || candidate?.status === "stopped") {
          closedSession = candidate;
        }
      }
      return updated;
    });
    setSaving(false);
    if (next && changed) {
      if (closedSession) presentFocusCompletion(closedSession);
      setNotice(
        typeof successNotice === "function" ? successNotice(next) : successNotice,
      );
    } else if (next) {
      setNotice(m("routes.focus.thatFocusChangeIsNoLongerAvailable.b92b8"));
    }
    return Boolean(next && changed);
  }
}

function FocusPage({
  children,
  immersive = false,
  scroll = false,
  secondary,
  title,
}: {
  children: ReactNode;
  immersive?: boolean;
  scroll?: boolean;
  secondary?: ReactNode;
  title?: string;
}) {
  const [viewportHeight, setViewportHeight] = useState(0);
  const content = (
    <>
      {title ? (
        <Text accessibilityRole="header" style={styles.focusPageTitle}>
          {title}
        </Text>
      ) : null}
      <View
        style={[
          styles.focusPageBody,
          immersive && styles.focusPageBodyImmersive,
        ]}
      >
        {children}
      </View>
    </>
  );
  return (
    <SafeAreaView
      edges={immersive ? ["top", "right", "bottom", "left"] : ["top", "left", "right"]}
      style={styles.focusSafeArea}
    >
      {secondary ? (
        <ScrollView
          contentContainerStyle={styles.focusHistoryContent}
          keyboardShouldPersistTaps="handled"
          onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.focusProtectedViewport,
              viewportHeight > 0 ? { minHeight: viewportHeight } : undefined,
            ]}
          >
            {content}
          </View>
          <View style={styles.focusHistorySection}>{secondary}</View>
        </ScrollView>
      ) : scroll ? (
        <ScrollView
          contentContainerStyle={styles.focusOverflowContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {content}
        </ScrollView>
      ) : (
        <View style={styles.focusPageContent}>{content}</View>
      )}
    </SafeAreaView>
  );
}

function ActiveSessionCard({
  nowMs,
  onCancel,
  onPause,
  onResume,
  onStop,
  parentWidth,
  ringSize,
  saving,
  session,
}: {
  nowMs: number;
  onCancel(): void;
  onPause(): void;
  onResume(): void;
  onStop(): void;
  parentWidth: number;
  ringSize: number;
  saving: boolean;
  session: ActivitySession;
}) {
  const displayMs =
    session.mode === "countdown"
      ? remainingMs(session, nowMs) ?? 0
      : elapsedMs(session, nowMs);
  const progress =
    session.mode === "countdown"
      ? countdownProgress(session.targetDurationMinutes, displayMs)
      : undefined;

  return (
    <View style={[styles.activeSessionCard, { width: parentWidth }]}>
      <View style={styles.activeSessionInfo}>
        {session.linkedIntentId ? (
          <Text style={styles.firstMoveEyebrow}>{t("routes.focus.yourFirstMove.14a76")}</Text>
        ) : null}
        <Text
          accessibilityLabel={
            session.linkedIntentId
              ? t("routes.focus.yourFirstMoveSessionLabel.d3fc1", { label: session.label })
              : session.label
          }
          ellipsizeMode="tail"
          numberOfLines={2}
          style={styles.activeSessionTitle}
        >
          {session.label}
        </Text>
        <Text style={styles.activeSessionMeta}>
          {directionLabel(session.direction, t)}
          {session.mode === "countdown"
            ? t("routes.focus.sessionTargetdurationminutesMin.3ada1", { count: session.targetDurationMinutes ?? 0 })
            : t("routes.focus.stopwatch.cd860")}
        </Text>
      </View>
      <View style={[styles.timerPresentation, { height: ringSize, width: "100%" }]}>
        <PixelFocusRing
          accessibilityLabel={t("routes.focus.formatdurationDisplaymsSessionModeCountdownRemainingElapsed.66f09", { duration: formatDuration(displayMs), modeLabel: session.mode === "countdown" ? t("routes.focus.remaining") : t("routes.focus.elapsed") })}
          label={session.mode === "countdown" ? t("routes.focus.focus.fe7f5") : t("routes.focus.stopwatch.15bd6")}
          live
          progress={progress}
          size={ringSize}
          value={formatDuration(displayMs)}
        />
      </View>
      <View style={styles.focusSleepingKitten}>
        <PixelKitten
          accessibilityLabel={t("routes.focus.sleepingPixelKittenRestingBeneathTheFocus.c4885")}
          pose="sleeping"
          showFloor={false}
        />
      </View>
      <View style={styles.focusActions}>
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={session.status === "running" ? onPause : onResume}
          style={({ pressed }) => [
            styles.focusPrimaryButton,
            pressed && styles.focusPrimaryButtonPressed,
            saving && styles.focusActionDisabled,
          ]}
        >
          <Text style={styles.focusPrimaryButtonText}>
            {session.status === "running" ? t("routes.focus.pause.78196") : t("routes.focus.resume.b3bd0")}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={onStop}
          style={({ pressed }) => [
            styles.focusSecondaryButton,
            pressed && styles.focusSecondaryButtonPressed,
            saving && styles.focusActionDisabled,
          ]}
        >
          <Text style={styles.focusSecondaryButtonText}>{t("routes.focus.stopAndSave.4c004")}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={onCancel}
          style={({ pressed }) => [
            styles.focusCancelButton,
            pressed && styles.focusCancelButtonPressed,
            saving && styles.focusActionDisabled,
          ]}
        >
          <Text style={styles.focusCancelButtonText}>{t("routes.focus.cancelThisSession.d7b11")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function countdownProgress(
  targetDurationMinutes: number | undefined,
  remainingMilliseconds: number,
): number {
  const totalMilliseconds = (targetDurationMinutes ?? 0) * 60_000;
  if (totalMilliseconds <= 0) return 0;
  return Math.min(
    1,
    Math.max(0, (totalMilliseconds - remainingMilliseconds) / totalMilliseconds),
  );
}

function PendingFirstMoveCard({
  disabled,
  intent,
  onAlternate,
  onStart,
  parentWidth,
  ringSize,
}: {
  disabled: boolean;
  intent: ActivityIntent;
  onAlternate(): void;
  onStart(): void;
  parentWidth: number;
  ringSize: number;
}) {
  return (
    <View style={[styles.pendingFocus, { width: parentWidth }]}>
      <View style={styles.pendingFocusCopy}>
        <Label>{t("routes.focus.yourFirstMove.14a76")}</Label>
        <Text
          accessibilityLabel={t("routes.focus.yourFirstMoveIntentMovetext.6e1cf", { moveText: intent.moveText })}
          ellipsizeMode="tail"
          numberOfLines={2}
          style={styles.pendingMoveTitle}
        >
          {intent.moveText}
        </Text>
        <Text style={styles.nextMoveMeta}>
          {directionLabel(intent.direction, t)} · {t("routes.focus.minuteDuration", { count: intent.intendedDurationMinutes })}</Text>
      </View>
      <View style={styles.pendingFocusHero}>
        <View style={[styles.idleRingStage, { height: ringSize }]}>
          <PixelFocusRing
            accessibilityLabel={t("routes.focus.intentIntendeddurationminutesMinuteFirstMoveCountdownReady.bc059", { count: intent.intendedDurationMinutes })}
            label={t("routes.focus.focus.fe7f5")}
            size={ringSize}
            value={formatDuration(intent.intendedDurationMinutes * 60_000)}
          />
        </View>
        <View style={styles.focusSleepingKitten}>
          <PixelKitten
            accessibilityLabel={t("routes.focus.sleepingPixelKittenBesideTheFirstMove.66bf5")}
            pose="sleeping"
            showFloor={false}
          />
        </View>
      </View>
      <View style={styles.pendingFocusActions}>
        <PrimaryButton
          disabled={disabled}
          title={t("routes.focus.startThisMove.f9f4e")}
          onPress={onStart}
        />
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={onAlternate}
          style={({ pressed }) => [
            styles.pendingAlternateAction,
            pressed && styles.choicePressed,
            disabled && styles.focusActionDisabled,
          ]}
        >
          <Text style={styles.pendingAlternateText}>{t("routes.focus.startADifferentFocus.ab3d6")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function LinkedFirstMoveResult({
  disabled,
  intent,
  onAnotherFirstMove,
  onDone,
  onKeepGoing,
  session,
}: {
  disabled: boolean;
  intent: ActivityIntent;
  onAnotherFirstMove(): void;
  onDone(): void;
  onKeepGoing(): void;
  session: ActivitySession;
}) {
  const stopped = session.status === "stopped";
  return (
    <View style={styles.linkedResult}>
      <View style={styles.linkedResultSummary}>
        <Label>{t("routes.focus.firstMoveSaved.5e65d")}</Label>
        <Heading>
          {stopped
            ? t("routes.focus.youStoppedWhenYouChoseYourTime.5930e")
            : t("routes.focus.youMadeTheFirstMove.c7e68")}
        </Heading>
        <Text
          accessibilityLabel={t("routes.focus.actualFocusTimeFormatdurationSessionActualelapsedms.e7691", { duration: formatDuration(session.actualElapsedMs ?? 0) })}
          style={styles.linkedResultDuration}
        >
          {formatDuration(session.actualElapsedMs ?? 0)}
        </Text>
        <Text
          adjustsFontSizeToFit
          ellipsizeMode="tail"
          minimumFontScale={0.82}
          numberOfLines={3}
          style={styles.linkedResultMove}
        >
          {intent.moveText}
        </Text>
        <Text style={styles.linkedResultMeta}>
          {directionLabel(intent.direction, t)} · {t("routes.focus.intendedMinutes", { count: intent.intendedDurationMinutes })}</Text>
      </View>
      <View style={styles.linkedResultActions}>
        <PrimaryButton disabled={disabled} title={t("routes.focus.done.e9b45")} onPress={onDone} />
        <View style={styles.linkedResultSecondaryActions}>
          <View style={styles.linkedResultSecondaryAction}>
            <SecondaryButton
              disabled={disabled}
              title={t("routes.focus.keepGoing.6902b")}
              onPress={onKeepGoing}
            />
          </View>
          <View style={styles.linkedResultSecondaryAction}>
            <SecondaryButton
              disabled={disabled}
              title={t("routes.focus.anotherFirstMove.6490d")}
              onPress={onAnotherFirstMove}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

type FocusSetupMode = "countdown" | "stopwatch";

function FocusSetup({
  disabled,
  linkOptions,
  parentWidth,
  ringSize,
  onStartCountdown,
  onStartStopwatch,
}: {
  disabled: boolean;
  linkOptions: readonly FocusLinkOption[];
  parentWidth: number;
  ringSize: number;
  onStartCountdown(input: Parameters<typeof startCountdown>[1]): void;
  onStartStopwatch(input: Parameters<typeof startStopwatch>[1]): void;
}) {
  const [mode, setMode] = useState<FocusSetupMode>("countdown");

  return (
    <View style={[styles.focusSetup, { width: parentWidth }]}>
      <View
        accessibilityElementsHidden={mode !== "countdown"}
        importantForAccessibility={mode === "countdown" ? "auto" : "no-hide-descendants"}
        style={[styles.focusSetupMode, mode !== "countdown" && styles.hiddenSetup]}
      >
        <CountdownSetup
          disabled={disabled}
          linkOptions={linkOptions}
          mode={mode}
          onModeSelect={setMode}
          onStart={onStartCountdown}
          ringSize={ringSize}
        />
      </View>
      <View
        accessibilityElementsHidden={mode !== "stopwatch"}
        importantForAccessibility={mode === "stopwatch" ? "auto" : "no-hide-descendants"}
        style={[styles.focusSetupMode, mode !== "stopwatch" && styles.hiddenSetup]}
      >
        <StopwatchSetup
          disabled={disabled}
          linkOptions={linkOptions}
          mode={mode}
          onModeSelect={setMode}
          onStart={onStartStopwatch}
          ringSize={ringSize}
        />
      </View>
    </View>
  );
}

function FocusModeSelector({
  mode,
  onSelect,
}: {
  mode: FocusSetupMode;
  onSelect(mode: FocusSetupMode): void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.modeSelector}>
      {(["countdown", "stopwatch"] as const).map((option) => {
        const selected = mode === option;
        const label = option === "countdown" ? t("routes.focus.countdown.b307e") : t("routes.focus.stopwatch.15bd6");
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            key={option}
            onPress={() => onSelect(option)}
            style={({ pressed }) => [
              styles.modeOption,
              selected && styles.modeOptionSelected,
              pressed && styles.choicePressed,
            ]}
          >
            <Text style={[styles.modeOptionText, selected && styles.modeOptionTextSelected]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function CountdownSetup({
  disabled,
  linkOptions,
  mode,
  onModeSelect,
  onStart,
  ringSize,
}: {
  disabled: boolean;
  linkOptions: readonly FocusLinkOption[];
  mode: FocusSetupMode;
  onModeSelect(mode: FocusSetupMode): void;
  onStart(input: Parameters<typeof startCountdown>[1]): void;
  ringSize: number;
}) {
  const [label, setLabel] = useState("");
  const [direction, setDirection] = useState<Direction>(DIRECTIONS[0]);
  const [linkKey, setLinkKey] = useState("");
  const [preset, setPreset] = useState<number>(25);
  const [customMinutes, setCustomMinutes] = useState("");
  const [customExpanded, setCustomExpanded] = useState(false);
  const [customizeExpanded, setCustomizeExpanded] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const customDuration = customMinutes
    ? parseFocusDurationInput(customMinutes)
    : undefined;
  const duration = customMinutes ? customDuration : preset;

  function chooseLink(key: string): void {
    setLinkKey(key);
    const source = findFocusLinkOption(linkOptions, key);
    if (!source) return;
    setDetailsExpanded(true);
    setDirection(source.direction);
    setLabel(source.title);
  }

  return (
    <View style={styles.setupContent}>
      <View style={styles.idleFocusHero}>
        <View style={[styles.idleRingStage, { height: ringSize }]}>
          <PixelFocusRing
            accessibilityLabel={
              duration === undefined
                ? t("routes.focus.customCountdownDurationIsInvalid.bb325")
                : t("routes.focus.durationMinuteCountdownSelected.80518", { count: duration })
            }
            label={t("routes.focus.focus.fe7f5")}
            size={ringSize}
            value={duration === undefined ? "--:--" : formatDuration(duration * 60_000)}
          />
        </View>
        <View style={styles.focusSleepingKitten}>
          <PixelKitten
            accessibilityLabel={t("routes.focus.sleepingPixelKittenBesideTheFocusRing.64b8d")}
            pose="sleeping"
            showFloor={false}
          />
        </View>
        <View style={styles.focusStartButton}>
          <PrimaryButton
            accessibilityLabel={t("routes.focus.startCountdownFocus.e229d")}
            disabled={disabled || duration === undefined}
            title={t("routes.focus.startFocus.ad2ee")}
            onPress={() => {
              if (duration === undefined) return;
              onStart({
                direction,
                label: newFocusLabel(label, "countdown", t, findFocusLinkOption(linkOptions, linkKey)?.title),
                durationMinutes: duration,
                ...focusLinkFields(linkKey),
              });
            }}
          />
        </View>
      </View>
      <View style={styles.secondaryConfiguration}>
        <DisclosureButton
          accessibilityLabel={t("routes.focus.editFocusDurationUndefinedCheckCustomTime.3581c", { durationDescription: duration === undefined ? t("routes.focus.checkCustomTime.d1842") : t("routes.focus.durationMinutesCountdown.12897", { count: duration }) })}
          expanded={customizeExpanded}
          label={t("routes.focus.editFocus.7186c")}
          onPress={() => setCustomizeExpanded((current) => !current)}
          summary={duration === undefined ? t("routes.focus.checkCustomTime.d1842") : t("routes.focus.durationMinCountdown.a798c", { count: duration })}
        />
        {customizeExpanded ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.configurationScroller}
          >
            <View style={styles.customizePanel}>
              <Text style={styles.configurationLabel}>{t("routes.focus.duration.13700")}</Text>
              <View accessibilityRole="radiogroup" style={styles.durationChoices}>
                {FOCUS_COUNTDOWN_PRESETS.map((minutes) => (
                  <ChoiceButton
                    balanced
                    compact
                    key={minutes}
                    label={t("routes.focus.minutesMin.d039e", { count: minutes })}
                    onPress={() => {
                      setPreset(minutes);
                      setCustomMinutes("");
                      setCustomExpanded(false);
                    }}
                    selected={!customMinutes && preset === minutes}
                  />
                ))}
              </View>
              <DisclosureButton
                expanded={customExpanded}
                label={t("routes.focus.custom.081ae")}
                onPress={() => setCustomExpanded((current) => !current)}
                summary={customMinutes && customDuration ? t("routes.focus.customdurationMin.29684", { count: customDuration }) : undefined}
              />
              {customExpanded ? (
                <View style={styles.customDurationPanel}>
                  <Text style={styles.inputLabel}>{t("routes.focus.customMinutes.a4732")}</Text>
                  <TextInput
                    accessibilityLabel={t("routes.focus.customCountdownMinutes.cdccf")}
                    keyboardType="number-pad"
                    maxLength={3}
                    onChangeText={setCustomMinutes}
                    placeholder="1–720"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.textInput, styles.minutesInput]}
                    value={customMinutes}
                  />
                  {customMinutes && customDuration === undefined ? (
                    <Text accessibilityLiveRegion="polite" style={styles.validationText}>
                      {t("routes.focus.enterAWholeNumberFromTo.af07d")} </Text>
                  ) : null}
                </View>
              ) : null}
              <Text style={styles.configurationLabel}>{t("routes.focus.mode.a7b93")}</Text>
              <FocusModeSelector mode={mode} onSelect={onModeSelect} />
              <DetailsDisclosure
                expanded={detailsExpanded}
                summary={focusDetailsSummary(label, direction, linkKey, linkOptions)}
                onPress={() => setDetailsExpanded((current) => !current)}
              >
                <SetupDetails
                  direction={direction}
                  label={label}
                  linkKey={linkKey}
                  linkOptions={linkOptions}
                  mode="countdown"
                  onDirectionChange={setDirection}
                  onLabelChange={setLabel}
                  onLinkChange={chooseLink}
                />
              </DetailsDisclosure>
            </View>
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

function StopwatchSetup({
  disabled,
  linkOptions,
  mode,
  onModeSelect,
  onStart,
  ringSize,
}: {
  disabled: boolean;
  linkOptions: readonly FocusLinkOption[];
  mode: FocusSetupMode;
  onModeSelect(mode: FocusSetupMode): void;
  onStart(input: Parameters<typeof startStopwatch>[1]): void;
  ringSize: number;
}) {
  const [label, setLabel] = useState("");
  const [direction, setDirection] = useState<Direction>(DIRECTIONS[0]);
  const [linkKey, setLinkKey] = useState("");
  const [customizeExpanded, setCustomizeExpanded] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  function chooseLink(key: string): void {
    setLinkKey(key);
    const source = findFocusLinkOption(linkOptions, key);
    if (!source) return;
    setDetailsExpanded(true);
    setDirection(source.direction);
    setLabel(source.title);
  }

  return (
    <View style={styles.setupContent}>
      <View style={styles.idleFocusHero}>
        <View style={[styles.idleRingStage, { height: ringSize }]}>
          <PixelFocusRing
            accessibilityLabel={t("routes.focus.stopwatchReadyAtZeroMinutes.7cf1a")}
            label={t("routes.focus.stopwatch.15bd6")}
            size={ringSize}
            value="00:00"
          />
        </View>
        <View style={styles.focusSleepingKitten}>
          <PixelKitten
            accessibilityLabel={t("routes.focus.sleepingPixelKittenBesideTheFocusRing.64b8d")}
            pose="sleeping"
            showFloor={false}
          />
        </View>
        <View style={styles.focusStartButton}>
          <PrimaryButton
            accessibilityLabel={t("routes.focus.startStopwatchFocus.ea30b")}
            disabled={disabled}
            title={t("routes.focus.startFocus.ad2ee")}
            onPress={() =>
              onStart({
                direction,
                label: newFocusLabel(label, "stopwatch", t, findFocusLinkOption(linkOptions, linkKey)?.title),
                ...focusLinkFields(linkKey),
              })
            }
          />
        </View>
      </View>
      <View style={styles.secondaryConfiguration}>
        <DisclosureButton
          accessibilityLabel={t("routes.focus.editFocusStopwatch.8a9a2")}
          expanded={customizeExpanded}
          label={t("routes.focus.editFocus.7186c")}
          onPress={() => setCustomizeExpanded((current) => !current)}
          summary={t("routes.focus.stopwatch.15bd6")}
        />
        {customizeExpanded ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.configurationScroller}
          >
            <View style={styles.customizePanel}>
              <Text style={styles.configurationLabel}>{t("routes.focus.mode.a7b93")}</Text>
              <FocusModeSelector mode={mode} onSelect={onModeSelect} />
              <DetailsDisclosure
                expanded={detailsExpanded}
                summary={focusDetailsSummary(label, direction, linkKey, linkOptions)}
                onPress={() => setDetailsExpanded((current) => !current)}
              >
                <SetupDetails
                  direction={direction}
                  label={label}
                  linkKey={linkKey}
                  linkOptions={linkOptions}
                  mode="stopwatch"
                  onDirectionChange={setDirection}
                  onLabelChange={setLabel}
                  onLinkChange={chooseLink}
                />
              </DetailsDisclosure>
            </View>
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

function SetupDetails({
  direction,
  label,
  linkKey,
  linkOptions,
  mode,
  onDirectionChange,
  onLabelChange,
  onLinkChange,
}: {
  direction: Direction;
  label: string;
  linkKey: string;
  linkOptions: readonly FocusLinkOption[];
  mode: FocusSetupMode;
  onDirectionChange(value: Direction): void;
  onLabelChange(value: string): void;
  onLinkChange(value: string): void;
}) {
  return (
    <View style={styles.detailsPanel}>
      <Text style={styles.inputLabel}>{t("routes.focus.activityTitleOptional.5eebc")}</Text>
      <TextInput
        accessibilityLabel={t("routes.focus.modeCountdownCountdownStopwatchActivityTitle.12670", { modeLabel: mode === "countdown" ? t("routes.focus.countdown.b307e") : t("routes.focus.stopwatch.15bd6") })}
        maxLength={160}
        onChangeText={onLabelChange}
        placeholder={mode === "countdown" ? t("routes.focus.focusTime.b751e") : t("routes.focus.trackedTime.7460f")}
        placeholderTextColor={colors.textMuted}
        style={styles.textInput}
        value={label}
      />
      <DirectionPicker compact onSelect={onDirectionChange} selected={direction} />
      <FocusLinkPicker
        label={t("routes.focus.linkToATaskOrHabitOptional.17aa9")}
        onSelect={onLinkChange}
        options={linkOptions}
        selectedKey={linkKey}
      />
    </View>
  );
}

function DetailsDisclosure({
  children,
  expanded,
  onPress,
  summary,
}: {
  children: ReactNode;
  expanded: boolean;
  onPress(): void;
  summary: string;
}) {
  return (
    <View style={styles.detailsDisclosure}>
      <DisclosureButton
        expanded={expanded}
        label={t("routes.focus.details.dc3de")}
        onPress={onPress}
        summary={expanded ? undefined : summary}
      />
      {expanded ? children : null}
    </View>
  );
}

function DisclosureButton({
  accessibilityLabel,
  expanded,
  label,
  onPress,
  summary,
}: {
  accessibilityLabel?: string;
  expanded: boolean;
  label: string;
  onPress(): void;
  summary?: string;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={({ pressed }) => [styles.disclosureButton, pressed && styles.choicePressed]}
    >
      <View style={styles.disclosureCopy}>
        <Text style={styles.disclosureLabel}>{label}</Text>
        {summary ? <Text style={styles.disclosureSummary}>{summary}</Text> : null}
      </View>
      <Text accessibilityElementsHidden style={styles.disclosureIcon}>
        {expanded ? "⌃" : "›"}
      </Text>
    </Pressable>
  );
}

function SessionReview({
  linkOptions,
  references,
  session,
  state,
  updateLocalWorkspace,
  workspaceEditable,
}: {
  linkOptions: readonly FocusLinkOption[];
  references: SessionReferenceCatalog;
  session: ActivitySession;
  state: AppState;
  updateLocalWorkspace(
    recipe: (current: AppState) => AppState,
  ): Promise<AppState | undefined>;
  workspaceEditable: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(session.label);
  const [direction, setDirection] = useState<Direction>(session.direction);
  const [linkKey, setLinkKey] = useState(
    session.linkedTaskId
      ? focusLinkKey("task", session.linkedTaskId)
      : session.linkedHabitId
        ? focusLinkKey("habit", session.linkedHabitId)
        : "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Message>("");
  const relationship = sessionRelationshipLabel(session, state, linkOptions);
  const currentLinkUnavailable = Boolean(linkKey) && !findFocusLinkOption(linkOptions, linkKey);

  async function saveReview(): Promise<void> {
    if (!label.trim() || saving || !workspaceEditable) return;
    setSaving(true);
    setError("");
    let changed = false;
    const next = await updateLocalWorkspace((current) => {
      const updated = reviewSession(
        current,
        session.id,
        {
          label,
          direction,
          ...(session.linkedIntentId ? {} : focusLinkFields(linkKey)),
        },
        Date.now(),
        references,
      );
      changed = updated !== current;
      return updated;
    });
    setSaving(false);
    if (!next || !changed) {
      setError(m("routes.focus.theseDetailsCouldNotBeSavedYour.35413"));
      return;
    }
    setEditing(false);
  }

  function cancelEdit(): void {
    setLabel(session.label);
    setDirection(session.direction);
    setLinkKey(
      session.linkedTaskId
        ? focusLinkKey("task", session.linkedTaskId)
        : session.linkedHabitId
          ? focusLinkKey("habit", session.linkedHabitId)
          : "",
    );
    setError("");
    setEditing(false);
  }

  return (
    <View style={[styles.sessionReview, editing && styles.sessionReviewEditing]}>
      <Label>
        {t("routes.focus.lastFocus.f9bf1")} {session.status === "completed" ? t("routes.focus.completed.1798b") : t("routes.focus.stoppedIntentionally.c9c0f")}
      </Label>
      <Text
        accessibilityLabel={t("routes.focus.actualFocusTimeFormatdurationSessionActualelapsedms.e7691", { duration: formatDuration(session.actualElapsedMs ?? 0) })}
        style={styles.reviewDuration}
      >
        {formatDuration(session.actualElapsedMs ?? 0)}
      </Text>
      <Text style={styles.reviewTitle}>{session.label}</Text>
      {!editing ? (
        <>
          <Text style={styles.reviewMeta}>
            {directionLabel(session.direction, t)} · {relationship}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={!workspaceEditable}
            onPress={() => setEditing(true)}
            style={({ pressed }) => [
              styles.editDetailsButton,
              pressed && styles.choicePressed,
              !workspaceEditable && styles.focusActionDisabled,
            ]}
          >
            <Text style={styles.editDetailsText}>{t("routes.focus.editDetails.4173a")}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.inputLabel}>{t("routes.focus.activityTitle.60a40")}</Text>
          <TextInput
            accessibilityLabel={t("routes.focus.savedFocusActivityTitle.91fc5")}
            maxLength={160}
            onChangeText={setLabel}
            placeholder={t("routes.focus.whatDidYouDo.34141")}
            placeholderTextColor={colors.textMuted}
            style={styles.textInput}
            value={label}
          />
          <DirectionPicker onSelect={setDirection} selected={direction} />
          {session.linkedIntentId ? (
            <View style={styles.retainedRelationship}>
              <Text style={styles.inputLabel}>{t("routes.focus.linkedFirstMoveRetained.48e45")}</Text>
              <Body muted>{relationship}</Body>
            </View>
          ) : currentLinkUnavailable ? (
            <View style={styles.retainedRelationship}>
              <Text style={styles.inputLabel}>{t("routes.focus.currentLinkedItemRetained.6dc90")}</Text>
              <Body muted>{relationship}</Body>
              <SecondaryButton
                disabled={saving || !workspaceEditable}
                title={t("routes.focus.changeLinkedItem.ad67f")}
                onPress={() => setLinkKey("")}
              />
            </View>
          ) : (
            <FocusLinkPicker
              label={t("routes.focus.linkedTaskOrHabitOptional.2beef")}
              onSelect={setLinkKey}
              options={linkOptions}
              selectedKey={linkKey}
            />
          )}
          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.validationText}>
              {renderMessage(error)}
            </Text>
          ) : null}
          <PrimaryButton
            disabled={saving || !workspaceEditable || !label.trim()}
            title={t("routes.focus.saveChanges.17935")}
            onPress={() => void saveReview()}
          />
          <SecondaryButton
            disabled={saving || !workspaceEditable}
            title={t("routes.focus.cancelEditing.26bbc")}
            onPress={cancelEdit}
          />
        </>
      )}
    </View>
  );
}

function DirectionPicker({
  compact = false,
  onSelect,
  selected,
}: {
  compact?: boolean;
  onSelect(value: Direction): void;
  selected: Direction;
}) {
  return (
    <>
      <Text style={styles.inputLabel}>{t("routes.focus.direction.fd8e4")}</Text>
      <View accessibilityRole="radiogroup" style={compact ? styles.choiceRow : styles.choiceList}>
        {DIRECTIONS.map((direction) => (
          <ChoiceButton
            compact={compact}
            key={direction}
            label={directionLabel(direction, t)}
            onPress={() => onSelect(direction)}
            selected={selected === direction}
          />
        ))}
      </View>
    </>
  );
}

function ChoiceButton({
  balanced = false,
  compact = false,
  detail,
  label,
  onPress,
  selected,
}: {
  balanced?: boolean;
  compact?: boolean;
  detail?: string;
  label: string;
  onPress(): void;
  selected: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        compact && styles.choiceCompact,
        balanced && styles.choiceBalanced,
        selected && styles.choiceSelected,
        pressed && styles.choicePressed,
      ]}
    >
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>
        {label}
      </Text>
      {detail ? (
        <Text style={[styles.choiceDetail, selected && styles.choiceTextSelected]}>
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}

function focusDetailsSummary(
  label: string,
  direction: Direction,
  linkKey: string,
  options: readonly FocusLinkOption[],
): string {
  const parts: string[] = [];
  const linked = findFocusLinkOption(options, linkKey);
  const trimmedLabel = label.trim();
  if (linked) {
    parts.push(t("routes.focus.linkedKindTaskTaskHabitLinkedTitle.6a836", { kindLabel: linked.kind === "task" ? t("routes.focus.task.7bb0d") : t("routes.focus.habit.cef8a"), title: linked.title }));
  }
  if (trimmedLabel && trimmedLabel !== linked?.title) parts.push(trimmedLabel);
  if (direction !== DIRECTIONS[0]) parts.push(directionLabel(direction, t));
  return parts.length > 0
    ? parts.join(" · ")
    : t("routes.focus.titleDirectionOrLinkedTaskHabit.6ac09");
}

function intentRelationshipLabel(
  intent: ActivityIntent,
  options: readonly FocusLinkOption[],
  state?: AppState,
): string {
  if (intent.linkedTaskId) {
    const title =
      state?.tasks.find((candidate) => candidate.id === intent.linkedTaskId)?.title ??
      findFocusLinkOption(options, focusLinkKey("task", intent.linkedTaskId))?.title;
    return title ? t("routes.focus.taskTitle.14b96", { title }) : t("routes.focus.taskCurrentlyUnavailable.e83e0");
  }
  if (intent.linkedHabitId) {
    const title =
      state?.habits.find((candidate) => candidate.id === intent.linkedHabitId)?.title ??
      findFocusLinkOption(options, focusLinkKey("habit", intent.linkedHabitId))?.title;
    return title ? t("routes.focus.habitTitle.dd7f6", { title }) : t("routes.focus.habitCurrentlyUnavailable.a405d");
  }
  return t("routes.focus.noLinkedItem.27c89");
}

function sessionRelationshipLabel(
  session: ActivitySession,
  state: AppState,
  options: readonly FocusLinkOption[],
): string {
  if (session.linkedIntentId) {
    const intent = state.activityIntents.find(
      (candidate) => candidate.id === session.linkedIntentId,
    );
    return intent
      ? t("routes.focus.firstMoveIntentMovetextIntentrelationshiplabelIntentOptions.af8fb", { moveText: intent.moveText, relationship: intentRelationshipLabel(intent, options, state) })
      : t("routes.focus.linkedFirstMoveRetained.48e45");
  }
  if (session.linkedTaskId) {
    const title =
      state.tasks.find((candidate) => candidate.id === session.linkedTaskId)?.title ??
      findFocusLinkOption(options, focusLinkKey("task", session.linkedTaskId))?.title;
    return title ? t("routes.focus.taskTitle.14b96", { title }) : t("routes.focus.linkedTaskCurrentlyUnavailable.fe0d3");
  }
  if (session.linkedHabitId) {
    const title =
      state.habits.find((candidate) => candidate.id === session.linkedHabitId)?.title ??
      findFocusLinkOption(options, focusLinkKey("habit", session.linkedHabitId))?.title;
    return title ? t("routes.focus.habitTitle.dd7f6", { title }) : t("routes.focus.linkedHabitCurrentlyUnavailable.eacb1");
  }
  return t("routes.focus.noLinkedItem.27c89");
}

function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  focusSafeArea: { backgroundColor: colors.background, flex: 1 },
  focusPageContent: {
    alignItems: "center",
    flex: 1,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  focusHistoryContent: { flexGrow: 1 },
  focusProtectedViewport: {
    alignItems: "center",
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  focusHistorySection: {
    alignSelf: "center",
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    maxWidth: 452,
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    width: "100%",
  },
  focusOverflowContent: {
    alignItems: "center",
    flexGrow: 1,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  focusPageTitle: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: "900",
    lineHeight: 28,
    textAlign: "center",
  },
  focusPageBody: {
    flex: 1,
    gap: spacing.md,
    marginTop: spacing.sm,
    maxWidth: 420,
    width: "100%",
  },
  focusPageBodyImmersive: { marginTop: 0 },
  alternateFocusSetup: { flex: 1, gap: spacing.sm },
  sessionReview: {
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    paddingBottom: spacing.md,
  },
  sessionReviewEditing: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  linkedResult: {
    flex: 1,
    gap: spacing.md,
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
  },
  linkedResultSummary: { gap: spacing.sm },
  linkedResultDuration: {
    color: colors.text,
    fontSize: 36,
    fontVariant: ["tabular-nums"],
    fontWeight: "900",
    letterSpacing: -0.5,
    lineHeight: 42,
  },
  linkedResultMove: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: "800",
    lineHeight: 24,
  },
  linkedResultMeta: {
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 20,
  },
  linkedResultActions: { gap: spacing.sm },
  linkedResultSecondaryActions: { flexDirection: "row", gap: spacing.sm },
  linkedResultSecondaryAction: { flex: 1 },
  reviewDuration: {
    color: colors.text,
    fontSize: 36,
    fontVariant: ["tabular-nums"],
    fontWeight: "900",
    letterSpacing: -0.5,
    lineHeight: 42,
  },
  reviewTitle: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: "800",
    lineHeight: 28,
  },
  reviewMeta: {
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 20,
  },
  editDetailsButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: touchTarget,
    paddingRight: spacing.md,
  },
  editDetailsText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: "800",
  },
  pendingFocus: {
    alignItems: "center",
    flex: 1,
    gap: 2,
    justifyContent: "space-between",
  },
  pendingFocusCopy: {
    alignItems: "center",
    gap: 2,
    paddingHorizontal: spacing.sm,
  },
  pendingFocusHero: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    width: "100%",
  },
  pendingMoveTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 22,
    maxWidth: 350,
    textAlign: "center",
  },
  nextMoveMeta: {
    color: colors.textMuted,
    fontSize: typography.small,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center",
  },
  pendingFocusActions: { alignSelf: "stretch", gap: spacing.xs },
  pendingAlternateAction: {
    alignItems: "center",
    alignSelf: "center",
    justifyContent: "center",
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
  },
  pendingAlternateText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: "800",
  },
  focusSetup: {
    flex: 1,
  },
  focusSetupMode: { flex: 1 },
  activeSessionCard: {
    alignItems: "center",
    alignSelf: "center",
    flex: 1,
    gap: spacing.xs,
    justifyContent: "space-between",
  },
  timerPresentation: {
    alignItems: "center",
    alignSelf: "center",
    flexShrink: 1,
    justifyContent: "center",
    position: "relative",
  },
  focusSleepingKitten: {
    alignSelf: "center",
    aspectRatio: 160 / 110,
    marginTop: -48,
    width: 256,
  },
  activeSessionInfo: {
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    width: "100%",
  },
  firstMoveEyebrow: {
    color: colors.primary,
    fontSize: typography.label,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  activeSessionTitle: {
    color: "#4A2F21",
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 22,
    maxWidth: 350,
    textAlign: "center",
    width: "100%",
  },
  activeSessionMeta: {
    color: "#7A6354",
    fontSize: typography.small,
    fontWeight: "700",
    textAlign: "center",
  },
  focusActions: { alignSelf: "stretch", gap: spacing.sm },
  focusPrimaryButton: {
    alignItems: "center",
    backgroundColor: "#8B5A35",
    borderRadius: radii.sm,
    justifyContent: "center",
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  focusPrimaryButtonPressed: { backgroundColor: "#70452B" },
  focusPrimaryButtonText: {
    color: "#FFF9F0",
    fontSize: typography.body,
    fontWeight: "800",
  },
  focusSecondaryButton: {
    alignItems: "center",
    backgroundColor: "#FFFCF6",
    borderColor: "#CFAF8D",
    borderRadius: radii.sm,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  focusSecondaryButtonPressed: { backgroundColor: "#F6EBDD" },
  focusSecondaryButtonText: {
    color: "#5C3B29",
    fontSize: typography.body,
    fontWeight: "800",
  },
  focusCancelButton: {
    alignItems: "center",
    alignSelf: "center",
    justifyContent: "center",
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
  },
  focusCancelButtonPressed: { opacity: 0.65 },
  focusCancelButtonText: {
    color: "#7A6354",
    fontSize: typography.small,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  focusActionDisabled: { opacity: 0.55 },
  idleFocusHero: {
    alignItems: "center",
    alignSelf: "center",
    flex: 1,
    gap: spacing.xs,
    justifyContent: "center",
    width: "100%",
  },
  idleRingStage: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  focusStartButton: { maxWidth: 320, width: "100%" },
  modeSelector: {
    alignSelf: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.pill,
    flexDirection: "row",
    gap: spacing.xs,
    maxWidth: 360,
    padding: spacing.xs,
    width: "100%",
  },
  modeOption: {
    alignItems: "center",
    borderRadius: radii.pill,
    flex: 1,
    justifyContent: "center",
    minHeight: touchTarget,
    paddingHorizontal: spacing.sm,
  },
  modeOptionSelected: { backgroundColor: colors.primary },
  modeOptionText: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: "800",
  },
  modeOptionTextSelected: { color: "#FFFFFF" },
  hiddenSetup: { display: "none" },
  setupContent: { flex: 1, gap: spacing.xs },
  secondaryConfiguration: {
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexShrink: 1,
  },
  configurationScroller: { flexShrink: 1, maxHeight: 260 },
  customizePanel: { gap: spacing.sm, paddingBottom: spacing.md },
  configurationLabel: {
    color: colors.textMuted,
    fontSize: typography.label,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: spacing.xs,
    textTransform: "uppercase",
  },
  durationChoices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  customDurationPanel: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    gap: spacing.sm,
    padding: spacing.md,
  },
  detailsDisclosure: {
    gap: spacing.md,
  },
  disclosureButton: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
    minHeight: touchTarget,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  disclosureCopy: { flex: 1, gap: 2 },
  disclosureLabel: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: "800",
  },
  disclosureSummary: {
    color: colors.textMuted,
    fontSize: typography.label,
    lineHeight: 17,
  },
  disclosureIcon: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: "800",
  },
  detailsPanel: { gap: spacing.sm },
  inputLabel: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: "800",
    marginTop: spacing.xs,
  },
  textInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: typography.body,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  minutesInput: { maxWidth: 160 },
  choiceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  choiceList: { gap: spacing.sm },
  choice: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: touchTarget,
    minWidth: 72,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  choiceCompact: {
    alignItems: "center",
    borderRadius: radii.pill,
    minWidth: 52,
    paddingHorizontal: spacing.sm,
  },
  choiceBalanced: { flexBasis: "29%", flexGrow: 1 },
  choiceSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  choicePressed: { opacity: 0.8 },
  choiceText: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: "800",
  },
  choiceDetail: {
    color: colors.textMuted,
    fontSize: typography.label,
    marginTop: spacing.xs,
  },
  choiceTextSelected: { color: "#FFFFFF" },
  validationText: {
    color: colors.danger,
    fontSize: typography.small,
    fontWeight: "700",
  },
  retainedRelationship: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
});
