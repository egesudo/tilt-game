import { describe, expect, test } from 'vitest';
import { gravityFromTilt, stepTilt, targetTilt, visualRotation } from '../src/game/engine/tilt';

const deg = (d: number) => (d * Math.PI) / 180;
const G = 9.81;

describe('gravityFromTilt', () => {
  test('zero tilt gives straight-down gravity', () => {
    const g = gravityFromTilt({ x: 0, y: 0 }, G);
    expect(g.x).toBeCloseTo(0);
    expect(g.y).toBeCloseTo(-G);
    expect(g.z).toBeCloseTo(0);
  });

  test('90° right tilt puts gravity fully in-plane', () => {
    const g = gravityFromTilt({ x: Math.PI / 2, y: 0 }, G);
    expect(g.x).toBeCloseTo(G);
    expect(g.y).toBeCloseTo(0);
    expect(g.z).toBeCloseTo(0);
  });

  test('tilt toward top maps to -z', () => {
    const g = gravityFromTilt({ x: 0, y: 0.5 }, G);
    expect(g.z).toBeLessThan(0);
    expect(g.x).toBeCloseTo(0);
  });

  test('gravity magnitude is always g', () => {
    for (let i = 0; i < 20; i++) {
      const g = gravityFromTilt({ x: Math.sin(i) * 1.2, y: Math.cos(i * 1.7) * 0.9 }, G);
      expect(Math.hypot(g.x, g.y, g.z)).toBeCloseTo(G);
    }
  });
});

describe('targetTilt', () => {
  test('clamps total magnitude', () => {
    const t = targetTilt({ x: 1, y: 1, engaged: true }, Math.PI / 4);
    expect(Math.hypot(t.x, t.y)).toBeCloseTo(Math.PI / 4);
  });

  test('scales partial input linearly', () => {
    const t = targetTilt({ x: 0.5, y: 0, engaged: true }, deg(40));
    expect(t.x).toBeCloseTo(deg(20));
  });
});

describe('stepTilt', () => {
  test('is rate limited', () => {
    const t = stepTilt({ x: 0, y: 0 }, { x: Math.PI / 2, y: 0 }, 0.1, deg(200));
    expect(t.x).toBeCloseTo(deg(20));
  });

  test('never overshoots the target', () => {
    const t = stepTilt({ x: 0, y: 0 }, { x: deg(10), y: deg(5) }, 1, deg(200));
    expect(t.x).toBeCloseTo(deg(10));
    expect(t.y).toBeCloseTo(deg(5));
  });
});

describe('visualRotation', () => {
  test('lowers the right side', () => {
    const r = visualRotation({ x: 0.5, y: 0 }, 0.35);
    expect(r.axis.x).toBeCloseTo(0);
    expect(r.axis.y).toBeCloseTo(0);
    expect(r.axis.z).toBeCloseTo(-1);
    expect(r.angle).toBeCloseTo(0.5 * 0.35);
  });

  test('zero tilt has zero angle', () => {
    expect(visualRotation({ x: 0, y: 0 }, 0.35).angle).toBe(0);
  });
});
