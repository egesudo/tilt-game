import { beforeAll, describe, expect, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { WORLD1 } from '../src/levels';
import { inputAt, playKeys, searchSolution, suggestPar } from '../solver/solve';
import { solutionsLoader } from '../src/levels/solutions';

beforeAll(() => initPhysics());

describe('solver', () => {
  test('inputAt holds a keyframe until the next one', () => {
    const keys: [number, number, number][] = [[0, 0, 1], [500, -0.6, 0], [900, 0, 0]];
    expect(inputAt(keys, 0)).toEqual({ x: 0, y: 1, engaged: true });
    expect(inputAt(keys, 499)).toEqual({ x: 0, y: 1, engaged: true });
    expect(inputAt(keys, 500)).toEqual({ x: -0.6, y: 0, engaged: true });
    expect(inputAt(keys, 5000)).toEqual({ x: 0, y: 0, engaged: false });
  });

  test('searchSolution is reproducible', () => {
    const a = searchSolution(WORLD1[0], { seed: 7, tries: 40 });
    const b = searchSolution(WORLD1[0], { seed: 7, tries: 40 });
    expect(a).toEqual(b);
  }, 20_000); // two full searches: over 5 s on a busy CI runner

  test('searchSolution finds a win on w1-01 with no start', () => {
    const s = searchSolution(WORLD1[0], { seed: 1, tries: 40 });
    expect(s).not.toBeNull();
    expect(playKeys(WORLD1[0], s!.keys).result).toBe('won');
  }, 20_000);

  test('suggestPar applies the plan 2 rule', () => {
    expect(suggestPar(2600, 2)).toEqual({ timeSec: 4, moves: 3 });
  });
});

describe('loading solutions', () => {
  test('a failed load is retried next time; a good one is kept', async () => {
    let calls = 0;
    const load = solutionsLoader(async () => {
      calls++;
      if (calls === 1) throw new Error('network');
      return {};
    });
    await expect(load()).rejects.toThrow('network');
    await expect(load()).resolves.toEqual({});
    await load();
    expect(calls).toBe(2);
  });
});
