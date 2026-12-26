import { beforeAll, describe, expect, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { CONFIG } from '../src/game/config';
import { WORLDS } from '../src/levels';
import solutions from '../src/levels/solutions.json';
import type { Solutions } from '../src/levels/solutions';
import { fallbackRival, makeRival } from '../src/game/race/rival';
import { DIFFICULTIES } from '../src/game/race/types';
import { Simulation } from '../src/game/sim/simulation';
import { inputAt } from '../src/game/replay/autopilot';
import { verdict } from '../solver/solve';

beforeAll(() => initPhysics());

const SOL = solutions as unknown as Solutions;
const ALL = WORLDS.flatMap((w) => w.levels);
const L = (id: string) => ALL.find((l) => l.id === id)!;
const K = (id: string) => SOL[id]!.keys;

function wins(id: string, keys: [number, number, number][]): boolean {
  const sim = new Simulation(L(id));
  try {
    for (let ms = 0; ms < 60_000; ms += 1000 / 120) {
      const v = verdict(sim.step(inputAt(keys, ms)));
      if (v) return v === 'won';
    }
    return false;
  } finally {
    sim.dispose();
  }
}

describe('rival', { timeout: 120_000 }, () => {
  test('the same seed gives the same run', () => {
    expect(makeRival(L('w1-01'), K('w1-01'), 'medium', 42)).toEqual(makeRival(L('w1-01'), K('w1-01'), 'medium', 42));
  });

  test('an error-free run ends near the target', () => {
    for (const id of ['w1-01', 'w4-01']) {
      for (const d of DIFFICULTIES) {
        let found = false;
        for (let seed = 1; seed <= 20 && !found; seed++) {
          const r = makeRival(L(id), K(id), d, seed);
          if (r.mistakes !== 0 || r.fallback) continue;
          found = true;
          expect(r.finishMs, `${id} ${d} seed ${seed}`).toBeGreaterThanOrEqual(r.targetMs * (1 - CONFIG.race.cleanBand));
          expect(r.finishMs, `${id} ${d} seed ${seed}`).toBeLessThanOrEqual(r.targetMs * (1 + CONFIG.race.cleanBand));
        }
        expect(found, `${id} ${d}`).toBe(true);
      }
    }
  });

  test('no rival run finishes before its target (Hard: the star time)', () => {
    const early: string[] = [];
    for (const id of ['w1-01', 'w2-05', 'w4-01'])
      for (const d of DIFFICULTIES)
        for (let seed = 1; seed <= 12; seed++) {
          const r = makeRival(L(id), K(id), d, seed);
          if (r.finishMs < r.targetMs - 1e-6) early.push(`${id} ${d} ${seed} ${Math.round(r.finishMs)} < ${r.targetMs}`);
        }
    expect(early).toEqual([]);
  });

  test('easier rivals are slower', () => {
    const median = (d: (typeof DIFFICULTIES)[number]) => {
      const t = Array.from({ length: 9 }, (_, i) => makeRival(L('w1-01'), K('w1-01'), d, i + 1).finishMs).sort((a, b) => a - b);
      return t[4]!;
    };
    const [e, m, h] = DIFFICULTIES.map(median);
    expect(e).toBeGreaterThan(m!);
    expect(m).toBeGreaterThan(h!);
  });

  test('a run that would pass twice the target is regenerated, then the fallback is used', () => {
    expect(makeRival(L('w1-01'), K('w1-01'), 'hard', 1).fallback).toBe(false);
    const cap = CONFIG.race.capFactor;
    try {
      (CONFIG.race as { capFactor: number }).capFactor = 0.5;
      expect(makeRival(L('w1-01'), K('w1-01'), 'hard', 1).fallback).toBe(true);
    } finally {
      (CONFIG.race as { capFactor: number }).capFactor = cap;
    }
  });

  test('mistakes are on the tape, a fall shown before the ghost hides', () => {
    let shown = false;
    for (let seed = 1; seed <= 20 && !shown; seed++) {
      const r = makeRival(L('w4-10'), K('w4-10'), 'easy', seed);
      if (r.mistakes < 1) continue;
      const s = r.ghost.samples;
      expect(s.some((x) => x.gone), `seed ${seed}`).toBe(true);
      for (let i = 1; i < s.length; i++) if (s[i]!.gone && !s[i - 1]!.gone && s[i - 1]!.balls[0]!.p[1] < -0.6) shown = true;
    }
    expect(shown).toBe(true);
  });

  test('every ball of a multi-ball level is taped, and as many as the goal asks are in at the finish', () => {
    const r = makeRival(L('w3-09'), K('w3-09'), 'medium', 5);
    expect(r.ghost.ballIds.length).toBe(3);
    const ins = r.ghost.capturedAtMs.filter((c): c is number => c !== null);
    expect(ins.length).toBeGreaterThanOrEqual(L('w3-09').goal.minBalls ?? 3);
    for (const c of ins) expect(c).toBeLessThanOrEqual(r.finishMs);
    expect(r.ghost.durationMs).toBe(r.finishMs);
  });
});

describe('fallback', { timeout: 600_000 }, () => {
  test('the fallback never finishes under the star time and always wins', () => {
    const bad: string[] = [];
    for (const l of ALL) {
      for (const d of DIFFICULTIES) {
        const r = fallbackRival(l, K(l.id), d);
        // The wait is taped before an unchanged run of the stored keys, which must win as they are.
        const ok = r.finishMs >= (l.par?.timeSec ?? 0) * 1000 && r.fallback && wins(l.id, K(l.id)) && r.ghost.capturedAtMs.some((c) => c !== null && c >= (r.waitMs ?? 0));
        if (!ok) bad.push(`${l.id} ${d} ${Math.round(r.finishMs)} wait ${r.waitMs}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
