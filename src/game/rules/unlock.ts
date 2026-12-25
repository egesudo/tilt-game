import type { LevelData } from '../level/schema';
import type { Progress } from '../store/progress';

export interface World {
  id: 'w1' | 'w2' | 'w3' | 'w4';
  levels: LevelData[];
  /** Open from the start, whatever came before (Parkur). */
  open?: true;
}

const finished = (p: Progress, id: string) => p.levels[id] !== undefined;

/** World 1 and any `open` world are always open; any other opens once every level of the world before it is finished. */
export function isWorldUnlocked(worlds: readonly World[], worldIndex: number, p: Progress): boolean {
  if (worldIndex <= 0 || worlds[worldIndex]?.open) return true;
  return worlds[worldIndex - 1].levels.every((l) => finished(p, l.id));
}

/** A world's first level opens with the world; each later one when the one before it is finished. */
export function isLevelUnlocked(worlds: readonly World[], worldIndex: number, levelIndex: number, p: Progress): boolean {
  if (!isWorldUnlocked(worlds, worldIndex, p)) return false;
  if (levelIndex <= 0) return true;
  return finished(p, worlds[worldIndex].levels[levelIndex - 1].id);
}

/** Stars never gate a level; they only open places (src/game/places/places.ts) to play in. */
export function totalStars(p: Progress): number {
  return Object.values(p.levels).reduce((n, r) => n + r.stars, 0);
}
