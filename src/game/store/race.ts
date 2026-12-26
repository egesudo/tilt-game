import { DIFFICULTIES, type Difficulty } from '../race/types';

/** Race trophies: the hardest difficulty won per level, and the last difficulty picked. */
export interface RaceState {
  v: 1;
  best: Record<string, Difficulty>;
  last: Difficulty;
}

const KEY = 'tilt.race.v1';
const rank = (d: Difficulty) => DIFFICULTIES.indexOf(d);
const isDifficulty = (v: unknown): v is Difficulty => typeof v === 'string' && (DIFFICULTIES as readonly string[]).includes(v);

export function emptyRace(): RaceState {
  return { v: 1, best: {}, last: 'easy' };
}

/** Bad or foreign data never breaks the game: bad entries are dropped. */
export function loadRace(storage: Storage): RaceState {
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(KEY) ?? 'null');
  } catch {
    return emptyRace();
  }
  if (typeof raw !== 'object' || raw === null) return emptyRace();
  const o = raw as { v?: unknown; best?: unknown; last?: unknown };
  if (o.v !== 1) return emptyRace();
  const best: Record<string, Difficulty> = {};
  if (typeof o.best === 'object' && o.best !== null) {
    for (const [id, d] of Object.entries(o.best)) if (isDifficulty(d)) best[id] = d;
  }
  return { v: 1, best, last: isDifficulty(o.last) ? o.last : 'easy' };
}

export function saveRace(storage: Storage, s: RaceState): void {
  try {
    storage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked: trophies just are not kept.
  }
}

/** A win raises the level's trophy, never lowers it; never mutates `s`. */
export function recordRaceWin(s: RaceState, levelId: string, d: Difficulty): { state: RaceState; raised: boolean } {
  const old = s.best[levelId];
  if (old !== undefined && rank(old) >= rank(d)) return { state: s, raised: false };
  return { state: { ...s, best: { ...s.best, [levelId]: d } }, raised: true };
}

export function withLast(s: RaceState, d: Difficulty): RaceState {
  return { ...s, last: d };
}
