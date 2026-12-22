import type { TiltInput, TiltVec, Vec3 } from '../types';

export function targetTilt(input: TiltInput, maxTiltRad: number): TiltVec {
  let x = input.x * maxTiltRad;
  let y = input.y * maxTiltRad;
  const m = Math.hypot(x, y);
  if (m > maxTiltRad) {
    x = (x / m) * maxTiltRad;
    y = (y / m) * maxTiltRad;
  }
  return { x, y };
}

export function stepTilt(current: TiltVec, target: TiltVec, dt: number, maxSpeedRad: number): TiltVec {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  const dist = Math.hypot(dx, dy);
  const maxStep = maxSpeedRad * dt;
  if (dist <= maxStep) return { x: target.x, y: target.y };
  return { x: current.x + (dx / dist) * maxStep, y: current.y + (dy / dist) * maxStep };
}

/** Gravity in board-local physics space (y up, level "up" = -z). */
export function gravityFromTilt(t: TiltVec, g: number): Vec3 {
  const theta = Math.hypot(t.x, t.y);
  if (theta === 0) return { x: 0, y: -g, z: 0 };
  const dx = t.x / theta;
  const dy = t.y / theta;
  const s = Math.sin(theta);
  return { x: g * s * dx, y: -g * Math.cos(theta), z: -g * s * dy };
}

/** Rotation that lowers the visual board toward the tilt direction. */
export function visualRotation(t: TiltVec, factor: number): { axis: Vec3; angle: number } {
  const theta = Math.hypot(t.x, t.y);
  if (theta === 0) return { axis: { x: 1, y: 0, z: 0 }, angle: 0 };
  // dWorld = (dx, 0, -dy); axis = normalize(cross(up, dWorld)) = (-dy, 0, -dx)
  const dx = t.x / theta;
  const dy = t.y / theta;
  return { axis: { x: -dy, y: 0, z: -dx }, angle: theta * factor };
}
