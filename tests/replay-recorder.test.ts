import { beforeAll, describe, expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import { initPhysics } from '../src/game/physics/world';
import { GhostRecorder } from '../src/game/replay/recorder';
import { ghostClockMs, ghostPoseAt } from '../src/game/replay/pose';
import { playKeys } from '../solver/solve';
import { GHOST_HZ, type Ghost } from '../src/game/replay/ghost';
import { Simulation } from '../src/game/sim/simulation';
import type { LevelData } from '../src/game/level/schema';
import { LAB, WORLD1 } from '../src/levels';
import solutionsJson from '../src/levels/solutions.json';
import type { Solutions } from '../src/levels/solutions';

const SOLUTIONS = Object.fromEntries(Object.entries(solutionsJson as unknown as Solutions).map(([k, v]) => [k, v.keys]));

beforeAll(() => initPhysics());

const PERIOD = 1000 / GHOST_HZ;
type Keys = [number, number, number][];

function inputAt(keys: Keys, ms: number) {
  let cur: [number, number, number] = [0, 0, 0];
  for (const k of keys) if (k[0] <= ms) cur = k;
  return { x: cur[1], y: cur[2], engaged: cur[1] !== 0 || cur[2] !== 0 };
}

/** Plays `keys`, recording; `probe` sees the sim after every step. */
function run(level: LevelData, keys: Keys, probe?: (sim: Simulation, step: number) => void) {
  const sim = new Simulation(level);
  const rec = new GhostRecorder(level);
  let ms = 0;
  let wonAt: number | null = null;
  rec.sample(sim);
  for (let i = 0; i < 30 * 120; i++) {
    const ev = sim.step(inputAt(keys, ms));
    ms += 1000 / 120;
    rec.sample(sim);
    probe?.(sim, i);
    const won = ev.find((e) => e.type === 'levelWon');
    if (won && won.type === 'levelWon') wonAt = won.timeMs;
    if (sim.status === 'won' || sim.status === 'failed') break;
  }
  const ghost = rec.finish(sim);
  return { sim, rec, ghost, wonAt };
}

const lab = (id: string) => LAB.find((l) => l.id === id)!;

describe('ghost recorder', () => {
  test('records about 30 samples per second of play', () => {
    const { ghost, wonAt, sim } = run(WORLD1[0], SOLUTIONS['w1-01']);
    expect(ghost).not.toBeNull();
    expect(ghost!.durationMs).toBe(wonAt);
    const expected = Math.ceil(ghost!.durationMs / PERIOD) + 1;
    expect(Math.abs(ghost!.samples.length - expected)).toBeLessThanOrEqual(1);
    expect(ghost!.levelId).toBe('w1-01');
    expect(ghost!.ballIds).toEqual(WORLD1[0].balls.map((b) => b.id));
    sim.dispose();
  });

  test('finish returns null unless the level was won', () => {
    const { ghost, sim } = run(WORLD1[2], [[0, 0, 1]]);
    expect(sim.status).toBe('failed');
    expect(ghost).toBeNull();
    sim.dispose();
  });

  test('pose at a sample time matches the simulated ball within 1 mm', () => {
    const seen: { t: number; pos: { x: number; y: number; z: number } }[] = [];
    const { ghost, sim } = run(WORLD1[0], SOLUTIONS['w1-01'], (s) => {
      const t = s.timeMs;
      const k = Math.round(t / PERIOD);
      if ([10, 20, 30].includes(k) && Math.abs(k * PERIOD - t) < 0.01 && !seen.some((x) => Math.round(x.t / PERIOD) === k)) {
        seen.push({ t, pos: { ...s.balls()[0].pos } });
      }
    });
    expect(seen.length).toBe(3);
    for (const s of seen) {
      const p = ghostPoseAt(ghost!, s.t).balls[0].pos;
      expect(Math.hypot(p.x - s.pos.x, p.y - s.pos.y, p.z - s.pos.z)).toBeLessThanOrEqual(0.001);
    }
    sim.dispose();
  });

  test('pose before play and after the end', () => {
    const { ghost, sim } = run(WORLD1[0], SOLUTIONS['w1-01']);
    const g = ghost!;
    const start = ghostPoseAt(g, -50);
    expect(start.balls[0].sink).toBe(0);
    expect(start.balls[0].pos.x).toBeCloseTo(g.samples[0].balls[0].p[0], 6);
    expect(start.balls[0].pos.z).toBeCloseTo(g.samples[0].balls[0].p[2], 6);
    expect(ghostPoseAt(g, g.durationMs + 5000).balls[0].sink).toBe(1);
    sim.dispose();
  });

  test('multi-ball ghost sinks each ball at its own capture time', () => {
    const l = lab('lab-10');
    expect(l.balls.length).toBe(3);
    const { ghost, sim } = run(l, SOLUTIONS['lab-10']);
    const g: Ghost = ghost!;
    // lab-10 needs 2 of its 3 balls: the third may stay on the board.
    const times = g.capturedAtMs.filter((t): t is number => t !== null);
    expect(times.length).toBeGreaterThanOrEqual(2);
    expect(new Set(times).size).toBeGreaterThan(1);
    g.capturedAtMs.forEach((t, i) => {
      if (t === null) {
        expect(ghostPoseAt(g, g.durationMs + 5000).balls[i].sink).toBe(0);
        return;
      }
      if (t > 0) expect(ghostPoseAt(g, t - 1).balls[i].sink).toBeLessThan(1);
      expect(ghostPoseAt(g, t + CONFIG.sinkMs + 1).balls[i].sink).toBe(1);
    });
    sim.dispose();
  });

  test('reset clears the previous run', () => {
    const level = WORLD1[0];
    const sim = new Simulation(level);
    const rec = new GhostRecorder(level);
    rec.sample(sim);
    for (let i = 0; i < 240; i++) {
      sim.step({ x: 0, y: 1, engaged: true });
      rec.sample(sim);
    }
    sim.restart();
    rec.reset();
    rec.sample(sim);
    let ms = 0;
    const keys = SOLUTIONS['w1-01'];
    for (let i = 0; i < 30 * 120 && sim.status !== 'won'; i++) {
      sim.step(inputAt(keys, ms));
      ms += 1000 / 120;
      rec.sample(sim);
    }
    const g = rec.finish(sim)!;
    expect(Math.abs(g.samples.length - (Math.ceil(g.durationMs / PERIOD) + 1))).toBeLessThanOrEqual(1);
    sim.dispose();
  });
});

describe('solution ghost clock', () => {
  test('the recording remembers when play began on the board clock', () => {
    // lab-10's script waits 1565 ms before its first tilt: movers have been running all that time.
    const keys = SOLUTIONS['lab-10'];
    expect(keys[0]).toEqual([0, 0, 0]);
    const g = playKeys(lab('lab-10'), keys).ghost!;
    expect(g.startClockMs).toBeGreaterThanOrEqual(keys[1][0]);
    expect(g.startClockMs).toBeLessThanOrEqual(keys[1][0] + 3 * (1000 / 120));
  });

  test('record ghosts follow the player clock, solution ghosts the board clock', () => {
    const g = { ...playKeys(WORLD1[0], SOLUTIONS['w1-01']).ghost!, startClockMs: 500 };
    expect(ghostClockMs(g, 'record', 1200, 4000)).toBe(1200);
    expect(ghostClockMs(g, 'solution', 1200, 4000)).toBe(3500);
    expect(ghostClockMs({ ...g, startClockMs: undefined }, 'solution', 1200, 4000)).toBe(4000);
  });
});

describe('the end of a ghost', () => {
  test('the last ball sinks over sinkMs instead of vanishing at the end', () => {
    const g = playKeys(WORLD1[0], SOLUTIONS['w1-01']).ghost!;
    const cap = g.capturedAtMs[0]!;
    expect(Math.abs(cap - g.durationMs)).toBeLessThan(50);
    const mid = ghostPoseAt(g, cap + CONFIG.sinkMs / 2).balls[0].sink;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(ghostPoseAt(g, cap + CONFIG.sinkMs + 1).balls[0].sink).toBe(1);
  });

  test('after the end the ghost tilt returns to level', () => {
    const g = playKeys(WORLD1[0], SOLUTIONS['w1-01']).ghost!;
    expect(Math.hypot(ghostPoseAt(g, g.durationMs - 50).tilt.x, ghostPoseAt(g, g.durationMs - 50).tilt.y)).toBeGreaterThan(0.05);
    const t = ghostPoseAt(g, g.durationMs + 1).tilt;
    expect(t).toEqual({ x: 0, y: 0 });
  });
});
