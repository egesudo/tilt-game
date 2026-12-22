import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { beforeAll, expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import type { HoleSpec, LevelObject } from '../src/game/level/schema';
import { addObjectPhysics, boardToWorld, createMaterials } from '../src/game/objects';
import { createView as createHoleView } from '../src/game/objects/hole';
import { initPhysics, PhysicsWorld } from '../src/game/physics/world';

beforeAll(() => initPhysics());

const BOARD = { width: 10, depth: 16, wallHeight: 1 };

/** Rolls a ball into a vertical wall at x = 3 and returns rebound speed ÷ impact speed. */
function rebound(material: 'default' | 'rubber'): number {
  const w = new PhysicsWorld(BOARD);
  const wall: LevelObject = { id: 'w', type: 'wall', pos: [3, 0], size: [0.4, 6], rotDeg: 0, material };
  addObjectPhysics(w, wall);
  w.addBall('b', boardToWorld([1, 0], CONFIG.ballRadius));
  w.setBallVelocity('b', { x: 4, y: 0, z: 0 });
  // Floor friction turns the initial slide into rolling, so compare against the speed at impact.
  let impact = 0;
  let back = 0;
  for (let i = 0; i < 120; i++) {
    w.step();
    const vx = w.getBall('b')!.vel.x;
    if (back === 0 && vx > 0) impact = vx;
    back = Math.max(back, -vx);
  }
  w.dispose();
  return back / impact;
}

test('rubber wall returns a ball much faster than a default wall', () => {
  expect(rebound('rubber')).toBeGreaterThanOrEqual(0.75);
  expect(rebound('default')).toBeLessThanOrEqual(0.45);
});

test('metal collider resolves to friction 0.15 against the ball', () => {
  const w = new PhysicsWorld(BOARD);
  const c = w.addStatic({ kind: 'box', center: { x: 0, y: 0.5, z: 0 }, half: { x: 1, y: 0.5, z: 1 }, rotY: 0 }, 'metal');
  expect(c.friction()).toBeCloseTo(CONFIG.metalFriction, 5);
  expect(c.frictionCombineRule()).toBe(RAPIER.CoefficientCombineRule.Min);
  w.dispose();
});

test('pillar deflects a ball', () => {
  const w = new PhysicsWorld(BOARD);
  addObjectPhysics(w, { id: 'p', type: 'pillar', pos: [0, 2], radius: 0.5 });
  // Aimed slightly left of the pillar centre: it must be pushed sideways (−x).
  w.addBall('b', boardToWorld([-0.3, -1], CONFIG.ballRadius));
  w.setBallVelocity('b', { x: 0, y: 0, z: -4 });
  for (let i = 0; i < 120; i++) w.step();
  const v = w.getBall('b')!.vel;
  const angle = Math.abs(Math.atan2(v.x, -v.z)) * (180 / Math.PI);
  expect(angle).toBeGreaterThanOrEqual(20);
  w.dispose();
});

test('materials dispose per-level ring materials', () => {
  const mats = createMaterials();
  const holes: HoleSpec[] = [
    { id: 'a', pos: [0, 0], radius: 0.5, kind: 'goal', color: 'blue' },
    { id: 'b', pos: [2, 0], radius: 0.5, kind: 'goal', color: 'coral' },
  ];
  const views = holes.map((h) => createHoleView(h, mats));
  const shared = new Set(Object.values(mats).filter((v): v is THREE.Material => v instanceof THREE.Material));
  const own: THREE.Material[] = [];
  for (const v of views) {
    v.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m && !shared.has(m) && !own.includes(m)) own.push(m);
    });
  }
  expect(own.length).toBe(2);
  const disposed = new Set<THREE.Material>();
  own.forEach((m) => m.addEventListener('dispose', () => disposed.add(m)));
  views.forEach((v) => v.dispose?.());
  expect(disposed.size).toBe(2);
  mats.dispose();
});
