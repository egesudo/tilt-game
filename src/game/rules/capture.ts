import type { Vec2, Vec3 } from '../types';

export interface CaptureConfig {
  captureSpeed: number;
  pullRadiusFactor: number;
  pullForce: number;
}

export type HoleVerdict = { kind: 'capture' } | { kind: 'pull'; force: Vec3 } | { kind: 'none' };

/** Decides whether a ball drops into a hole, is gently pulled toward it, or is unaffected. */
export function evaluateHole(
  ball: { pos: Vec3; vel: Vec3 },
  hole: { pos: Vec2; radius: number },
  c: CaptureConfig,
): HoleVerdict {
  const hx = hole.pos[0];
  const hz = -hole.pos[1];
  const dx = hx - ball.pos.x;
  const dz = hz - ball.pos.z;
  const dist = Math.hypot(dx, dz);
  const speed = Math.hypot(ball.vel.x, ball.vel.z);
  if (dist < hole.radius && speed < c.captureSpeed) return { kind: 'capture' };
  const pullR = hole.radius * c.pullRadiusFactor;
  if (dist >= pullR || dist === 0) return { kind: 'none' };
  const mag = c.pullForce * (1 - dist / pullR);
  return { kind: 'pull', force: { x: (dx / dist) * mag, y: 0, z: (dz / dist) * mag } };
}
