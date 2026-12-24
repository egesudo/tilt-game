/** [startMs, x, y] keyframes; each input is held until the next keyframe. */
export type Keyframes = [number, number, number][];

/** A designer solution: produced and checked by the solving bot (`npm run solve`). */
export interface SolutionEntry {
  keys: Keyframes;
  timeMs: number;
  moves: number;
  /** Base64 of `encodeGhost(recording of keys)`. */
  ghost: string;
  /** World levels: share of 50 human-like perturbed replays that still win (`npm run solve`). */
  tolerance?: number;
}

export type Solutions = Record<string, SolutionEntry>;

/** Caches a successful load; a failed one (flaky network, a redeploy) is retried on the next call. */
export function solutionsLoader(load: () => Promise<Solutions>): () => Promise<Solutions> {
  let cache: Promise<Solutions> | null = null;
  return () => {
    if (!cache) {
      const p = load();
      cache = p;
      p.catch(() => {
        if (cache === p) cache = null;
      });
    }
    return cache;
  };
}

/** Loaded on demand (after repeated failures), so it stays out of the level start-up path. */
export const loadSolutions = solutionsLoader(() => import('./solutions.json').then((m) => m.default as unknown as Solutions));
