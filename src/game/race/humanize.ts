import type { Keyframes } from '../../levels/solutions';

const JITTER_MS = 200;
const TURN_RAD = (8 * Math.PI) / 180;

const WOBBLE_MS = 250;
/** Wobble keys are added up to this time after the last key (no solution is longer). */
const HORIZON_MS = 30_000;

/**
 * A human-like copy of a solution. Each key moves ±jitterMs (200 by default; the turn error scales with it) (order kept); while a key is held, its direction
 * wobbles ±8° and its strength ×0.9–1.1, drawn afresh every 250 ms, so the error averages out instead of
 * drifting the way a constant skew would (a player watching the ball corrects that).
 */
export function perturb(keys: Keyframes, r: () => number, jitterMs = JITTER_MS): Keyframes {
  let prev = 0;
  const shifted = keys.map(([t, x, y]): [number, number, number] => {
    prev = Math.max(prev, t + (r() * 2 - 1) * jitterMs, 0);
    return [prev, x, y];
  });
  const out: Keyframes = [];
  shifted.forEach(([t, x, y], i) => {
    const end = i + 1 < shifted.length ? shifted[i + 1][0] : t + HORIZON_MS;
    for (let k = t; k < end || k === t; k += WOBBLE_MS) {
      if (x === 0 && y === 0) {
        out.push([k, 0, 0]);
        break;
      }
      const a = (r() * 2 - 1) * TURN_RAD * (jitterMs / JITTER_MS);
      const m = 0.9 + 0.2 * r();
      const c = Math.cos(a);
      const s = Math.sin(a);
      const nx = (x * c - y * s) * m;
      const ny = (x * s + y * c) * m;
      // Scale back as a whole so the direction stays within the wobble.
      const over = Math.max(1, Math.abs(nx), Math.abs(ny));
      out.push([k, nx / over, ny / over]);
    }
  });
  return out;
}

/**
 * A person sometimes stops to look: at each key change (index ≥ 1), with probability `chance`, the
 * tilt is let go (`[t, 0, 0]`) for a hold drawn from `range`, and every later key moves by that much.
 */
export function hesitate(keys: Keyframes, r: () => number, chance: number, range: [number, number]): Keyframes {
  const out: Keyframes = [];
  let shift = 0;
  keys.forEach(([t, x, y], i) => {
    if (i > 0 && r() < chance) {
      const hold = range[0] + r() * (range[1] - range[0]);
      out.push([t + shift, 0, 0]);
      shift += hold;
    }
    out.push([t + shift, x, y]);
  });
  return out;
}
