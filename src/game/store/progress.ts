export interface LevelRecord {
  stars: 1 | 2 | 3;
  bestTimeMs: number;
  bestMoves: number;
}

export interface Progress {
  v: 1;
  levels: Record<string, LevelRecord>;
}

const KEY = 'tilt.progress.v1';

export function emptyProgress(): Progress {
  return { v: 1, levels: {} };
}

/** Keeps the best of each field on its own; never mutates `p`. */
export function recordResult(
  p: Progress,
  levelId: string,
  r: { timeMs: number; moves: number; stars: 1 | 2 | 3 },
): { progress: Progress; improved: { stars: boolean; time: boolean; moves: boolean } } {
  const old = p.levels[levelId];
  const improved = {
    stars: !old || r.stars > old.stars,
    time: !old || r.timeMs < old.bestTimeMs,
    moves: !old || r.moves < old.bestMoves,
  };
  const rec: LevelRecord = {
    stars: improved.stars ? r.stars : old!.stars,
    bestTimeMs: improved.time ? r.timeMs : old!.bestTimeMs,
    bestMoves: improved.moves ? r.moves : old!.bestMoves,
  };
  return { progress: { v: 1, levels: { ...p.levels, [levelId]: rec } }, improved };
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Bad or foreign data never breaks the game: invalid records are dropped. */
export function loadProgress(storage: Storage): Progress {
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(KEY) ?? 'null');
  } catch {
    return emptyProgress();
  }
  if (typeof raw !== 'object' || raw === null) return emptyProgress();
  const o = raw as { v?: unknown; levels?: unknown };
  if (o.v !== 1 || typeof o.levels !== 'object' || o.levels === null || Array.isArray(o.levels)) return emptyProgress();
  const levels: Record<string, LevelRecord> = {};
  for (const [id, rec] of Object.entries(o.levels as Record<string, unknown>)) {
    if (typeof rec !== 'object' || rec === null) continue;
    const r = rec as Record<string, unknown>;
    if ((r.stars === 1 || r.stars === 2 || r.stars === 3) && isCount(r.bestTimeMs) && isCount(r.bestMoves)) {
      levels[id] = { stars: r.stars, bestTimeMs: r.bestTimeMs, bestMoves: r.bestMoves };
    }
  }
  return { v: 1, levels };
}

export function saveProgress(storage: Storage, p: Progress): void {
  try {
    storage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage full or blocked (private mode): progress just is not kept.
  }
}
