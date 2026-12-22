import { beforeAll, expect, test } from 'vitest';
import { initPhysics, PhysicsWorld } from '../src/game/physics/world';
import { addObjectPhysics, boardToWorld } from '../src/game/objects';
import { gravityFromTilt } from '../src/game/engine/tilt';
import { CONFIG } from '../src/game/config';

beforeAll(() => initPhysics());

test('boardToWorld flips level y to world -z', () => {
  expect(boardToWorld([2, 3], 0.5)).toEqual({ x: 2, y: 0.5, z: -3 });
});

test('a wall stops a ball rolling into it', () => {
  const w = new PhysicsWorld({ width: 10, depth: 16, wallHeight: 1 });
  addObjectPhysics(w, { id: 'w', type: 'wall', pos: [0, 2], size: [6, 0.4], rotDeg: 0 });
  w.addBall('b', boardToWorld([0, -2], CONFIG.ballRadius));
  w.setGravity(gravityFromTilt({ x: 0, y: 0.6 }, CONFIG.gravity));
  for (let i = 0; i < 480; i++) w.step();
  // Wall spans y ∈ [1.8, 2.2] → world z ∈ [-2.2, -1.8]; ball must stay below it.
  expect(w.getBall('b')!.pos.z).toBeGreaterThan(-1.8);
  w.dispose();
});

test('a rotated block blocks along its rotated extent', () => {
  const w = new PhysicsWorld({ width: 10, depth: 16, wallHeight: 1 });
  // 90° rotation turns a 6×0.4 block into a vertical bar at x = 2.
  addObjectPhysics(w, { id: 'k', type: 'block', pos: [2, 0], size: [6, 0.4], rotDeg: 90, height: 0.8 });
  w.addBall('b', boardToWorld([0, 0], CONFIG.ballRadius));
  w.setGravity(gravityFromTilt({ x: 0.6, y: 0 }, CONFIG.gravity));
  for (let i = 0; i < 480; i++) w.step();
  expect(w.getBall('b')!.pos.x).toBeLessThan(1.8);
  w.dispose();
});
