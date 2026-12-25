import { rng } from '../src/game/look/noise';
import type { LevelData } from '../src/game/level/schema';
import { inputAt } from '../src/game/replay/autopilot';
import { Simulation } from '../src/game/sim/simulation';
import type { Keyframes } from '../src/levels/solutions';
import { verdict } from './solve';

/**
 * Parkur's bot. A rail-less path needs steering the whole way, so an open-loop script with dozens of keys is
 * as brittle as its worst key: the open-loop tolerance (tolerance.ts) reads near 0 on every path level. This
 * pilot steers like a player instead: it follows the designer's route (solver/paths.json, axis-aligned
 * points from the ball to the goal), easing off before each corner, and its tolerance is the share of noisy
 * runs (late, mis-seen, wobbly hands) that still win.
 */
export interface PilotStyle {
  /** Top speed along the path, units/s. */
  vmax: number;
  /** How often the tilt is re-chosen, ms. */
  period: number;
  /** Steering back toward the path's middle, per unit off it. */
  kp: number;
}
/** solver/paths.json: the route, the fastest style whose clean flight wins (the stored solution, so par) and the most tolerant one (the tolerance: a player picks their own pace). */
/**
 * A wait (Plan 8): steer to `at` and hold there until the named mover or spinner is farther than `radius`
 * from `clear` and moving away (as the pilot sees it, late like a player), then go on.
 */
export interface WaitStep {
  at: [number, number];
  until: { object: string; clear: [number, number]; radius: number };
}
export type RouteStep = [number, number] | WaitStep;
const pointOf = (s: RouteStep): [number, number] => (Array.isArray(s) ? s : s.at);

export interface PathPlan {
  route: RouteStep[];
  fast: PilotStyle;
  steady: PilotStyle;
}
type Flight = PilotStyle & { route: RouteStep[] };

const GRID = [-1, -0.6, -0.3, 0, 0.3, 0.6, 1];
const snap = (v: number) => GRID.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
const clamp = (v: number, a = 1) => Math.max(-a, Math.min(a, v));
const STEP_MS = 1000 / 120;
/** The human model for tolerance: reaction delay, how far off the ball is seen, and hand wobble (as in tolerance.ts). */
export interface Human {
  delayMs: number;
  seeErr: number;
  turnRad: number;
  strength: number;
  gainErr: number;
}
/** Calibrated so the ten Parkur drafts spread across the curve's bands (a 0.3 s reaction is a person's). */
export const HUMAN: Human = { delayMs: 300, seeErr: 0.24, turnRad: (16 * Math.PI) / 180, strength: 0.2, gainErr: 0.4 };

/** Flies the route once. With `r`, plays as a noisy human (no keys are kept then). */
export function fly(level: LevelData, plan: Flight, r?: () => number, maxSec = 60, human: Human = HUMAN): { result: 'won' | 'failed' | 'timeout'; keys: Keyframes; timeMs: number; moves: number } {
  const sim = new Simulation(level);
  const keys: Keyframes = [];
  const seen: { x: number; y: number; vx: number; vy: number }[] = [];
  const u = () => (r ? r() * 2 - 1 : 0);
  const gain = 1 + u() * human.gainErr;
  const errX = u() * human.seeErr;
  const errY = u() * human.seeErr;
  const lag = r ? Math.round(human.delayMs / STEP_MS) : 0;
  const every = Math.max(1, Math.round(plan.period / STEP_MS));
  const route = plan.route.map(pointOf);
  const waits = plan.route.map((s) => (Array.isArray(s) ? null : s.until));
  /** Per step: whether each wait's obstacle is clear (seen later, with the lag). */
  const clearSeen: boolean[] = [];
  let lastDist = Infinity;
  const obstacleDist = (u: WaitStep['until']): number => {
    const st = sim.objectStates().get(u.object);
    const o = level.objects.find((x) => x.id === u.object);
    if (!st || !o) return Infinity;
    if (o.type === 'spinner') {
      // Distance from `clear` to the arm: a segment through the hub, `length` long, at its angle.
      const a = ((st.rotDeg ?? 0) * Math.PI) / 180;
      const [hx, hy] = o.pos;
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      const t = Math.max(-o.length / 2, Math.min(o.length / 2, (u.clear[0] - hx) * dx + (u.clear[1] - hy) * dy));
      return Math.hypot(u.clear[0] - (hx + t * dx), u.clear[1] - (hy + t * dy));
    }
    const p = st.pos ?? (o.type === 'mover' ? o.from : [Infinity, Infinity]);
    return Math.hypot(p[0] - u.clear[0], p[1] - u.clear[1]);
  };
  let wp = 1;
  let ms = 0;
  let input = { x: 0, y: 0, engaged: true };
  try {
    for (let i = 0; i < maxSec * 120; i++) {
      const b = sim.physics.getBall(level.balls[0]!.id);
      if (b) seen.push({ x: b.pos.x, y: -b.pos.z, vx: b.vel.x, vy: -b.vel.z });
      const w = waits[wp];
      if (w) {
        const d = obstacleDist(w);
        clearSeen.push(d > w.radius && d >= lastDist);
        lastDist = d;
      } else {
        clearSeen.push(true);
        lastDist = Infinity;
      }
      if (i % every === 0 && seen.length) {
        const s = seen[Math.max(0, seen.length - 1 - lag)]!;
        const x = s.x + errX;
        const y = s.y + errY;
        const [tx, ty] = route[wp]!;
        const [ax, ay] = route[wp - 1]!;
        const horiz = ay === ty && ax !== tx;
        const last = wp === route.length - 1;
        const along = horiz ? tx - x : ty - y;
        const off = horiz ? ty - y : tx - x;
        const vAlong = horiz ? s.vx : s.vy;
        const vOff = horiz ? s.vy : s.vx;
        const want = clamp(along * (last ? 0.8 : 1.2), plan.vmax);
        const a = clamp((want - vAlong) * 1.2 * gain);
        const p = clamp((off * plan.kp - vOff) * gain, 0.6);
        let ix = horiz ? a : p;
        let iy = horiz ? p : a;
        if (r) {
          const t = u() * human.turnRad;
          const m = 1 + u() * human.strength;
          [ix, iy] = [(ix * Math.cos(t) - iy * Math.sin(t)) * m, (ix * Math.sin(t) + iy * Math.cos(t)) * m];
          input = { x: clamp(ix), y: clamp(iy), engaged: true };
        } else {
          const k: [number, number, number] = [Math.round(ms), snap(ix), snap(iy)];
          const prev = keys[keys.length - 1];
          if (!prev || prev[1] !== k[1] || prev[2] !== k[2]) keys.push(k);
        }
        const go = !waits[wp] || clearSeen[Math.max(0, clearSeen.length - 1 - lag)]!;
        if (!last && Math.abs(along) < 0.35 && go) {
          wp++;
          lastDist = Infinity;
        }
      }
      const ev = sim.step(r ? input : inputAt(keys, ms));
      ms += STEP_MS;
      const v = verdict(ev);
      if (v) return { result: v, keys, timeMs: sim.timeMs, moves: sim.moves };
    }
    return { result: 'timeout', keys, timeMs: sim.timeMs, moves: sim.moves };
  } finally {
    sim.dispose();
  }
}

/** Share of `runs` noisy human flights that win (seeded, so always the same for the same plan). */
export function pathTolerance(level: LevelData, plan: Flight, runs = 50, seed = 1, human: Human = HUMAN): number {
  const r = rng(seed);
  let won = 0;
  for (let i = 0; i < runs; i++) if (fly(level, plan, r, 60, human).result === 'won') won++;
  return Math.round((won / runs) * 100) / 100;
}

export const STYLES: PilotStyle[] = [0.8, 1.2, 1.6, 2.2, 3].flatMap((vmax) => [250, 400].flatMap((period) => [0.8, 1.5].map((kp) => ({ vmax, period, kp }))));

/** The design loop's pick (see PathPlan); null when no style's clean flight wins. */
export function pickStyles(level: LevelData, route: RouteStep[], runs = 20): { fast: PilotStyle; steady: PilotStyle; timeMs: number; tolerance: number } | null {
  let fast: { style: PilotStyle; timeMs: number } | null = null;
  let steady: { style: PilotStyle; tolerance: number } | null = null;
  for (const style of STYLES) {
    const clean = fly(level, { ...style, route });
    if (clean.result !== 'won') continue;
    if (!fast || clean.timeMs < fast.timeMs) fast = { style, timeMs: clean.timeMs };
    const tolerance = pathTolerance(level, { ...style, route }, runs);
    if (!steady || tolerance > steady.tolerance) steady = { style, tolerance };
  }
  return fast && steady ? { fast: fast.style, steady: steady.style, timeMs: fast.timeMs, tolerance: steady.tolerance } : null;
}
