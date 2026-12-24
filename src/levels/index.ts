import type { LevelData } from '../game/level/schema';
import { validateLevel } from '../game/level/validate';
import type { World } from '../game/rules/unlock';
import l01 from './w1-01.json';
import l02 from './w1-02.json';
import l03 from './w1-03.json';
import l04 from './w1-04.json';
import l05 from './w1-05.json';
import l06 from './w1-06.json';
import l07 from './w1-07.json';
import l08 from './w1-08.json';
import l09 from './w1-09.json';
import l10 from './w1-10.json';
import m01 from './w2-01.json';
import m02 from './w2-02.json';
import m03 from './w2-03.json';
import m04 from './w2-04.json';
import m05 from './w2-05.json';
import m06 from './w2-06.json';
import m07 from './w2-07.json';
import m08 from './w2-08.json';
import m09 from './w2-09.json';
import m10 from './w2-10.json';
import lab01 from './lab/lab-01.json';
import lab02 from './lab/lab-02.json';
import lab03 from './lab/lab-03.json';
import lab04 from './lab/lab-04.json';
import lab05 from './lab/lab-05.json';
import lab06 from './lab/lab-06.json';
import lab07 from './lab/lab-07.json';
import lab08 from './lab/lab-08.json';
import lab09 from './lab/lab-09.json';
import lab10 from './lab/lab-10.json';


function checked(data: unknown): LevelData {
  const r = validateLevel(data);
  if (!r.ok) throw new Error(`Invalid built-in level: ${r.errors.map((e) => `${e.path}: ${e.message}`).join('; ')}`);
  return r.level;
}

export const WORLD1: LevelData[] = [l01, l02, l03, l04, l05, l06, l07, l08, l09, l10].map(checked);
export const WORLD2: LevelData[] = [m01, m02, m03, m04, m05, m06, m07, m08, m09, m10].map(checked);

/** World 3 is filled by Plan 5. */
export const WORLDS: World[] = [
  { id: 'w1', levels: WORLD1 },
  { id: 'w2', levels: WORLD2 },
  { id: 'w3', levels: [] },
];

/** One small level per mechanic, opened with `?lab` (filled in Task 12). */
export const LAB: LevelData[] = [lab01, lab02, lab03, lab04, lab05, lab06, lab07, lab08, lab09, lab10].map(checked);
