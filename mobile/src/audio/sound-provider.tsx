import AsyncStorage from "@react-native-async-storage/async-storage";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState as NativeAppState } from "react-native";

import type { ActivitySession } from "../domain/models.ts";
import { createLoopPlayback, createOneShotPlayback } from "./playback.ts";
import { createCelebrationSoundGate, DEFAULT_SOUND_PREFERENCES, isFocusPurringEligible, parseSoundPreferences, sameFocusPlaybackSession, type SoundPreferences } from "./policy.ts";

const STORAGE_KEY = "firstmove:device-sound-preferences:v1";

interface SoundContextValue {
  preferences: SoundPreferences;
  loaded: boolean;
  message?: string;
  changePreferences(patch: Partial<SoundPreferences>): void;
  presentCelebration(key?: string): void;
  stopCelebration(): void;
  setFocusSession(session?: ActivitySession): void;
}

const SoundContext = createContext<SoundContextValue | undefined>(undefined);

export function SoundProvider({ children }: { children: ReactNode }) {
  const meow = useAudioPlayer(require("../../assets/audio/celebration-meow.mp3"));
  const purr = useAudioPlayer(require("../../assets/audio/focus-purr.wav"));
  const meowStatus = useAudioPlayerStatus(meow);
  const purrStatus = useAudioPlayerStatus(purr);
  const [preferences, setPreferences] = useState<SoundPreferences>({ ...DEFAULT_SOUND_PREFERENCES });
  const preferencesRef = useRef(preferences);
  const [loaded, setLoaded] = useState(false);
  const [modeReady, setModeReady] = useState(false);
  const [foreground, setForeground] = useState(NativeAppState.currentState === "active");
  const foregroundRef = useRef(foreground);
  const [focusSession, updateFocusSession] = useState<ActivitySession>();
  const setFocusSession = useCallback((session?: ActivitySession) => {
    updateFocusSession((current) => sameFocusPlaybackSession(current, session) ? current : session);
  }, []);
  const [storageError, setStorageError] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const writes = useRef(Promise.resolve());
  const alive = useRef(true);
  const [gate] = useState(createCelebrationSoundGate);
  const reportPlaybackError = useCallback(() => {
    setPlaybackError(true);
  }, []);
  const oneShot = useMemo(() => createOneShotPlayback(meow, reportPlaybackError), [meow, reportPlaybackError]);
  const loop = useMemo(() => createLoopPlayback(purr, reportPlaybackError), [purr, reportPlaybackError]);

  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    void AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (cancelled) return;
      const saved = parseSoundPreferences(raw);
      preferencesRef.current = saved;
      setPreferences(saved);
      setLoaded(true);
    }).catch(() => {
      if (!cancelled) { setStorageError(true); setLoaded(true); }
    });
    // Playback only: no recording permission and no background audio capability.
    void setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: false,
      shouldPlayInBackground: false,
      interruptionMode: "mixWithOthers",
    }).then(() => {
      if (!cancelled) setModeReady(true);
    }).catch(reportPlaybackError);
    return () => { cancelled = true; alive.current = false; };
  }, [reportPlaybackError]);

  useEffect(() => {
    const stopAll = () => {
      oneShot.stop();
      loop.stop();
    };
    const subscription = NativeAppState.addEventListener("change", (state) => {
      const active = state === "active";
      foregroundRef.current = active;
      // Clear old one-shots on both sides of the transition; only Focus may resume.
      oneShot.stop();
      if (!active) loop.stop();
      setForeground(active);
    });
    return () => { subscription.remove(); stopAll(); };
  }, [oneShot, loop]);

  const changePreferences = useCallback((patch: Partial<SoundPreferences>) => {
    if (!loaded) return;
    const next = parseSoundPreferences(JSON.stringify({ ...preferencesRef.current, ...patch }));
    preferencesRef.current = next;
    setPreferences(next);
    // Disable immediately, including any seek still waiting on the native player.
    if (!next.celebrationMeow) oneShot.stop();
    if (!next.focusPurring) {
      loop.stop();
    }
    writes.current = writes.current.then(() => AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)))
      .then(() => { if (alive.current) setStorageError(false); })
      .catch(() => { if (alive.current) setStorageError(true); });
  }, [loaded, oneShot, loop]);

  const presentCelebration = useCallback((key?: string) => {
    const enabled = loaded && modeReady && meowStatus.isLoaded && foregroundRef.current
      && preferencesRef.current.celebrationMeow;
    if (!gate.consume(key, enabled)) return;
    void oneShot.play();
  }, [gate, loaded, modeReady, meowStatus.isLoaded, oneShot]);

  useEffect(() => {
    oneShot.reconcile(loaded && modeReady && foreground && preferences.celebrationMeow, meowStatus.didJustFinish);
  }, [oneShot, loaded, modeReady, foreground, preferences.celebrationMeow, meowStatus.playing, meowStatus.didJustFinish]);

  useEffect(() => {
    // Check the timestamp directly, including immediately after returning to the app.
    // Never depend on a stale "running" flag or mutate the Focus/reward engine here.
    let started = false;
    const sync = () => {
      const eligible = loaded && modeReady && purrStatus.isLoaded && foregroundRef.current
        && preferences.focusPurring && isFocusPurringEligible(focusSession, Date.now());
      if (eligible && !started) {
        // Start once per user/session/foreground transition. A native interruption
        // (for example unplugging headphones) must not be undone by this poll.
        started = true;
        loop.start(preferences.purringVolume);
      } else if (!eligible) loop.stop();
    };
    sync();
    const interval = foreground && preferences.focusPurring && focusSession?.status === "running"
      ? setInterval(sync, 250) : undefined;
    return () => {
      clearInterval(interval);
      loop.stop();
    };
  }, [loaded, modeReady, purrStatus.isLoaded, foreground, focusSession, preferences.focusPurring, preferences.purringVolume, loop]);

  useEffect(() => {
    // Native interruption recovery must not restart an expired or disabled session.
    if (purrStatus.playing && !(loaded && modeReady && foreground && preferences.focusPurring
      && isFocusPurringEligible(focusSession, Date.now()))) loop.stop();
  }, [purrStatus.playing, loaded, modeReady, foreground, preferences.focusPurring, focusSession, loop]);

  const value = useMemo<SoundContextValue>(() => ({
    preferences, loaded, changePreferences, presentCelebration,
    stopCelebration: oneShot.stop, setFocusSession,
    message: playbackError
      ? "Sound is unavailable right now. Your timer and progress still work normally."
      : storageError ? "Sound choices could not be saved. They may reset when you reopen the app." : undefined,
  }), [preferences, loaded, changePreferences, presentCelebration, oneShot, setFocusSession, playbackError, storageError]);

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSounds(): SoundContextValue {
  const value = useContext(SoundContext);
  if (!value) throw new Error("useSounds must be used inside SoundProvider.");
  return value;
}
