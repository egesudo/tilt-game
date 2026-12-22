import * as THREE from 'three';
import { expect, test } from 'vitest';
import { normalFromHeight, toDataTexture } from '../src/game/look/image';
import { fbm, rng } from '../src/game/look/noise';

/** Largest jump between neighbouring columns (or rows) inside the field. */
function maxStep(f: Float32Array, n: number, alongRows: boolean): number {
  let m = 0;
  for (let a = 0; a < n; a++) for (let b = 0; b < n - 1; b++) {
    const i = alongRows ? b * n + a : a * n + b;
    const j = alongRows ? (b + 1) * n + a : a * n + b + 1;
    m = Math.max(m, Math.abs(f[i] - f[j]));
  }
  return m;
}

test('rng is deterministic per seed', () => {
  const a = rng(7);
  const b = rng(7);
  const c = rng(8);
  const sa = [a(), a(), a()];
  expect([b(), b(), b()]).toEqual(sa);
  expect(c()).not.toBe(sa[0]);
  for (let i = 0; i < 1000; i++) {
    const v = a();
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  }
});

test('fbm tiles seamlessly', () => {
  const n = 64;
  const f = fbm(n, 4, 4, rng(3));
  const inner = Math.max(maxStep(f, n, false), maxStep(f, n, true));
  for (let r = 0; r < n; r++) expect(Math.abs(f[r * n] - f[r * n + n - 1])).toBeLessThanOrEqual(inner);
  for (let c = 0; c < n; c++) expect(Math.abs(f[c] - f[(n - 1) * n + c])).toBeLessThanOrEqual(inner);
});

test('fbm stays in [0,1]', () => {
  const f = fbm(32, 5, 2, rng(1));
  expect(Math.min(...f)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...f)).toBeLessThanOrEqual(1);
});

test('flat height gives (128,128,255)', () => {
  const img = normalFromHeight(new Float32Array(16 * 16).fill(0.4), 16, 3);
  expect(img.size).toBe(16);
  expect(img.data.length).toBe(16 * 16 * 4);
  for (let i = 0; i < 16 * 16; i++) {
    expect(Math.abs(img.data[i * 4] - 128)).toBeLessThanOrEqual(1);
    expect(Math.abs(img.data[i * 4 + 1] - 128)).toBeLessThanOrEqual(1);
    expect(img.data[i * 4 + 2]).toBeGreaterThanOrEqual(254);
    expect(img.data[i * 4 + 3]).toBe(255);
  }
});

test('slope rising to +x tilts normal to -x', () => {
  const n = 16;
  // A ramp up in x (periodic seam ignored: read the middle), and a ramp up in rows (+v).
  const hx = new Float32Array(n * n).map((_, i) => (i % n) / n);
  const hy = new Float32Array(n * n).map((_, i) => Math.floor(i / n) / n);
  const mid = (n / 2) * n + n / 2;
  const ix = normalFromHeight(hx, n, 4);
  const iy = normalFromHeight(hy, n, 4);
  expect(ix.data[mid * 4]).toBeLessThan(120);
  expect(Math.abs(ix.data[mid * 4 + 1] - 128)).toBeLessThanOrEqual(1);
  expect(iy.data[mid * 4 + 1]).toBeLessThan(120);
  expect(Math.abs(iy.data[mid * 4] - 128)).toBeLessThanOrEqual(1);
});

test('toDataTexture keeps size and colour space', () => {
  const img = normalFromHeight(new Float32Array(8 * 8), 8, 1);
  const srgb = toDataTexture(img, true);
  const lin = toDataTexture(img, false);
  expect(srgb.image.width).toBe(8);
  expect(srgb.image.height).toBe(8);
  expect(srgb.colorSpace).toBe(THREE.SRGBColorSpace);
  expect(lin.colorSpace).toBe(THREE.NoColorSpace);
  expect(srgb.wrapS).toBe(THREE.RepeatWrapping);
  expect(srgb.wrapT).toBe(THREE.RepeatWrapping);
  expect(srgb.generateMipmaps).toBe(true);
  expect(srgb.minFilter).toBe(THREE.LinearMipmapLinearFilter);
  expect(srgb.needsUpdate === undefined || srgb.version > 0).toBe(true);
});
