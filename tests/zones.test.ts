import { beforeAll, expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import type { LevelData, LevelObject, ZoneMaterial } from '../src/game/level/schema';
import { initPhysics } from '../src/game/physics/world';
import { pointInRect, zoneAt } from '../src/game/rules/zones';
import { Simulation } from '../src/game/sim/simulation';

beforeAll(() => initPhysics());

const R = CONFIG.ballRadius;
const idle = { x: 0, y: 0, engaged: false };

function level(objects: LevelObject[], ball: [number, number] = [0, -6]): LevelData {
  return {
    schemaVersion: 1,
    id: 'zones',
    name: { tr: 'Z', en: 'Z' },
    board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
    balls: [{ id: 'b', pos: ball }],
    holes: [{ id: 'g', pos: [4, 7.2], radius: 0.5, kind: 'goal' }],
    objects,
    goal: { type: 'allBallsInGoals' },
  };
}

const zone = (material: ZoneMaterial, pos: [number, number] = [0, 0], size: [number, number] = [10, 16], id = 'z'): LevelObject => ({
  id, type: 'zone', material, pos, size, rotDeg: 0,
});

test('point in rotated rect', () => {
  const r = { pos: [1, 1] as [number, number], size: [4, 1] as [number, number], rotDeg: 90 };
  expect(pointInRect([1, 2.5], r)).toBe(true); // long side now runs along y
  expect(pointInRect([2.5, 1], r)).toBe(false);
});

test('later zone wins on overlap', () => {
  const zs = [zone('ice', [0, 0], [4, 4], 'a'), zone('sand', [1, 0], [4, 4], 'b')] as never;
  expect(zoneAt(zs, [1, 0])).toBe('sand');
  expect(zoneAt(zs, [-1.8, 0])).toBe('ice');
  expect(zoneAt(zs, [4, 4])).toBeNull();
});

function distanceUnderTilt(objects: LevelObject[]): number {
  const sim = new Simulation(level(objects));
  const z0 = sim.balls()[0].pos.z;
  for (let i = 0; i < 120; i++) sim.step({ x: 0, y: 20 / 45, engaged: true });
  const d = z0 - sim.balls()[0].pos.z;
  sim.dispose();
  return d;
}

test('ice lets a ball run farther than the plain floor under the same tilt', () => {
  expect(distanceUnderTilt([zone('ice')])).toBeGreaterThanOrEqual(1.2 * distanceUnderTilt([]));
});

function coast(objects: LevelObject[]): number {
  const sim = new Simulation(level(objects));
  sim.physics.setBallVelocity('b', { x: 0, y: 0, z: -3 });
  const z0 = sim.balls()[0].pos.z;
  for (let i = 0; i < 2 * 120; i++) sim.step(idle);
  const d = z0 - sim.balls()[0].pos.z;
  sim.dispose();
  return d;
}

test('sand stops a moving ball quickly', () => {
  expect(coast([zone('sand')])).toBeLessThanOrEqual(0.5 * coast([]));
});

function bounceHeight(objects: LevelObject[]): number {
  const sim = new Simulation(level(objects));
  sim.physics.resetBall('b', { x: 0, y: 1.0, z: 6 });
  let fell = false;
  let top = 0;
  for (let i = 0; i < 120; i++) {
    sim.step(idle);
    const y = sim.balls()[0].pos.y;
    if (!fell && y < R + 0.02) fell = true;
    if (fell) top = Math.max(top, y);
  }
  sim.dispose();
  return top - R;
}

test('rubber zone bounces a dropped ball higher', () => {
  expect(bounceHeight([zone('rubber')])).toBeGreaterThan(2 * bounceHeight([]));
});

test('booster accelerates a resting ball along its arrow', () => {
  const sim = new Simulation(level([{ id: 'p', type: 'booster', pos: [0, -3], size: [2, 8], rotDeg: 0 }], [0, -6]));
  for (let i = 0; i < 60; i++) sim.step(idle);
  const v = sim.physics.getBall('b')!.vel;
  const speed = Math.hypot(v.x, v.z);
  expect(speed).toBeGreaterThanOrEqual(3);
  expect(Math.abs(Math.atan2(v.x, -v.z)) * (180 / Math.PI)).toBeLessThan(5);
  sim.dispose();
});

test('leaving a zone restores the default surface', () => {
  const sim = new Simulation(level([zone('ice', [0, -6], [3, 3])], [0, -6]));
  sim.step(idle);
  expect(sim.physics.ballSurface('b')!.friction).toBeCloseTo(CONFIG.zones.ice.friction, 5);
  for (let i = 0; i < 3 * 120; i++) sim.step({ x: 0, y: 0.6, engaged: true });
  expect(sim.balls()[0].pos.z).toBeLessThan(-(-6 + 2)); // left the zone upward
  expect(sim.physics.ballSurface('b')!.friction).toBeCloseTo(CONFIG.ballFriction, 5);
  sim.dispose();
});
