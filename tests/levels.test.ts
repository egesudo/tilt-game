import { beforeAll, describe, expect, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { Simulation } from '../src/game/sim/simulation';
import { WORLD1 } from '../src/levels';
import { SOLUTIONS } from './levels/solutions';
import type { TiltInput } from '../src/game/types';

beforeAll(() => initPhysics());

function inputAt(keys: [number, number, number][], ms: number): TiltInput {
  let cur: [number, number, number] = [0, 0, 0];
  for (const k of keys) if (k[0] <= ms) cur = k;
  return { x: cur[1], y: cur[2], engaged: cur[1] !== 0 || cur[2] !== 0 };
}

function play(levelIndex: number, keys: [number, number, number][], maxSec: number) {
  const sim = new Simulation(WORLD1[levelIndex]);
  let ms = 0;
  let result: string = 'timeout';
  for (let i = 0; i < maxSec * 120; i++) {
    const ev = sim.step(inputAt(keys, ms));
    ms += 1000 / 120;
    if (ev.some((e) => e.type === 'levelWon')) { result = 'won'; break; }
    if (ev.some((e) => e.type === 'levelFailed')) { result = 'failed'; break; }
  }
  sim.dispose();
  return result;
}

describe('world 1', () => {
  test('has the three tutorial levels in order', () => {
    expect(WORLD1.map((l) => l.id)).toEqual(['w1-01', 'w1-02', 'w1-03']);
  });

  test.each(WORLD1.map((l, i) => [l.id, i] as const))('%s is solvable by its scripted input', (id, i) => {
    expect(SOLUTIONS[id].length).toBeGreaterThan(0);
    expect(play(i, SOLUTIONS[id], 30)).toBe('won');
  });

  test('w1-01 is won by simply holding up', () => {
    expect(play(0, [[0, 0, 1]], 20)).toBe('won');
    // Same with the keyboard's 0.25 s ramp: the ball must not get pinned just outside the hole.
    expect(play(0, [[0, 0, 0.25], [62, 0, 0.5], [125, 0, 0.75], [187, 0, 1]], 20)).toBe('won');
  });

  test('w1-02 cannot be won by holding full tilt', () => {
    expect(play(1, [[0, 0, 1]], 20)).not.toBe('won');
  });

  test('w1-03 repeating the level-1 move falls into the trap', () => {
    expect(play(2, [[0, 0, 1]], 20)).toBe('failed');
  });
});
