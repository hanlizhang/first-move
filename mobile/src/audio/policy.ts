import type { ActivitySession } from "../domain/models.ts";
import { remainingMs } from "../domain/sessions.ts";

export interface SoundPreferences {
  celebrationMeow: boolean;
  focusPurring: boolean;
  purringVolume: number;
}

export const DEFAULT_SOUND_PREFERENCES: Readonly<SoundPreferences> = Object.freeze({
  celebrationMeow: false,
  focusPurring: false,
  purringVolume: 0.25,
});

export function parseSoundPreferences(raw: string | null): SoundPreferences {
  if (raw === null) return { ...DEFAULT_SOUND_PREFERENCES };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return { ...DEFAULT_SOUND_PREFERENCES };
    }
    const value = parsed as Record<string, unknown>;
    return {
      celebrationMeow: typeof value.celebrationMeow === "boolean"
        ? value.celebrationMeow
        : DEFAULT_SOUND_PREFERENCES.celebrationMeow,
      focusPurring: typeof value.focusPurring === "boolean"
        ? value.focusPurring
        : DEFAULT_SOUND_PREFERENCES.focusPurring,
      purringVolume: typeof value.purringVolume === "number" && Number.isFinite(value.purringVolume)
        ? Math.min(1, Math.max(0, value.purringVolume))
        : DEFAULT_SOUND_PREFERENCES.purringVolume,
    };
  } catch {
    return { ...DEFAULT_SOUND_PREFERENCES };
  }
}

/** A restored countdown may still say "running" after its deadline has passed. */
export function isFocusPurringEligible(
  session: ActivitySession | undefined,
  nowMs: number,
): boolean {
  if (!session || session.status !== "running" || !Number.isFinite(nowMs)) {
    return false;
  }
  if (session.mode === "stopwatch") return true;
  return session.mode === "countdown" && (remainingMs(session, nowMs) ?? 0) > 0;
}

/** Cloud refreshes can clone sessions without changing their playback state. */
export function sameFocusPlaybackSession(a?: ActivitySession, b?: ActivitySession): boolean {
  if (!a || !b) return a === b;
  return a.id === b.id && a.status === b.status && a.mode === b.mode
    && a.startedAt === b.startedAt && a.lastResumedAt === b.lastResumedAt
    && a.accumulatedElapsedMs === b.accumulatedElapsedMs
    && a.actualElapsedMs === b.actualElapsedMs
    && a.targetDurationMinutes === b.targetDurationMinutes;
}

/**
 * Consume presentation identities even when sound is disabled or unavailable.
 * Returning to a visible celebration or loading settings must not replay it.
 * This is transient UI state; the celebration queue owns logical event deduplication.
 */
export function createCelebrationSoundGate() {
  const seen = new Set<string>();
  const recentPresentationLimit = 64;

  return {
    consume(key: string | undefined, enabled: boolean): boolean {
      if (!key || seen.has(key)) return false;
      seen.add(key);
      if (seen.size > recentPresentationLimit) {
        const oldest = seen.values().next().value;
        if (oldest !== undefined) seen.delete(oldest);
      }
      return enabled;
    },
  };
}
