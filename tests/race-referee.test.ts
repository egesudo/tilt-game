import { expect, test } from 'vitest';
import { RaceReferee, type RaceSignal } from '../src/game/race/referee';
import type { RivalRun } from '../src/game/race/rival';
import { cueLength, cuePriority } from '../src/game/audio/sfx';

const DT = 1000 / 120;
const run: RivalRun = {
  ghost: { levelId: 'x', levelKey: 'x', durationMs: 5000, ballIds: ['b1'], capturedAtMs: [4800], samples: [] },
  finishMs: 5000,
  targetMs: 5000,
  mistakes: 0,
  fallback: false,
  seed: 1,
};

/** Ticks `ms` of steps; returns every signal. */
function ticks(r: RaceReferee, ms: number, introDone = true): RaceSignal[] {
  const out: RaceSignal[] = [];
  for (let t = 0; t < ms - 1e-6; t += DT) out.push(...r.tick(DT, introDone));
  return out;
}

function running(): RaceReferee {
  const r = new RaceReferee();
  r.setRival(run);
  ticks(r, 3000 + DT);
  expect(r.phase).toBe('running');
  return r;
}

test('nothing moves before the rival and the intro', () => {
  const r = new RaceReferee();
  expect(ticks(r, 2000)).toEqual([]);
  r.setRival(run);
  expect(ticks(r, 2000, false)).toEqual([]);
  expect(r.phase).toBe('intro');
  expect(r.clockMs).toBe(0);
  expect(r.countdown).toBeNull();
});

test('the countdown runs 3-2-1-go over three seconds', () => {
  const r = new RaceReferee();
  r.setRival(run);
  const seen: { n: number; at: number }[] = [];
  let at = 0;
  for (let i = 0; i < 3 * 120 + 2; i++) {
    for (const s of r.tick(DT, true)) if (s.type === 'count') seen.push({ n: s.n, at });
    if (r.phase === 'countdown') expect(r.clockMs).toBe(0);
    at += DT;
  }
  expect(seen.map((s) => s.n)).toEqual([3, 2, 1, 0]);
  expect(seen.map((s) => Math.round(s.at / 1000))).toEqual([0, 1, 2, 3]);
  expect(r.phase).toBe('running');
  expect(r.countdown).toBe(0);
});

test('a trap or a fall restarts only the player and the clock runs on', () => {
  const r = running();
  const before = r.clockMs;
  expect(r.onSim([{ type: 'levelFailed', reason: 'fall', timeMs: 900, moves: 1 }])).toEqual([{ type: 'playerRestart' }]);
  r.tick(DT, true);
  expect(r.clockMs).toBeGreaterThan(before);
  expect(r.phase).toBe('running');
});

test('the player wins before the rival', () => {
  const r = running();
  ticks(r, 4000);
  const out = r.onSim([{ type: 'levelWon', timeMs: 3000, moves: 2 }]);
  expect(out).toEqual([{ type: 'raceWon', youMs: r.clockMs, rivalMs: 5000 }]);
  expect(r.clockMs).toBeCloseTo(4000, 0);
  expect(r.phase).toBe('won');
  expect(r.tick(DT, true)).toEqual([]);
});

test("the rival's goal is signalled once", () => {
  const r = running();
  const out = ticks(r, 4900);
  expect(out.filter((s) => s.type === 'rivalGoal')).toEqual([{ type: 'rivalGoal', ballId: 'b1' }]);
});

test('the rival finishing first ends the race, and a tie goes to the rival', () => {
  const r = running();
  const out = ticks(r, 5000);
  expect(out.filter((s) => s.type === 'raceLost')).toEqual([{ type: 'raceLost', rivalMs: 5000 }]);
  expect(r.phase).toBe('lost');
  expect(r.onSim([{ type: 'levelWon', timeMs: 5000, moves: 2 }])).toEqual([]);
});

test('the race sounds are short event sounds', () => {
  for (const c of [{ kind: 'count', go: false }, { kind: 'count', go: true }, { kind: 'rivalGoal' }, { kind: 'raceLost' }] as const) {
    expect(cueLength(c)).toBe(0.6);
    expect(cuePriority(c)).toBe(2);
  }
});
