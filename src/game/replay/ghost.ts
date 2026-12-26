/** Recordings are sampled at a fixed rate and interpolated on playback (spec §5.7). */
export const GHOST_HZ = 30;

export interface GhostBallPose {
  p: [number, number, number];
  q: [number, number, number, number];
}

export interface GhostSample {
  tilt: [number, number];
  /** In `Ghost.ballIds` order. */
  balls: GhostBallPose[];
  /** Race tapes: every ball is hidden here (between a rival's mistake and its next attempt). */
  gone?: true;
}

/** A position recording of one won run; never an input replay, so it does not depend on physics determinism. */
export interface Ghost {
  levelId: string;
  /** `levelKey(level)` at record time: a changed level layout invalidates the ghost. */
  levelKey: string;
  /** `sim.timeMs` of the win. */
  durationMs: number;
  ballIds: string[];
  /** In `ballIds` order; null for a ball that was never captured. */
  capturedAtMs: (number | null)[];
  /**
   * Board clock (ms since the level started or restarted; movers and spinners run on it) at the
   * moment play time 0 began. Lets a solution ghost stay in step with moving obstacles.
   */
  startClockMs?: number;
  /** `samples[i]` is the state at `i * 1000 / GHOST_HZ` ms of play. */
  samples: GhostSample[];
}
