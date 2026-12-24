import type { LevelData } from '../src/game/level/schema';
import { rng } from '../src/game/look/noise';
import { inputAt } from '../src/game/replay/autopilot';
import { Simulation } from '../src/game/sim/simulation';
import type { Keyframes } from '../src/levels/solutions';

const STEP_MS = 1000 / 120;
const JITTER_MS = 80;
const TURN_RAD = (8 * Math.PI) / 180;

const WOBBLE_MS = 250;
/** Wobble keys are added up to this time after the last key (no solution is longer). */
const HORIZON_MS = 30_000;

/**
 * A human-like copy of a solution. Each key moves ±80 ms (order kept); while a key is held, its direction
 * wobbles ±8° and its strength ×0.9–1.1, drawn afresh every 250 ms, so the error averages out instead of
 * drifting the way a constant skew would (a player watching the ball corrects that).
 */
export function perturb(keys: Keyframes, r: () => number): Keyframes {
  let prev = 0;
  const shifted = keys.map(([t, x, y]): [number, number, number] => {
    prev = Math.max(prev, t + (r() * 2 - 1) * JITTER_MS, 0);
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
      const a = (r() * 2 - 1) * TURN_RAD;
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

function wins(level: LevelData, keys: Keyframes, maxMs: number): { won: boolean; ms: number } {
  const sim = new Simulation(level);
  let ms = 0;
  try {
    while (ms < maxMs) {
      sim.step(inputAt(keys, ms));
      ms += STEP_MS;
      if (sim.status === 'won') return { won: true, ms };
      if (sim.status === 'failed') return { won: false, ms };
    }
    return { won: false, ms };
  } finally {
    sim.dispose();
  }
}

/** Share of `runs` perturbed replays that still win (seeded, so always the same for the same solution). */
export function measureTolerance(level: LevelData, keys: Keyframes, runs = 50, seed = 1): number {
  const base = wins(level, keys, 30_000);
  const maxMs = (base.won ? base.ms : 15_000) * 2 + 2000;
  const r = rng(seed);
  let ok = 0;
  for (let i = 0; i < runs; i++) if (wins(level, perturb(keys, r), maxMs).won) ok++;
  return ok / runs;
}
