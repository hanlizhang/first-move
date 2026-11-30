export interface OneShotPlayer {
  muted: boolean;
  volume: number;
  pause(): void;
  seekTo(seconds: number): Promise<void>;
  play(): void;
}

/** Invalidate a pending seek when the popup closes or the app leaves foreground. */
export function createOneShotPlayback(player: OneShotPlayer, onError: () => void) {
  let generation = 0;
  let requested = false;
  const stop = () => {
    generation += 1;
    requested = false;
    // Expo may retain a native auto-resume flag after pause. Keep stale resumes silent.
    try { player.muted = true; } catch { onError(); }
    try { player.pause(); } catch { onError(); }
  };
  return {
    stop,
    reconcile(eligible: boolean, finished: boolean) {
      if (!requested || !eligible || finished) stop();
    },
    async play() {
      stop();
      const request = generation;
      requested = true;
      try {
        await player.seekTo(0);
        if (request === generation) {
          player.volume = 0.45;
          player.muted = false;
          player.play();
        }
      } catch {
        if (request === generation) { stop(); onError(); }
      }
    },
  };
}

export interface LoopPlayer {
  muted: boolean;
  volume: number;
  loop: boolean;
  play(): void;
  pause(): void;
}

/** An imperative native handle, kept outside React's render state. */
export function createLoopPlayback(player: LoopPlayer, onError: () => void) {
  const stop = () => {
    try { player.muted = true; } catch { onError(); }
    try { player.pause(); } catch { onError(); }
  };
  return {
    stop,
    start(volume: number) {
      try {
        player.loop = true;
        player.volume = volume;
        player.muted = false;
        player.play();
      } catch { stop(); onError(); }
    },
  };
}
