import { beforeAll, expect, test } from 'vitest';
import { rng } from '../src/game/look/noise';
import { initPhysics } from '../src/game/physics/world';
import { WORLD1 } from '../src/levels';
import solutions from '../src/levels/solutions.json';
import type { Keyframes, Solutions } from '../src/levels/solutions';
import { validateLevel } from '../src/game/level/validate';
import { centre, measureTolerance, perturb } from '../solver/tolerance';
import { verdict } from '../solver/solve';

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
  expect(measureTolerance(WORLD1[0], SOL['w1-01'].keys)).toBeGreaterThanOrEqual(0.6);
  // The peak 1-5 stops between two traps: the bot's fastest line there is far from safe.
  expect(measureTolerance(WORLD1[4], SOL['w1-05'].keys)).toBeLessThan(0.6);
}, 30_000);

/** Two walls with alternating gaps and a trap in the corner after the first gap (an early 1-5 draft). */
const SNAKE = (() => {
  const W = (id: string, x: number, y: number) => ({ id, type: 'wall', pos: [x, y], size: [8, 0.4], rotDeg: 0 });
  const r = validateLevel({
    schemaVersion: 1, id: 'snake', name: { tr: 'Yılan', en: 'Snake' },
    board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
    balls: [{ id: 'b1', pos: [-3.5, -6.5] }],
    holes: [{ id: 'goal', pos: [-4.3, 7.3], radius: 0.6, kind: 'goal' }, { id: 't1', pos: [4.3, 0], radius: 0.65, kind: 'trap' }],
    objects: [W('w1', -1, -1), W('w2', 1, 0.6)],
    goal: { type: 'allBallsInGoals' },
  });
  if (!r.ok) throw new Error('snake level invalid');
  return r.level;
})();
const EDGE: Keyframes = [[0, 1, 1], [1900, -1, 1], [9000, 0, 0]]; // wins from 1900 to 2550 ms

test('centring moves a late or early turn to the middle of its window', () => {
  const c = centre(SNAKE, EDGE);
  expect(c[0]).toEqual(EDGE[0]);
  expect(c[1][0]).toBeGreaterThan(2050);
  expect(c[1][0]).toBeLessThan(2400);
  // Centred once, it stays put.
  expect(Math.abs(centre(SNAKE, c)[1][0] - c[1][0])).toBeLessThanOrEqual(100);
}, 30_000);

test('a centred solution tolerates more than one on the edge of its window', () => {
  expect(measureTolerance(SNAKE, centre(SNAKE, EDGE))).toBeGreaterThan(measureTolerance(SNAKE, EDGE) + 0.2);
}, 30_000);

test('a replay ends lost when a ball leaves the board, won on a win, and goes on otherwise', () => {
  expect(verdict([{ type: 'autoRestart' }])).toBe('failed');
  expect(verdict([{ type: 'levelWon', timeMs: 1, moves: 1 }])).toBe('won');
  expect(verdict([{ type: 'levelFailed', reason: 'trap', timeMs: 1, moves: 1 }])).toBe('failed');
  expect(verdict([])).toBeNull();
});
