import type { LevelData } from '../game/level/schema';
import { validateLevel } from '../game/level/validate';
import l01 from './w1-01.json';
import l02 from './w1-02.json';
import l03 from './w1-03.json';

function checked(data: unknown): LevelData {
  const r = validateLevel(data);
  if (!r.ok) throw new Error(`Invalid built-in level: ${r.errors.map((e) => `${e.path}: ${e.message}`).join('; ')}`);
  return r.level;
}

export const WORLD1: LevelData[] = [l01, l02, l03].map(checked);
