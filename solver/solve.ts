import type { LevelData } from '../src/game/level/schema';
import { rng } from '../src/game/look/noise';
import { GhostRecorder } from '../src/game/replay/recorder';
import type { Ghost } from '../src/game/replay/ghost';
import { Simulation, type SimEvent } from '../src/game/sim/simulation';
import type { Keyframes } from '../src/levels/solutions';
import { inputAt } from '../src/game/replay/autopilot';

export { inputAt };

const STEP_MS = 1000 / 120;
const VALUES = [-1, -0.6, -0.3, 0, 0.3, 0.6, 1];
const MAX_KEYS = 6;


/** Plays a keyframe script headless and records its ghost (null unless won). */
/**
 * How one step's events end a scripted replay. A ball off the board counts as a loss: the game
 * restarts the level and its autopilot from zero, so a script that only wins after a fall would
 * loop that fall on screen.
 */
export function verdict(ev: SimEvent[]): 'won' | 'failed' | null {
  if (ev.some((e) => e.type === 'levelWon')) return 'won';
  if (ev.some((e) => e.type === 'levelFailed' || e.type === 'autoRestart')) return 'failed';
  return null;
}

export function playKeys(
  level: LevelData,
  keys: Keyframes,
  maxSec = 30,
): { result: 'won' | 'failed' | 'timeout'; timeMs: number; moves: number; ghost: Ghost | null } {
  const sim = new Simulation(level);
  const rec = new GhostRecorder(level);
  rec.sample(sim);
  let ms = 0;
  let result: 'won' | 'failed' | 'timeout' = 'timeout';
  try {
    for (let i = 0; i < maxSec * 120; i++) {
      const ev = sim.step(inputAt(keys, ms));
      ms += STEP_MS;
      rec.sample(sim, ms);
      const v = verdict(ev);
      if (v) { result = v; break; }
    }
    return { result, timeMs: sim.timeMs, moves: sim.moves, ghost: rec.finish(sim) };
  } finally {
    sim.dispose();
  }
}

function randomKeys(r: () => number): Keyframes {
  const pick = () => VALUES[Math.floor(r() * VALUES.length)];
  const n = 1 + Math.floor(r() * MAX_KEYS);
  const keys: Keyframes = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    keys.push([t, pick(), pick()]);
    t += 250 + Math.round(r() * 2250);
  }
  keys.push([t, 0, 0]);
  return keys;
}

function mutate(base: Keyframes, r: () => number): Keyframes {
  const keys = base.map((k) => [...k] as [number, number, number]);
  const i = Math.floor(r() * keys.length);
  if (r() < 0.5 && i > 0) {
    keys[i][0] = Math.max(keys[i - 1][0] + 50, keys[i][0] + Math.round((r() - 0.5) * 600));
    for (let j = i + 1; j < keys.length; j++) keys[j][0] = Math.max(keys[j][0], keys[j - 1][0] + 50);
  } else {
    keys[i][1 + Math.floor(r() * 2)] = VALUES[Math.floor(r() * VALUES.length)];
  }
  return keys;
}

/**
 * Seeded random search: the plain holds first (a one-idea level is solved by one), then random
 * scripts and mutations of the best so far. `start` is tried first and only replaced by a faster win.
 */
export function searchSolution(
  level: LevelData,
  opts: { seed: number; tries: number; start?: Keyframes },
): { keys: Keyframes; timeMs: number; moves: number } | null {
  const r = rng(opts.seed);
  type Found = { keys: Keyframes; timeMs: number; moves: number };
  let best: Found | null = null;
  const consider = (keys: Keyframes) => {
    const limit = best ? Math.ceil(best.timeMs / 1000) + 1 : 30;
    const p = playKeys(level, keys, limit);
    if (p.result === 'won' && (!best || p.timeMs < best.timeMs)) best = { keys, timeMs: p.timeMs, moves: p.moves };
  };
  if (opts.start) consider(opts.start);
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) if (x || y) consider([[0, x, y]]);
  for (let i = 0; i < opts.tries; i++) {
    const cur = best as Found | null; // assigned inside `consider`, which narrowing cannot see
    consider(cur && r() < 0.5 ? mutate(cur.keys, r) : randomKeys(r));
  }
  return best as Found | null;
}

/** Plan 2 rule: solution time × 1.5 rounded up, moves + 1. */
export function suggestPar(timeMs: number, moves: number): { timeSec: number; moves: number } {
  return { timeSec: Math.ceil((timeMs * 1.5) / 1000), moves: moves + 1 };
}
