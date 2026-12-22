import { beforeAll, describe, expect, test } from 'vitest';
import { initPhysics, PhysicsWorld } from '../src/game/physics/world';
import { gravityFromTilt } from '../src/game/engine/tilt';
import { CONFIG } from '../src/game/config';

const BOARD = { width: 10, depth: 16, wallHeight: 1 };
const R = CONFIG.ballRadius;
const deg = (d: number) => (d * Math.PI) / 180;

function run(w: PhysicsWorld, seconds: number) {
  const n = Math.round(seconds / CONFIG.physicsDt);
  for (let i = 0; i < n; i++) w.step();
}

beforeAll(async () => {
  await initPhysics();
});

describe('PhysicsWorld', () => {
  test('ball rests on a level board', () => {
    const w = new PhysicsWorld(BOARD);
    w.addBall('b', { x: 0, y: R, z: 0 });
    run(w, 2);
    const p = w.getBall('b')!.pos;
    expect(Math.hypot(p.x, p.z)).toBeLessThan(0.01);
    expect(p.y).toBeCloseTo(R, 2);
    w.dispose();
  });

  test('a ball resting for a while still responds when the board tilts', () => {
    const w = new PhysicsWorld(BOARD);
    w.addBall('b', { x: 0, y: R, z: 0 });
    run(w, 5); // long enough for the engine to consider the body asleep
    w.setGravity(gravityFromTilt({ x: deg(20), y: 0 }, CONFIG.gravity));
    run(w, 0.5);
    expect(w.getBall('b')!.pos.x).toBeGreaterThan(0.1);
    w.dispose();
  });

  test('ball rolls downhill with realistic acceleration', () => {
    const w = new PhysicsWorld(BOARD);
    w.addBall('b', { x: -3, y: R, z: 0 });
    w.setGravity(gravityFromTilt({ x: deg(30), y: 0 }, CONFIG.gravity));
    run(w, 1);
    const travelled = w.getBall('b')!.pos.x + 3;
    // Rolling solid sphere: a = g·sinθ / (1 + 2/5)
    const expected = 0.5 * ((CONFIG.gravity * Math.sin(deg(30))) / 1.4);
    expect(travelled).toBeGreaterThan(expected * 0.85);
    expect(travelled).toBeLessThan(expected * 1.15);
    w.dispose();
  });

  test.each([
    ['+x', { x: Math.PI / 2, y: 0 }],
    ['-x', { x: -Math.PI / 2, y: 0 }],
    ['+y', { x: 0, y: Math.PI / 2 }],
    ['-y', { x: 0, y: -Math.PI / 2 }],
  ])('90° tilt (%s) for 5 s keeps ball inside board', (_name, tilt) => {
    const w = new PhysicsWorld(BOARD);
    w.addBall('b', { x: 0, y: R, z: 0 });
    w.setGravity(gravityFromTilt(tilt, CONFIG.gravity));
    for (let i = 0; i < 600; i++) {
      w.step();
      const p = w.getBall('b')!.pos;
      expect(Math.abs(p.x)).toBeLessThanOrEqual(BOARD.width / 2);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(BOARD.depth / 2);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThanOrEqual(BOARD.wallHeight + CONFIG.lidGap);
    }
    w.dispose();
  });

  test('fast ball does not tunnel through wall', () => {
    const w = new PhysicsWorld(BOARD);
    w.addBall('b', { x: 0, y: R, z: 0 });
    w.setBallVelocity('b', { x: 40, y: 0, z: 0 });
    run(w, 1);
    expect(Math.abs(w.getBall('b')!.pos.x)).toBeLessThanOrEqual(BOARD.width / 2);
    w.dispose();
  });

  test('removeBall frees the body', () => {
    const w = new PhysicsWorld(BOARD);
    const before = w.bodyCount;
    w.addBall('b', { x: 0, y: R, z: 0 });
    expect(w.bodyCount).toBe(before + 1);
    w.removeBall('b');
    expect(w.bodyCount).toBe(before);
    expect(w.getBall('b')).toBeUndefined();
    w.dispose();
  });

  test('resetBall puts the ball back at rest', () => {
    const w = new PhysicsWorld(BOARD);
    w.addBall('b', { x: 0, y: R, z: 0 });
    w.setBallVelocity('b', { x: 5, y: 0, z: 2 });
    run(w, 0.3);
    w.resetBall('b', { x: 1, y: R, z: 1 });
    const b = w.getBall('b')!;
    expect(b.pos.x).toBeCloseTo(1);
    expect(Math.hypot(b.vel.x, b.vel.y, b.vel.z)).toBe(0);
    w.dispose();
  });
});
