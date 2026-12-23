/** [startMs, x, y] keyframes; each input is held until the next keyframe. */
export type Keyframes = [number, number, number][];

/** A designer solution: produced and checked by the solving bot (`npm run solve`). */
export interface SolutionEntry {
  keys: Keyframes;
  timeMs: number;
  moves: number;
  /** Base64 of `encodeGhost(recording of keys)`. */
  ghost: string;
}

export type Solutions = Record<string, SolutionEntry>;

let cache: Promise<Solutions> | null = null;

/** Loaded on demand (first "Nasıl yapılır?"), so it stays out of the level start-up path. */
export function loadSolutions(): Promise<Solutions> {
  cache ??= import('./solutions.json').then((m) => m.default as unknown as Solutions);
  return cache;
}
