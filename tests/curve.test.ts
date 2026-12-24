import { expect, test } from 'vitest';
import type { LevelData } from '../src/game/level/schema';
import type { World } from '../src/game/rules/unlock';
import { curveProblems, roleOf } from '../src/levels/curve';
import { WORLDS } from '../src/levels';
import solutions from '../src/levels/solutions.json';
import type { SolutionEntry, Solutions } from '../src/levels/solutions';
import { suggestPar } from '../solver/solve';

const SOL = solutions as unknown as Solutions;

test('roles follow the rule', () => {
  expect([0, 1, 2].map((i) => roleOf(0, i))).toEqual(['tutorial', 'tutorial', 'tutorial']);
  expect(roleOf(0, 4)).toBe('peak');
  expect(roleOf(0, 5)).toBe('breather');
  expect(roleOf(1, 0)).toBe('breather');
  expect(roleOf(2, 9)).toBe('peak');
  expect(roleOf(1, 3)).toBe('normal');
});

const lv = (id: string) => ({ id }) as LevelData;
const entry = (tolerance: number | undefined, timeMs = 5000): SolutionEntry => ({ keys: [], timeMs, moves: 1, ghost: '', tolerance });
/** World 2 (index 1): 2-1 breather, 2-2…2-4 normal, 2-5 peak, 2-6 breather. */
function fake(t: Record<string, SolutionEntry>): { worlds: World[]; sols: Solutions } {
  const ids = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'];
  const base: Solutions = { a1: entry(0.9), a2: entry(0.6), a3: entry(0.5), a4: entry(0.5), a5: entry(0.2), a6: entry(0.8) };
  return { worlds: [{ id: 'w1', levels: [] }, { id: 'w2', levels: ids.map(lv) }, { id: 'w3', levels: [] }], sols: { ...base, ...t } };
}
const problems = (t: Record<string, SolutionEntry>) => {
  const f = fake(t);
  return curveProblems(f.worlds, f.sols);
};

test('curveProblems flags each broken rule', () => {
  expect(problems({})).toEqual([]);
  for (const [id, e] of [
    ['a2', entry(0.2)],
    ['a5', entry(0.5)],
    ['a1', entry(0.5)],
    ['a3', entry(0.5, 13_000)],
    ['a4', entry(undefined)],
  ] as const) {
    const p = problems({ [id]: e });
    expect(p.length, `${id}: ${p.join(' | ')}`).toBeGreaterThanOrEqual(1);
    expect(p.every((l) => l.includes(id) || l.includes('a5'))).toBe(true);
  }
  expect(problems({ a3: entry(0.15), a4: entry(0.12) }).some((l) => l.includes('a5'))).toBe(true);
  expect(problems({ a6: entry(0.3) }).some((l) => l.includes('a6'))).toBe(true);
  const f = fake({});
  delete f.sols.a3;
  expect(curveProblems(f.worlds, f.sols).some((l) => l.includes('a3'))).toBe(true);
});

test('the shipped worlds meet the curve', () => {
  expect(curveProblems(WORLDS, SOL)).toEqual([]);
});

test('every world level has a stored solution with a tolerance', () => {
  for (const w of WORLDS) for (const l of w.levels) expect(SOL[l.id]?.tolerance, l.id).toBeTypeOf('number');
});

test('every world level has a par no tighter than the bot rule', () => {
  for (const w of WORLDS)
    for (const l of w.levels) {
      const s = suggestPar(SOL[l.id].timeMs, SOL[l.id].moves);
      expect(l.par?.timeSec, l.id).toBeGreaterThanOrEqual(s.timeSec);
      expect(l.par?.moves, l.id).toBeGreaterThanOrEqual(s.moves);
    }
});
