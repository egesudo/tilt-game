import { beforeAll, expect, test } from 'vitest';
import { rng } from '../src/game/look/noise';
import { initPhysics } from '../src/game/physics/world';
import { WORLD1 } from '../src/levels';
import solutions from '../src/levels/solutions.json';
import type { Keyframes, Solutions } from '../src/levels/solutions';
import { measureTolerance, perturb } from '../solver/tolerance';

beforeAll(() => initPhysics());
const SOL = solutions as unknown as Solutions;
const KEYS: Keyframes = [[0, 1, 0], [400, 0, 1], [900, -1, -1], [1500, 0, 0]];

test('perturb is reproducible and bounded', () => {
  expect(perturb(KEYS, rng(5))).toEqual(perturb(KEYS, rng(5)));
  const r = rng(9);
  for (let n = 0; n < 20; n++) {
    const p = perturb(KEYS, r);
    p.forEach(([t, x, y], i) => {
      expect(Math.abs(x)).toBeLessThanOrEqual(1);
      expect(Math.abs(y)).toBeLessThanOrEqual(1);
      expect(t).toBeGreaterThanOrEqual(i ? p[i - 1][0] : 0);
    });
    // A released key stays released.
    expect(p.filter(([t]) => t > 1580).every(([, x, y]) => x === 0 && y === 0)).toBe(true);
  }
});

test('the wobble does not drift: a long hold keeps its intended direction on average', () => {
  const p = perturb([[0, 0, 1]], rng(3));
  expect(p.length).toBeGreaterThan(20);
  const sx = p.reduce((a, k) => a + k[1], 0) / p.length;
  const sy = p.reduce((a, k) => a + k[2], 0) / p.length;
  expect(Math.abs((Math.atan2(sx, sy) * 180) / Math.PI)).toBeLessThan(2);
  for (const [, x, y] of p) expect(Math.abs((Math.atan2(x, y) * 180) / Math.PI)).toBeLessThanOrEqual(8 + 1e-9);
});

test('easy levels tolerate most mistakes but not all', () => {
  const [l1, , l3] = WORLD1;
  expect(measureTolerance(l1, SOL['w1-01'].keys)).toBeGreaterThanOrEqual(0.6);
  expect(measureTolerance(l3, SOL['w1-03'].keys)).toBeLessThan(1);
});
