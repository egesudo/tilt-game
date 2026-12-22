import { beforeAll, describe, expect, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { Simulation } from '../src/game/sim/simulation';
import { LAB, WORLD1 } from '../src/levels';
import { validateLevel } from '../src/game/level/validate';
import type { LevelData } from '../src/game/level/schema';
import { SOLUTIONS } from './levels/solutions';
import type { TiltInput } from '../src/game/types';

beforeAll(() => initPhysics());

function inputAt(keys: [number, number, number][], ms: number): TiltInput {
  let cur: [number, number, number] = [0, 0, 0];
  for (const k of keys) if (k[0] <= ms) cur = k;
  return { x: cur[1], y: cur[2], engaged: cur[1] !== 0 || cur[2] !== 0 };
}

function play(levelIndex: number | LevelData, keys: [number, number, number][], maxSec: number) {
  const sim = new Simulation(typeof levelIndex === 'number' ? WORLD1[levelIndex] : levelIndex);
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

describe('lab', () => {
  const byId = (id: string) => LAB.find((l) => l.id === id)!;

  test('has ten levels, one per mechanic, in order', () => {
    expect(LAB.map((l) => l.id)).toEqual(Array.from({ length: 10 }, (_, i) => `lab-${String(i + 1).padStart(2, '0')}`));
  });

  test('every lab level validates', () => {
    for (const l of LAB) expect(validateLevel(l).ok, l.id).toBe(true);
  });

  test.each(LAB.map((l) => [l.id, l] as const))('%s is solvable by its scripted input', (id, l) => {
    expect(SOLUTIONS[id]?.length).toBeGreaterThan(0);
    expect(play(l, SOLUTIONS[id], 30)).toBe('won');
  });

  test('every lab level has a relaxed par', () => {
    for (const l of LAB) {
      expect(l.par?.timeSec, l.id).toBeGreaterThan(0);
      expect(l.par?.moves, l.id).toBeGreaterThan(0);
    }
  });

  test('lab-09 a ball over the wrong colour hole is not swallowed', () => {
    const sim = new Simulation(byId('lab-09'));
    for (let i = 0; i < 4 * 120; i++) sim.step({ x: 0, y: 1, engaged: true });
    const coral = sim.balls().find((b) => b.id === 'coral')!;
    expect(coral.captured).toBe(false);
    expect(Math.hypot(coral.pos.x + 3, -coral.pos.z - 7.2)).toBeLessThan(0.6); // resting over the blue hole
    sim.dispose();
  });

  test('lab-10 losing two balls fails, losing one does not', () => {
    const sim = new Simulation(byId('lab-10'));
    const onTrap = (id: string) => sim.physics.resetBall(id, { x: -3, y: 0.3, z: -3 });
    const settle = () => {
      for (let i = 0; i < 60; i++) sim.step({ x: 0, y: 0, engaged: false });
    };
    onTrap('b1');
    settle();
    expect(sim.balls().find((b) => b.id === 'b1')!.captured).toBe(true);
    expect(sim.status).not.toBe('failed');
    onTrap('b2');
    settle();
    expect(sim.status).toBe('failed');
    sim.dispose();
  });
});
