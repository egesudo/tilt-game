import type { LevelData } from '../src/game/level/schema';
import type { World } from '../src/game/rules/unlock';
import { emptyProgress, recordResult, type Progress } from '../src/game/store/progress';
import type { ShellCtx } from '../src/ui/router';
import { LAB, WORLDS } from '../src/levels';

const stub = (id: string) => ({ id, name: { tr: id, en: id } }) as unknown as LevelData;
/** Three small worlds of two levels each. */
export const FAKE: World[] = [
  { id: 'w1', levels: [stub('a1'), stub('a2')] },
  { id: 'w2', levels: [stub('b1'), stub('b2')] },
  { id: 'w3', levels: [stub('c1'), stub('c2')] },
];

export function done(p: Progress, ...ids: [string, 1 | 2 | 3][]): Progress {
  for (const [id, stars] of ids) p = recordResult(p, id, { timeMs: 3000, moves: 1, stars }).progress;
  return p;
}

export const real = (progress: Progress = emptyProgress()): ShellCtx => ({ worlds: WORLDS, progress, lab: false });
export const fake = (progress: Progress = emptyProgress()): ShellCtx => ({ worlds: FAKE, progress, lab: false });
export const lab = (): ShellCtx => ({ worlds: [{ id: 'w1', levels: LAB }], progress: emptyProgress(), lab: true });
