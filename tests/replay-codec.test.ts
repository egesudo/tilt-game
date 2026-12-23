import { describe, expect, test } from 'vitest';
import { decodeGhost, encodeGhost, fromBase64, toBase64 } from '../src/game/replay/codec';
import { GHOST_HZ, type Ghost, type GhostSample } from '../src/game/replay/ghost';
import { levelKey } from '../src/game/replay/key';
import { WORLD1 } from '../src/levels';

const R = 0.3;

/** One ball rolling on a circle of radius 3 at 2 units/s, its rotation following the roll. */
function circleGhost(seconds: number, balls = 1): Ghost {
  const n = Math.round(seconds * GHOST_HZ) + 1;
  const samples: GhostSample[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / GHOST_HZ;
    const tilt: [number, number] = [0.2 * Math.sin(t), 0.15 * Math.cos(t * 0.7)];
    const ballPoses = [];
    for (let b = 0; b < balls; b++) {
      const a = (2 / 3) * t + b;
      const p: [number, number, number] = [3 * Math.cos(a), R, 3 * Math.sin(a)];
      // Rolling: angle travelled / radius around the tangent axis.
      const ang = ((2 * t) / R) * 0.5;
      const ax = [-Math.sin(a), 0, Math.cos(a)];
      const s = Math.sin(ang);
      ballPoses.push({ p, q: [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang)] as [number, number, number, number] });
    }
    samples.push({ tilt, balls: ballPoses });
  }
  return {
    levelId: 'lab-10',
    levelKey: 'deadbeef',
    durationMs: Math.round(seconds * 1000),
    ballIds: Array.from({ length: balls }, (_, b) => `b${b}`),
    capturedAtMs: Array.from({ length: balls }, () => null),
    samples,
  };
}

function expectClose(a: Ghost, b: Ghost) {
  expect(b.levelId).toBe(a.levelId);
  expect(b.levelKey).toBe(a.levelKey);
  expect(b.durationMs).toBe(a.durationMs);
  expect(b.ballIds).toEqual(a.ballIds);
  expect(b.capturedAtMs).toEqual(a.capturedAtMs);
  expect(b.samples.length).toBe(a.samples.length);
  let maxP = 0;
  let maxQ = 0;
  let maxT = 0;
  a.samples.forEach((s, i) => {
    const o = b.samples[i];
    for (let k = 0; k < 2; k++) maxT = Math.max(maxT, Math.abs(s.tilt[k] - o.tilt[k]));
    s.balls.forEach((bp, j) => {
      for (let k = 0; k < 3; k++) maxP = Math.max(maxP, Math.abs(bp.p[k] - o.balls[j].p[k]));
      for (let k = 0; k < 4; k++) maxQ = Math.max(maxQ, Math.abs(bp.q[k] - o.balls[j].q[k]));
    });
  });
  expect(maxP).toBeLessThanOrEqual(0.001);
  expect(maxQ).toBeLessThanOrEqual(0.01);
  expect(maxT).toBeLessThanOrEqual(0.001);
}

describe('ghost codec', () => {
  test('round trip keeps position within 1 mm and quaternion within 0.01', async () => {
    const g = circleGhost(60);
    const back = await decodeGhost(await encodeGhost(g));
    expect(back).not.toBeNull();
    expectClose(g, back!);
  });

  test('60 s single-ball ghost is at most 12 KB', async () => {
    const bytes = await encodeGhost(circleGhost(60));
    expect(bytes.length).toBeLessThanOrEqual(12 * 1024);
  });

  test('multi-ball ghost keeps each ball and its capture time', async () => {
    const g = { ...circleGhost(5, 3), capturedAtMs: [1200, null, 3400] };
    const back = await decodeGhost(await encodeGhost(g));
    expectClose(g, back!);
  });

  test('decode rejects garbage without throwing', async () => {
    const good = await encodeGhost(circleGhost(3));
    const junk = new Uint8Array(200).map((_, i) => (i * 97 + 13) & 255);
    const wrongMagic = good.slice();
    wrongMagic[3] = '2'.charCodeAt(0);
    const cases = [new Uint8Array(0), junk, good.slice(0, Math.floor(good.length / 2)), wrongMagic, good.slice(0, 6)];
    for (const c of cases) expect(await decodeGhost(c)).toBeNull();
  });

  test('uncompressed fallback decodes', async () => {
    const g = circleGhost(4, 2);
    const saved = globalThis.CompressionStream;
    let bytes: Uint8Array;
    try {
      (globalThis as { CompressionStream?: unknown }).CompressionStream = undefined;
      bytes = await encodeGhost(g);
    } finally {
      globalThis.CompressionStream = saved;
    }
    expect(bytes[4] & 1).toBe(0);
    expectClose(g, (await decodeGhost(bytes))!);
  });

  test('base64 round trip', () => {
    const b = new Uint8Array(300).map((_, i) => (i * 31) & 255);
    expect(fromBase64(toBase64(b))).toEqual(b);
  });
});

describe('levelKey', () => {
  test('levelKey changes when the level changes', () => {
    const k = levelKey(WORLD1[0]);
    expect(k).toBe(levelKey(WORLD1[0]));
    expect(k).toMatch(/^[0-9a-f]{8}$/);
    const moved = structuredClone(WORLD1[0]);
    moved.holes[0].pos = [moved.holes[0].pos[0] + 0.5, moved.holes[0].pos[1]];
    expect(levelKey(moved)).not.toBe(k);
  });
});

describe('levelKey ignores what does not change play', () => {
  test('par, name and hint changes keep the key', () => {
    const k = levelKey(WORLD1[0]);
    const l = structuredClone(WORLD1[0]);
    l.par = { timeSec: 99, moves: 9 };
    l.name = { tr: 'Başka', en: 'Other' };
    l.hint = { tr: 'İpucu', en: 'Hint' };
    expect(levelKey(l)).toBe(k);
  });
});

test('encodeGhost can skip compression on request', async () => {
  const g = circleGhost(2);
  const bytes = await encodeGhost(g, { compress: false });
  expect(bytes[4] & 1).toBe(0);
  expectClose(g, (await decodeGhost(bytes))!);
});

test('startClockMs survives a round trip and may be absent', async () => {
  const g = { ...circleGhost(2), startClockMs: 1573.3 };
  expect((await decodeGhost(await encodeGhost(g)))!.startClockMs).toBeCloseTo(1573.3, 6);
  expect((await decodeGhost(await encodeGhost(circleGhost(2))))!.startClockMs).toBeUndefined();
});
