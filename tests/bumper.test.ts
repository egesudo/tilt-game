import { beforeAll, expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import type { LevelData } from '../src/game/level/schema';
import { initPhysics } from '../src/game/physics/world';
import { bumperKick } from '../src/game/rules/bumper';
import { Simulation, type SimEvent } from '../src/game/sim/simulation';

beforeAll(() => initPhysics());

const R = CONFIG.ballRadius;
const bumper = { pos: [0, 0] as [number, number], radius: 0.6 };

test('kick pushes along the normal to kick speed', () => {
  // Ball just below the bumper (level y −0.9 → world z +0.9), moving toward it (−z).
  const v = bumperKick({ pos: { x: 0, y: R, z: 0.9 }, vel: { x: 0, y: 0, z: -2 } }, bumper, R, 6);
  expect(v).not.toBeNull();
  expect(v!.z).toBeCloseTo(6, 5);
  expect(v!.x).toBeCloseTo(0, 5);
});

test('kick keeps the tangential part of the velocity', () => {
  const v = bumperKick({ pos: { x: 0, y: R, z: 0.9 }, vel: { x: 1.5, y: 0, z: -2 } }, bumper, R, 6);
  expect(v!.x).toBeCloseTo(1.5, 5);
});

test('kick ignores a ball that is already leaving fast', () => {
  expect(bumperKick({ pos: { x: 0, y: R, z: 0.9 }, vel: { x: 0, y: 0, z: 7 } }, bumper, R, 6)).toBeNull();
});

test('kick ignores a ball that is not touching', () => {
  expect(bumperKick({ pos: { x: 0, y: R, z: 1.5 }, vel: { x: 0, y: 0, z: -2 } }, bumper, R, 6)).toBeNull();
});

function level(): LevelData {
  return {
    schemaVersion: 1,
    id: 'bump',
    name: { tr: 'B', en: 'B' },
    board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
    balls: [{ id: 'b', pos: [0, -4] }],
    holes: [{ id: 'g', pos: [4, 7], radius: 0.5, kind: 'goal' }],
    objects: [{ id: 'bp', type: 'bumper', pos: [0, 0], radius: 0.6 }],
    goal: { type: 'allBallsInGoals' },
  };
}

test('ball rolling into a bumper leaves at least at kick speed', () => {
  const sim = new Simulation(level());
  let speedAtHit = -1;
  for (let i = 0; i < 4 * 120 && speedAtHit < 0; i++) {
    const ev = sim.step({ x: 0, y: 0.5, engaged: true });
    if (ev.some((e) => e.type === 'bumperHit')) speedAtHit = sim.maxBallSpeed();
  }
  expect(speedAtHit).toBeGreaterThanOrEqual(CONFIG.bumperKickSpeed * 0.98);
  sim.dispose();
});

test('one contact produces one bumperHit event', () => {
  const sim = new Simulation(level());
  const hits: number[] = [];
  for (let i = 0; i < 4 * 120; i++) {
    const ev: SimEvent[] = sim.step({ x: 0, y: 0.5, engaged: true });
    if (ev.some((e) => e.type === 'bumperHit')) hits.push(i);
    if (hits.length && i > hits[0] + 30) break;
  }
  expect(hits.length).toBe(1);
  expect(sim.objectStates().get('bp')?.hitAtMs).toBeGreaterThan(0);
  sim.dispose();
});
