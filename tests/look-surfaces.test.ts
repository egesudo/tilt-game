import { expect, test } from 'vitest';
import type { PixelImage } from '../src/game/look/image';
import { generateSurface, RUBBER_STUDS_PER_TILE, SURFACE_KEYS, SURFACE_VERSION } from '../src/game/look/surfaces';

const px = (img: PixelImage, x: number, y: number, c: number) => img.data[(y * img.size + x) * 4 + c];

/** Mean absolute difference between two columns (or rows when `rows`) over all channels. */
function lineDiff(img: PixelImage, a: number, b: number, rows: boolean): number {
  let s = 0;
  for (let k = 0; k < img.size; k++) for (let c = 0; c < 4; c++) {
    s += rows ? Math.abs(px(img, k, a, c) - px(img, k, b, c)) : Math.abs(px(img, a, k, c) - px(img, b, k, c));
  }
  return s / (img.size * 4);
}

/** The wrap step (last → first line) looks like the steps right next to it, in both directions. */
function seamless(img: PixelImage): boolean {
  const n = img.size;
  return [false, true].every((rows) => {
    const near = Math.max(lineDiff(img, 0, 1, rows), lineDiff(img, n - 2, n - 1, rows), lineDiff(img, 1, 2, rows), lineDiff(img, n - 3, n - 2, rows));
    return lineDiff(img, n - 1, 0, rows) <= 2 * near + 1;
  });
}

test('seam check rejects a texture with a seam', () => {
  const img = { size: 32, data: new Uint8ClampedArray(32 * 32 * 4) };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) for (let c = 0; c < 4; c++) img.data[(y * 32 + x) * 4 + c] = 40 + x * 6;
  expect(seamless(img)).toBe(false);
});

function mean(img: PixelImage, c: number, pick: (i: number) => boolean = () => true): number {
  let s = 0;
  let k = 0;
  for (let i = 0; i < img.size * img.size; i++) if (pick(i)) {
    s += img.data[i * 4 + c];
    k++;
  }
  return s / k;
}

test.each(SURFACE_KEYS)('%s is deterministic and seamless', (key) => {
  const a = generateSurface(key, 64);
  const b = generateSurface(key, 64);
  expect(a.map.size).toBe(64);
  expect(Array.from(a.map.data)).toEqual(Array.from(b.map.data));
  for (const img of [a.map, a.normal, a.rough]) if (img) expect(seamless(img)).toBe(true);
});

test('sand map averages to sand colour #EAD9B5 ±12 per channel', () => {
  const s = generateSurface('sand', 128);
  expect(Math.abs(mean(s.map, 0) - 0xea)).toBeLessThanOrEqual(12);
  expect(Math.abs(mean(s.map, 1) - 0xd9)).toBeLessThanOrEqual(12);
  expect(Math.abs(mean(s.map, 2) - 0xb5)).toBeLessThanOrEqual(12);
  expect(s.normal).toBeDefined();
});

test('ice has bright fracture pixels and a rough map that is rougher on frost', () => {
  const s = generateSurface('ice', 128);
  const n = 128 * 128;
  let bright = 0;
  for (let i = 0; i < n; i++) if (s.map.data[i * 4] > 240 && s.map.data[i * 4 + 1] > 245 && s.map.data[i * 4 + 2] > 245) bright++;
  expect(bright).toBeGreaterThan(n * 0.005);
  expect(s.rough).toBeDefined();
  const r = s.rough!;
  const rough = (i: number) => r.data[i * 4] > 100;
  const smooth = (i: number) => r.data[i * 4] < 40;
  // Clear ice dominates; frosted (rough) spots are lighter than the clear ice around them.
  expect(mean(r, 0, smooth) < 40 && mean(r, 0) < 90).toBe(true);
  expect(mean(s.map, 0, rough)).toBeGreaterThan(mean(s.map, 0, smooth) + 30);
});

test('rubber normal map has raised studs', () => {
  const size = 64;
  const s = generateSurface('rubber', size);
  const cell = size / RUBBER_STUDS_PER_TILE;
  const cx = cell / 2;
  const off = Math.round(cell * 0.25);
  const n = s.normal!;
  // On a dome the normal leans away from its centre: +x side → R > 128, +v side → G > 128.
  expect(px(n, cx + off, cx, 0)).toBeGreaterThan(150);
  expect(px(n, cx - off, cx, 0)).toBeLessThan(106);
  expect(px(n, cx, cx + off, 1)).toBeGreaterThan(150);
  expect(px(n, cx, cx - off, 1)).toBeLessThan(106);
});

test('works without DOM', () => {
  expect(typeof (globalThis as { document?: unknown }).document).toBe('undefined');
  for (const key of SURFACE_KEYS) expect(() => generateSurface(key, 32)).not.toThrow();
});

test('512² generation time (logged, no threshold)', () => {
  for (const key of SURFACE_KEYS) {
    const t = performance.now();
    generateSurface(key, 512);
    console.log(`${key}: ${(performance.now() - t).toFixed(0)} ms`);
  }
});

/**
 * Phones keep generated pixels in Cache Storage under a name that carries SURFACE_VERSION. If a
 * generator's output changes, this fails: bump SURFACE_VERSION (so phones regenerate) and update
 * the fingerprints below.
 */
test('generator output is pinned to SURFACE_VERSION', () => {
  const pinned: { version: number; fingerprints: Record<string, string> } = {
    version: 1,
    fingerprints: {
      felt: 'e1d973df',
      feltNeutral: 'c7ba64b5',
      wood: '341621fd',
      brushed: 'e3bd9a45',
      sand: 'b85c21cd',
      ice: 'c1cc6f36',
      rubber: 'c7796ad1',
      ramp: 'c5468f03',
      chevron: 'aee07f1d',
    },
  };
  const now: Record<string, string> = {};
  for (const k of SURFACE_KEYS) {
    const set = generateSurface(k, 32) as unknown as Record<string, PixelImage | undefined>;
    let h = 0x811c9dc5;
    for (const ch of Object.keys(set).sort()) for (const b of set[ch]!.data) h = Math.imul(h ^ b, 0x01000193) >>> 0;
    now[k] = h.toString(16).padStart(8, '0');
  }
  expect(SURFACE_VERSION).toBe(pinned.version);
  expect(now).toEqual(pinned.fingerprints);
});
