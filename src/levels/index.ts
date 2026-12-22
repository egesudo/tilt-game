import type { LevelData } from '../game/level/schema';
import { validateLevel } from '../game/level/validate';
import type { World } from '../game/rules/unlock';
import l01 from './w1-01.json';
import l02 from './w1-02.json';
import l03 from './w1-03.json';

function checked(data: unknown): LevelData {
  const r = validateLevel(data);
  if (!r.ok) throw new Error(`Invalid built-in level: ${r.errors.map((e) => `${e.path}: ${e.message}`).join('; ')}`);
  return r.level;
}

export const WORLD1: LevelData[] = [l01, l02, l03].map(checked);

/** Worlds 2 and 3 are filled by Plan 5. */
export const WORLDS: World[] = [
  { id: 'w1', levels: WORLD1 },
  { id: 'w2', levels: [] },
  { id: 'w3', levels: [] },
];

/** One small level per mechanic, opened with `?lab` (filled in Task 12). */
export const LAB: LevelData[] = [];
