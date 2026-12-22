import { beforeAll, expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import { gravityFromTilt } from '../src/game/engine/tilt';
import type { RampObject } from '../src/game/level/schema';
import { addObjectPhysics, boardToWorld } from '../src/game/objects';
import { initPhysics, PhysicsWorld } from '../src/game/physics/world';

beforeAll(() => initPhysics());

const R = CONFIG.ballRadius;
const H = 0.8;
const deg = (d: number) => (d * Math.PI) / 180;

function setup(ramp: RampObject, start: [number, number], tilt: { x: number; y: number }) {
  const w = new PhysicsWorld({ width: 10, depth: 16, wallHeight: 1.2 });
  addObjectPhysics(w, ramp);
  w.addBall('b', boardToWorld(start, R));
  w.setGravity(gravityFromTilt({ x: deg(tilt.x), y: deg(tilt.y) }, CONFIG.gravity));
  return w;
}

const straight: RampObject = { id: 'r', type: 'ramp', pos: [0, 0], size: [3, 4], rotDeg: 0, height: H };

test('ball rolls up a ramp', () => {
  const w = setup(straight, [0, -4], { x: 0, y: 27 });
  let top = 0;
  for (let i = 0; i < 3 * 120; i++) {
    w.step();
    top = Math.max(top, w.getBall('b')!.pos.y);
  }
  expect(top).toBeGreaterThanOrEqual(0.6 * H + R);
  w.dispose();
});

test('ball jumps off the high edge and lands beyond it', () => {
  const w = setup(straight, [0, -4], { x: 0, y: 27 });
  let wasHigh = false;
  let landedAt: number | null = null;
  for (let i = 0; i < 3 * 120 && landedAt === null; i++) {
    w.step();
    const p = w.getBall('b')!.pos;
    if (p.y > 0.6 * H + R) wasHigh = true;
    else if (wasHigh && p.y < R + 0.02) landedAt = -p.z; // level y
  }
  expect(landedAt).not.toBeNull();
  expect(landedAt!).toBeGreaterThanOrEqual(2 + 0.3);
  w.dispose();
});

test('rotated ramp rises along its rotated axis', () => {
  // rotDeg is counter-clockwise like walls and blocks: 90° turns the rising +y axis to −x.
  const w = setup({ ...straight, rotDeg: 90 }, [4, 0], { x: -27, y: 0 });
  let top = 0;
  for (let i = 0; i < 3 * 120; i++) {
    w.step();
    top = Math.max(top, w.getBall('b')!.pos.y);
  }
  expect(top).toBeGreaterThanOrEqual(0.6 * H + R);
  w.dispose();
});
