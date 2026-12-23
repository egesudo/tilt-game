import { CONFIG } from '../config';

/** Camera offset for a hit of `strength` (0–1), `elapsedMs` after it; fades linearly to nothing by shakeMs. */
export function shakeOffset(strength: number, elapsedMs: number, rand: () => number = Math.random): { x: number; y: number } {
  const { shakeMs, shakeMax } = CONFIG.fx;
  if (elapsedMs >= shakeMs || strength <= 0) return { x: 0, y: 0 };
  const m = strength * shakeMax * (1 - elapsedMs / shakeMs);
  const a = rand() * Math.PI * 2;
  return { x: Math.cos(a) * m, y: Math.sin(a) * m };
}
