import { CONFIG } from '../config';
import type { Vec2, Vec3 } from '../types';

/**
 * If the ball touches the bumper, returns its new velocity: the part along the outward
 * normal is raised to `kickSpeed`, the tangential part is kept. Otherwise null.
 */
export function bumperKick(
  ball: { pos: Vec3; vel: Vec3 },
  bumper: { pos: Vec2; radius: number },
  ballRadius: number,
  kickSpeed: number,
): Vec3 | null {
  const dx = ball.pos.x - bumper.pos[0];
  const dz = ball.pos.z + bumper.pos[1];
  const dist = Math.hypot(dx, dz);
  if (dist === 0 || dist > bumper.radius + ballRadius + CONFIG.bumperContactSlop) return null;
  const nx = dx / dist;
  const nz = dz / dist;
  const vn = ball.vel.x * nx + ball.vel.z * nz;
  if (vn >= kickSpeed) return null;
  const add = kickSpeed - vn;
  return { x: ball.vel.x + add * nx, y: ball.vel.y, z: ball.vel.z + add * nz };
}
