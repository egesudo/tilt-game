import type { LevelObject } from '../level/schema';
import type { HoleCut } from './board';

/** How far a hole's lip reaches past its radius (hole.ts: torus tube 0.05 at r + 0.05) plus a margin. */
const LIP = 0.12;
/** Half the mover groove's width with its end stops (mover.ts: stops are 2.2 × 0.14 wide) plus a margin. */
const GROOVE = 0.16;
const PAD_MARGIN = 0.02;

/**
 * Where the floor carries a mark that must never be covered: hole lips, booster pads, mover grooves,
 * spinner sweep rings and checkpoint rings (spec §8: they draw above every zone). Level coordinates.
 * Zone views use it to leave their frame and recess off those spots.
 */
export function floorMarks(holes: readonly HoleCut[], objects: readonly LevelObject[]): (x: number, y: number) => boolean {
  const tests: ((x: number, y: number) => boolean)[] = holes.map((h) => (x, y) => Math.hypot(x - h.pos[0], y - h.pos[1]) < h.radius + LIP);
  for (const o of objects) {
    if (o.type === 'booster') {
      // The view turns the pad by rotDeg about world y; local (lx, lz) holds (width, length).
      const a = (o.rotDeg * Math.PI) / 180;
      const [w, l] = o.size;
      tests.push((x, y) => {
        const dx = x - o.pos[0];
        const dz = -(y - o.pos[1]);
        const lx = dx * Math.cos(a) - dz * Math.sin(a);
        const lz = dx * Math.sin(a) + dz * Math.cos(a);
        return Math.abs(lx) < w / 2 + PAD_MARGIN && Math.abs(lz) < l / 2 + PAD_MARGIN;
      });
    } else if (o.type === 'mover') {
      // Same groove as mover.ts: the path extended by the mover's half extent along it.
      const vx = o.to[0] - o.from[0];
      const vy = o.to[1] - o.from[1];
      const len = Math.hypot(vx, vy);
      const ux = len > 1e-6 ? vx / len : 1;
      const uy = len > 1e-6 ? vy / len : 0;
      const dir = Math.atan2(uy, ux);
      const a = (o.rotDeg * Math.PI) / 180;
      const along = (Math.abs(Math.cos(a - dir)) * o.size[0] + Math.abs(Math.sin(a - dir)) * o.size[1]) / 2;
      tests.push((x, y) => {
        const t = Math.max(-along, Math.min(len + along, (x - o.from[0]) * ux + (y - o.from[1]) * uy));
        return Math.hypot(x - (o.from[0] + ux * t), y - (o.from[1] + uy * t)) < GROOVE;
      });
    } else if (o.type === 'spinner') {
      tests.push((x, y) => Math.abs(Math.hypot(x - o.pos[0], y - o.pos[1]) - o.length / 2) < 0.08);
    } else if (o.type === 'checkpoint') {
      tests.push((x, y) => Math.abs(Math.hypot(x - o.pos[0], y - o.pos[1]) - o.radius) < 0.1);
    }
  }
  return (x, y) => tests.some((t) => t(x, y));
}
