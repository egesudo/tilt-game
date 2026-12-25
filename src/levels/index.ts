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
import n01 from './w3-01.json';
import n02 from './w3-02.json';
import n03 from './w3-03.json';
import n04 from './w3-04.json';
import n05 from './w3-05.json';
import n06 from './w3-06.json';
import n07 from './w3-07.json';
import n08 from './w3-08.json';
import n09 from './w3-09.json';
import n10 from './w3-10.json';
import k01 from './w4-01.json';
import k02 from './w4-02.json';
import k03 from './w4-03.json';
import k04 from './w4-04.json';
import k05 from './w4-05.json';
import k06 from './w4-06.json';
import k07 from './w4-07.json';
import k08 from './w4-08.json';
import k09 from './w4-09.json';
import k10 from './w4-10.json';
import q01 from './w5-01.json';
import q02 from './w5-02.json';
import q03 from './w5-03.json';
import q04 from './w5-04.json';
import q05 from './w5-05.json';
import q06 from './w5-06.json';
import q07 from './w5-07.json';
import q08 from './w5-08.json';
import q09 from './w5-09.json';
import q10 from './w5-10.json';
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
export const WORLD3: LevelData[] = [n01, n02, n03, n04, n05, n06, n07, n08, n09, n10].map(checked);
/** Parkur: a floating path with no rails, open from the start. */
export const WORLD4: LevelData[] = [k01, k02, k03, k04, k05, k06, k07, k08, k09, k10].map(checked);
export const WORLD5: LevelData[] = [q01, q02, q03, q04, q05, q06, q07, q08, q09, q10].map(checked);

export const WORLDS: World[] = [
  { id: 'w1', levels: WORLD1 },
  { id: 'w2', levels: WORLD2 },
  { id: 'w3', levels: WORLD3 },
  { id: 'w4', levels: WORLD4, open: true },
  { id: 'w5', levels: WORLD5 },
];

/** One small level per mechanic, opened with `?lab` (filled in Task 12). */
export const LAB: LevelData[] = [lab01, lab02, lab03, lab04, lab05, lab06, lab07, lab08, lab09, lab10].map(checked);
