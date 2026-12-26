import { expect, test } from 'vitest';
import { hesitate, perturb } from '../src/game/race/humanize';
import { rng } from '../src/game/look/noise';
import { ghostClockMs, ghostPoseAt } from '../src/game/replay/pose';
import type { Ghost } from '../src/game/replay/ghost';
import type { Keyframes } from '../src/levels/solutions';

const KEYS: Keyframes = [[0, 0, 1], [800, 1, 0], [1500, 0, -1], [2600, 0, 0]];

test('perturb keeps key order and moves each key at most jitterMs', () => {
  const out = perturb(KEYS, rng(5), 80);
  for (let i = 1; i < out.length; i++) expect(out[i]![0]).toBeGreaterThanOrEqual(out[i - 1]![0]);
  // The first emitted key of each source key is its moved start.
  const starts = KEYS.map(([t]) => out.find(([k]) => Math.abs(k - t) <= 80 + 1e-9));
  for (const s of starts) expect(s).toBeDefined();
});

test('hesitate keeps order and adds only zero-tilt holds', () => {
  const out = hesitate(KEYS, rng(3), 1, [250, 700]);
  expect(out.length).toBe(KEYS.length * 2 - 1);
  for (let i = 1; i < out.length; i++) expect(out[i]![0]).toBeGreaterThanOrEqual(out[i - 1]![0]);
  let added = 0;
  for (let i = 1; i < KEYS.length; i++) {
    const hold = out[2 * i - 1]!;
    const next = out[2 * i]!;
    expect([hold[1], hold[2]]).toEqual([0, 0]);
    const len = next[0] - hold[0];
    expect(len).toBeGreaterThanOrEqual(250);
    expect(len).toBeLessThanOrEqual(700);
    added += len;
  }
  expect(out[out.length - 1]![0]).toBeCloseTo(KEYS[KEYS.length - 1]![0] + added);
});

const twoBalls: Ghost = {
  levelId: 'x',
  levelKey: 'x',
  durationMs: 1000,
  ballIds: ['a', 'b'],
  capturedAtMs: [null, null],
  samples: [
    { tilt: [0, 0], balls: [{ p: [0, 0.3, 0], q: [0, 0, 0, 1] }, { p: [1, 0.3, 0], q: [0, 0, 0, 1] }] },
    { tilt: [0, 0], balls: [{ p: [0, 0.3, 0], q: [0, 0, 0, 1] }, { p: [1, 0.3, 0], q: [0, 0, 0, 1] }], gone: true },
    { tilt: [0, 0], balls: [{ p: [0, 0.3, 0], q: [0, 0, 0, 1] }, { p: [1, 0.3, 0], q: [0, 0, 0, 1] }] },
  ],
};

test('a gone sample hides every ball', () => {
  expect(ghostPoseAt(twoBalls, 1).balls.map((b) => b.sink)).toEqual([0, 0]);
  expect(ghostPoseAt(twoBalls, 1000 / 30 + 1).balls.map((b) => b.sink)).toEqual([1, 1]);
});

test('the race ghost runs on the race clock', () => {
  expect(ghostClockMs(twoBalls, 'race', 111, 222, 333)).toBe(333);
});
