import type { Look } from './levelLook';
import { prefersReducedMotion } from './motion';

export const FADE_BG_MS = 400;
export const FADE_PATH_MS = 800;

const ch = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const hex = (c: number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
function mix(a: string, b: string, t: number): string {
  if (t >= 1) return b;
  const [x, y] = [ch(a), ch(b)];
  return hex(x.map((v, k) => v + (y[k]! - v) * ease(t)));
}

/**
 * Eases from the look on screen to the next one ("Sonraki"): the backdrop over FADE_BG_MS, the path
 * over FADE_PATH_MS. A path fades only from a path; without a fade, or with reduced motion, it jumps.
 */
export class LookFader {
  private from: Look | null = null;
  private to: Look | null = null;
  private start = 0;
  private fade = false;

  show(look: Look, fade: boolean, now: number): void {
    const cur = this.to ? this.at(now) : null;
    this.from = cur ? { bg: cur.bg, path: cur.path } : null;
    this.to = { ...look };
    this.start = now;
    this.fade = fade && !!this.from && !prefersReducedMotion();
  }

  at(now: number): Look & { moving: boolean } {
    const to = this.to ?? { bg: '#F4F1EA', path: null };
    if (!this.fade || !this.from) return { ...to, moving: false };
    const dt = now - this.start;
    const bg = mix(this.from.bg, to.bg, dt / FADE_BG_MS);
    const pathFades = !!this.from.path && !!to.path;
    const path = pathFades ? mix(this.from.path!, to.path!, dt / FADE_PATH_MS) : to.path;
    const moving = dt < (pathFades ? FADE_PATH_MS : FADE_BG_MS);
    return { bg, path, moving };
  }
}
