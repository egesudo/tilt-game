import type { MoverObject, SpinnerObject } from '../level/schema';
import type { Vec2 } from '../types';

/** Mover position: eases from → to → from once per period (phase shifts the start, 0–1). */
export function moverPose(o: MoverObject, tSec: number): { pos: Vec2; rotDeg: number } {
  const s = 0.5 - 0.5 * Math.cos(2 * Math.PI * (tSec / o.periodSec + (o.phase ?? 0)));
  return { pos: [o.from[0] + (o.to[0] - o.from[0]) * s, o.from[1] + (o.to[1] - o.from[1]) * s], rotDeg: o.rotDeg };
}

export function spinnerAngleDeg(o: SpinnerObject, tSec: number): number {
  return o.speedDeg * tSec;
}
