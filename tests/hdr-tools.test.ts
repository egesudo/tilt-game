import { expect, test } from 'vitest';
// @ts-expect-error — build-script modules are plain ESM without types
import { decodeRGBE } from '../scripts/lib/rgbe.mjs';
// @ts-expect-error — build-script modules are plain ESM without types
import { fitToneCurve } from '../scripts/lib/tone.mjs';

const header = (w: number, h: number) => new TextEncoder().encode(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`);
const val = (m: number, e: number) => m * 2 ** (e - 136);

test('decodes a hand-made run-length RGBE image', () => {
  // 8×2: row 0 is one run of (128, 64, 32, e 129); row 1 is literal ramps.
  const rows: number[] = [];
  rows.push(2, 2, 0, 8);
  for (const v of [128, 64, 32, 129]) rows.push(128 + 8, v); // a run of 8 per channel
  rows.push(2, 2, 0, 8);
  for (let c = 0; c < 4; c++) {
    rows.push(8);
    for (let i = 0; i < 8; i++) rows.push(c === 3 ? 130 : 10 * (i + 1) + c);
  }
  const buf = new Uint8Array([...header(8, 2), ...rows]);
  const img = decodeRGBE(buf);
  expect([img.width, img.height]).toEqual([8, 2]);
  expect(img.data[0]).toBeCloseTo(val(128, 129), 6);
  expect(img.data[1]).toBeCloseTo(val(64, 129), 6);
  expect(img.data[2]).toBeCloseTo(val(32, 129), 6);
  const p = (8 + 3) * 3; // row 1, pixel 3
  expect(img.data[p]).toBeCloseTo(val(40, 130), 6);
  expect(img.data[p + 2]).toBeCloseTo(val(42, 130), 6);
});

test('decodes flat (non-RLE) scanlines', () => {
  const px = [100, 50, 25, 128, 0, 0, 0, 0, 255, 255, 255, 140];
  const img = decodeRGBE(new Uint8Array([...header(3, 1), ...px]));
  expect(img.data[0]).toBeCloseTo(val(100, 128), 6);
  expect(img.data[3]).toBe(0);
  expect(img.data[8]).toBeCloseTo(val(255, 140), 6);
});

function pairs(n: number, noise: number) {
  const hdr = new Float32Array(n * 3);
  const ref = new Uint8Array(n * 3);
  let s = 11;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  for (let i = 0; i < n * 3; i++) {
    const x = 0.001 * 20000 ** r();
    hdr[i] = x;
    ref[i] = Math.max(0, Math.min(255, Math.round(255 * (x / (1 + x)) ** (1 / 2.2) + (r() - 0.5) * noise)));
  }
  return { hdr, ref };
}

test('the tone fit recovers a known curve', () => {
  const { hdr, ref } = pairs(200_000, 0);
  const f = fitToneCurve(hdr, ref);
  for (const x of [0.002, 0.01, 0.1, 0.5, 1, 3, 10]) {
    for (let c = 0; c < 3; c++) expect(Math.abs(f(x, c) - 255 * (x / (1 + x)) ** (1 / 2.2))).toBeLessThanOrEqual(2);
  }
});

test('the tone fit is monotonic', () => {
  const { hdr, ref } = pairs(50_000, 40);
  const f = fitToneCurve(hdr, ref);
  for (let c = 0; c < 3; c++) {
    let last = -1;
    for (let k = 0; k <= 400; k++) {
      const y = f(0.001 * 20000 ** (k / 400), c);
      expect(y).toBeGreaterThanOrEqual(last);
      last = y;
    }
  }
});
