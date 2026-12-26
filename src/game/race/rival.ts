import { CONFIG } from '../config';
import type { LevelData } from '../level/schema';
import { rng } from '../look/noise';
import { inputAt } from '../replay/autopilot';
import { GHOST_HZ, type Ghost, type GhostSample } from '../replay/ghost';
import { levelKey } from '../replay/key';
import { snapshot } from '../replay/recorder';
import { Simulation, type SimEvent } from '../sim/simulation';
import type { Keyframes } from '../../levels/solutions';
import { hesitate, perturb } from './humanize';
import { raceTargetMs, type Difficulty } from './types';

const STEP_MS = 1000 / 120;
const PERIOD = 1000 / GHOST_HZ;
const EPS = 1e-6;

/** A generated rival: one tape on the race clock, mistakes and restarts included. */
export interface RivalRun {
  /** Samples on the race clock from 0; `durationMs` is `finishMs`. */
  ghost: Ghost;
  /** Race-clock ms when the rival's last ball is in. */
  finishMs: number;
  targetMs: number;
  /** Failed attempts on the tape. */
  mistakes: number;
  fallback: boolean;
  seed: number;
  /** Fallbacks only: the "thinking" wait before the stored keys. */
  waitMs?: number;
}

interface Frame {
  /** Ms into the attempt. */
  ms: number;
  s: GhostSample;
}

interface Attempt {
  won: boolean;
  /** Ms of this attempt (to the win, the failure or the limit). */
  ms: number;
  /** Goal captures, in ms of this attempt. */
  captured: Map<string, number>;
  /** The sim after every step, from its start. */
  frames: Frame[];
}

/** One tape on the race clock, a sample every 1000 / GHOST_HZ ms. */
class Tape {
  readonly samples: GhostSample[] = [];
  /** Race-clock ms reached so far. */
  endMs = 0;

  /**
   * Adds an attempt that starts at race time `base`, after `hold` ms of the ball resting at the start (the
   * rival's wait: taped, not simulated, so it can never change how the attempt ends). A won attempt's last
   * state closes the tape, so a pose at the finish reads it.
   */
  add(a: Attempt, base: number, hold = 0): void {
    const start = base + hold;
    const end = start + a.ms;
    let f = 0;
    while (this.samples.length * PERIOD <= end + EPS) {
      const t = this.samples.length * PERIOD - start;
      while (f + 1 < a.frames.length && a.frames[f + 1]!.ms <= t + EPS) f++;
      this.samples.push(a.frames[f]!.s);
    }
    if (a.won && (this.samples.length - 1) * PERIOD + EPS < end) this.samples.push(a.frames[a.frames.length - 1]!.s);
    this.endMs = end;
  }

  /** The ghost is hidden until `untilMs` (between a mistake and the next attempt). */
  gap(untilMs: number): void {
    const last = this.samples[this.samples.length - 1];
    while (last && this.samples.length * PERIOD <= untilMs + EPS) this.samples.push({ ...last, gone: true });
    this.endMs = untilMs;
  }
}

const failed = (ev: SimEvent[]) => ev.some((e) => e.type === 'levelFailed' || e.type === 'autoRestart');

/** Plays `keys` on a fresh sim for at most `maxMs`, keeping its state after every step. */
function play(level: LevelData, keys: Keyframes, maxMs: number): Attempt {
  const sim = new Simulation(level);
  const captured = new Map<string, number>();
  const frames: Frame[] = [{ ms: 0, s: snapshot(sim) }];
  const done = (won: boolean, ms: number): Attempt => ({ won, ms, captured, frames });
  try {
    let ms = 0;
    while (ms < maxMs) {
      const ev = sim.step(inputAt(keys, ms));
      ms += STEP_MS;
      frames.push({ ms, s: snapshot(sim) });
      for (const e of ev) if (e.type === 'ballCaptured' && e.kind === 'goal') captured.set(e.ballId, ms);
      if (ev.some((e) => e.type === 'levelWon')) return done(true, ms);
      if (failed(ev)) return done(false, ms);
    }
    return done(false, ms);
  } finally {
    sim.dispose();
  }
}

function build(level: LevelData, tape: Tape, last: Attempt, base: number, d: Difficulty, extra: Omit<RivalRun, 'ghost' | 'finishMs' | 'targetMs'>): RivalRun {
  const finishMs = base + last.ms;
  const ids = level.balls.map((b) => b.id);
  const ghost: Ghost = {
    levelId: level.id,
    levelKey: levelKey(level),
    durationMs: finishMs,
    ballIds: ids,
    capturedAtMs: ids.map((id) => (last.captured.has(id) ? base + last.captured.get(id)! : null)),
    samples: tape.samples,
  };
  return { ghost, finishMs, targetMs: raceTargetMs(level, d), ...extra };
}

/** rng's first draws follow small seeds closely (Park–Miller): spread the seed first. */
function mix(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

const hasMovers = (level: LevelData) => level.objects.some((o) => o.type === 'mover' || o.type === 'spinner');

/** A human copy of the keys at error size `scale` (1 = the difficulty's own jitter and hesitations). */
function variant(keys: Keyframes, r: () => number, d: Difficulty, scale: number): Keyframes {
  const C = CONFIG.race;
  if (scale <= 0) return keys;
  return hesitate(perturb(keys, r, C.jitterMs[d] * scale), r, C.hesitateChance[d] * scale, C.hesitateMs);
}

/** The first of `tries` variants whose dry run ends as wanted, or null. */
function find(level: LevelData, keys: Keyframes, r: () => number, d: Difficulty, scale: number, want: boolean, limit: number): Attempt | null {
  for (let i = 0; i < CONFIG.race.searchTries; i++) {
    const a = play(level, variant(keys, r, d, scale), limit);
    if (a.won === want) return a;
  }
  return null;
}

/**
 * A human-like rival (spec §5.2, §5.5). Each attempt is a seeded human copy of the bot's keys (timing and
 * turn errors, short hesitations). An attempt is a mistake with the difficulty's chance (more on levels
 * with movers): a copy that fails is taped, the ghost hides, and the rival starts over. Otherwise the
 * rival plays a copy that wins, looked for at its error size, then half, then a quarter, then the keys
 * themselves; it waits at the start so that the run ends near the target. A run over target × capFactor
 * is drawn again; after maxRuns, the fallback. Every taped attempt was simulated to its end.
 */
export function makeRival(level: LevelData, keys: Keyframes, d: Difficulty, seed: number): RivalRun {
  const C = CONFIG.race;
  const target = raceTargetMs(level, d);
  const cap = target * C.capFactor;
  const chance = Math.min(1, C.mistakeChance[d] * (hasMovers(level) ? C.moverFactor : 1));
  for (let run = 0; run < C.maxRuns; run++) {
    const r = rng(mix(seed + run * 7919));
    const tape = new Tape();
    let mistakes = 0;
    while (tape.endMs < cap) {
      const base = tape.endMs;
      const limit = Math.min(C.maxAttemptMs, cap - base);
      const miss = mistakes < C.maxMistakes && r() < chance ? find(level, keys, r, d, C.mistakeScale, false, limit) : null;
      if (miss) {
        tape.add(miss, base);
        mistakes++;
        tape.gap(tape.endMs + C.restartGapMs);
        continue;
      }
      let win: Attempt | null = null;
      for (const scale of [1, 0.5, 0.25]) if (!win) win = find(level, keys, r, d, scale, true, limit);
      if (!win) {
        const exact = play(level, keys, limit);
        if (exact.won) win = exact;
      }
      if (!win) break;
      // Aim a little past the target, as a person would (up to half the clean band), never before it:
      // on Hard the target is the star time, which a good player must be able to beat (spec §5.2).
      const aim = target * (1 + r() * (C.cleanBand / 2));
      const hold = Math.max(0, aim - base - win.ms);
      const finish = base + hold + win.ms;
      const clean = mistakes > 0 || Math.abs(finish - target) <= target * C.cleanBand;
      if (finish > cap || !clean) break;
      tape.add(win, base, hold);
      return build(level, tape, win, base + hold, d, { mistakes, fallback: false, seed });
    }
  }
  return fallbackRival(level, keys, d);
}

/**
 * The stored solution, unchanged, after a "thinking" wait: (target − its time), rounded up to waitStepMs,
 * so it never ends before the target (spec §5.5). The wait is taped, so the solution still wins.
 */
export function fallbackRival(level: LevelData, keys: Keyframes, d: Difficulty): RivalRun {
  const C = CONFIG.race;
  const target = raceTargetMs(level, d);
  const plain = play(level, keys, C.maxAttemptMs);
  let wait = Math.max(0, Math.ceil((target - plain.ms) / C.waitStepMs) * C.waitStepMs);
  while (wait + plain.ms < target) wait += C.waitStepMs; // sums of 1000/120 steps fall just short
  const tape = new Tape();
  tape.add(plain, 0, wait);
  return build(level, tape, plain, wait, d, { mistakes: 0, fallback: true, seed: 0, waitMs: wait });
}
