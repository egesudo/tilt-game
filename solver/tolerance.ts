import type { LevelData } from '../src/game/level/schema';
import { rng } from '../src/game/look/noise';
import { inputAt } from '../src/game/replay/autopilot';
import { Simulation } from '../src/game/sim/simulation';
import { verdict } from './solve';
import { perturb } from '../src/game/race/humanize';

export { perturb };
import type { Keyframes } from '../src/levels/solutions';

const STEP_MS = 1000 / 120;

function wins(level: LevelData, keys: Keyframes, maxMs: number): { won: boolean; ms: number } {
  const sim = new Simulation(level);
  let ms = 0;
  try {
    while (ms < maxMs) {
      const v = verdict(sim.step(inputAt(keys, ms)));
      ms += STEP_MS;
      if (v) return { won: v === 'won', ms };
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

const CENTRE_STEP_MS = 50;
const CENTRE_REACH_MS = 1500;
const MAX_MISSES = 2;

/**
 * A person aims for the middle of each timing window, not its edge (where the bot's fastest line sits).
 * Each switch after the first is moved, with every switch after it, to the middle of the run of shifts
 * (50 ms steps, up to ±1.5 s, over pin-holes of up to two losing steps) that still win. Tolerance is measured on this centred line.
 */
export function centre(level: LevelData, keys: Keyframes): Keyframes {
  let cur: Keyframes = keys.map((k) => [...k] as [number, number, number]);
  const base = wins(level, cur, 30_000);
  if (!base.won) return cur;
  const maxMs = base.ms * 2 + 2000;
  for (let i = 1; i < cur.length; i++) {
    const shifted = (d: number): Keyframes => cur.map(([t, x, y], j) => [j >= i ? t + d : t, x, y]);
    const ok = (d: number) => cur[i][0] + d > cur[i - 1][0] && wins(level, shifted(d), maxMs).won;
    // Walk outward, stepping over up to two losing shifts: physics leaves pin-holes inside a window.
    const edge = (dir: number) => {
      let last = 0;
      for (let d = dir * CENTRE_STEP_MS, miss = 0; Math.abs(d) <= CENTRE_REACH_MS && miss <= MAX_MISSES; d += dir * CENTRE_STEP_MS) {
        if (ok(d)) {
          last = d;
          miss = 0;
        } else miss++;
      }
      return last;
    };
    const lo = edge(-1);
    const hi = edge(1);
    cur = shifted(Math.round((lo + hi) / 2 / CENTRE_STEP_MS) * CENTRE_STEP_MS);
  }
  return cur;
}
