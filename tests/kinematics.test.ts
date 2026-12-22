import { beforeAll, expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import type { LevelData, LevelObject, MoverObject, SpinnerObject } from '../src/game/level/schema';
import { initPhysics } from '../src/game/physics/world';
import { moverPose, spinnerAngleDeg } from '../src/game/sim/kinematics';
import { Simulation } from '../src/game/sim/simulation';

beforeAll(() => initPhysics());

const mover: MoverObject = { id: 'm', type: 'mover', from: [-3, 0], to: [3, 0], size: [1, 1], rotDeg: 0, periodSec: 4 };
const spinner: SpinnerObject = { id: 's', type: 'spinner', pos: [0, 0], length: 3, speedDeg: 90 };

function level(objects: LevelObject[], ball: [number, number]): LevelData {
  return {
    schemaVersion: 1,
    id: 'kin',
    name: { tr: 'K', en: 'K' },
    board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
    balls: [{ id: 'b', pos: ball }],
    holes: [{ id: 'g', pos: [0, 7.2], radius: 0.5, kind: 'goal' }],
    objects,
    goal: { type: 'allBallsInGoals' },
  };
}

const idle = { x: 0, y: 0, engaged: false };

test('mover starts at from and reaches to at half period', () => {
  expect(moverPose(mover, 0).pos).toEqual([-3, 0]);
  const half = moverPose(mover, 2).pos;
  expect(half[0]).toBeCloseTo(3, 6);
  expect(moverPose(mover, 4).pos[0]).toBeCloseTo(-3, 6);
  expect(moverPose({ ...mover, phase: 0.5 }, 0).pos[0]).toBeCloseTo(3, 6);
});

test('spinner angle grows with speed', () => {
  expect(spinnerAngleDeg(spinner, 2)).toBeCloseTo(180, 6);
  expect(spinnerAngleDeg({ ...spinner, speedDeg: -45 }, 2)).toBeCloseTo(-90, 6);
});

test('moving barrier pushes a resting ball', () => {
  const sim = new Simulation(level([mover], [0, 0]));
  for (let i = 0; i < 2 * 120; i++) sim.step(idle);
  expect(sim.balls()[0].pos.x).toBeGreaterThan(0.5);
  expect(sim.objectStates().get('m')?.pos?.[0]).toBeGreaterThan(2.9);
  sim.dispose();
});

test('restart resets the object clock', () => {
  const sim = new Simulation(level([mover, { ...spinner, pos: [0, 4] }], [0, -6]));
  for (let i = 0; i < 120; i++) sim.step(idle);
  sim.restart();
  sim.step(idle);
  expect(sim.objectStates().get('m')?.pos?.[0]).toBeCloseTo(-3, 2);
  expect(sim.objectStates().get('s')?.rotDeg).toBeLessThan(1);
  sim.dispose();
});

test('spinner pinning a ball against a wall keeps it inside the board', () => {
  // Arm reaches x = 4.6, ball sits between it and the right wall at x = 5.
  const sim = new Simulation(level([{ id: 's', type: 'spinner', pos: [3, 0], length: 3.2, speedDeg: 180 }], [4.6, 1.5]));
  const lid = 1 + CONFIG.lidGap;
  for (let i = 0; i < 10 * 120; i++) {
    sim.step({ x: 1, y: 0, engaged: true });
    const p = sim.balls()[0].pos;
    expect(Math.abs(p.x)).toBeLessThan(5);
    expect(Math.abs(p.z)).toBeLessThan(8);
    expect(p.y).toBeLessThan(lid);
  }
  sim.dispose();
});

test('body count stays constant over 50 restarts', () => {
  const sim = new Simulation(level([mover, { ...spinner, pos: [0, 4] }], [0, -6]));
  const n = sim.physics.bodyCount;
  for (let k = 0; k < 50; k++) {
    for (let i = 0; i < 10; i++) sim.step({ x: 0, y: 1, engaged: true });
    sim.restart();
  }
  expect(sim.physics.bodyCount).toBe(n);
  sim.dispose();
});
