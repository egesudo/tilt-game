import { describe, expect, it } from 'vitest';
import { BACKDROPS, PATHS, contrastRatio, levelLook } from '../src/game/look/levelLook';

const CREAM = '#f4f1ea';
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function hsl(h: string): [number, number, number] {
  const [r, g, b] = rgb(h).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(hue * 60 + 360) % 360, s, l];
}
const id = (w: number, i: number) => `w${w}-${String(i + 1).padStart(2, '0')}`;

describe('level look', () => {
  it('Parkur and the lab are cream', () => {
    for (const l of ['w4-03', 'w5-10', 'lab-02', 'nonsense']) expect(levelLook(l).bg.toLowerCase(), l).toBe(CREAM);
  });

  it('worlds 1–3 change colour from level to level', () => {
    for (let w = 0; w < 3; w++) {
      for (let i = 0; i < 10; i++) {
        expect(levelLook(id(w + 1, i)).bg).toBe(BACKDROPS[(w * 3 + i) % 10]);
        if (i > 0) expect(levelLook(id(w + 1, i)).bg).not.toBe(levelLook(id(w + 1, i - 1)).bg);
      }
    }
  });

  it('every backdrop reads with the text colour', () => {
    expect(BACKDROPS).toHaveLength(10);
    for (const c of BACKDROPS) expect(contrastRatio(c, '#1F2328'), c).toBeGreaterThanOrEqual(4.5);
  });

  it('backdrops are distinct', () => {
    for (let a = 0; a < BACKDROPS.length; a++)
      for (let b = a + 1; b < BACKDROPS.length; b++) {
        const [x, y] = [rgb(BACKDROPS[a]), rgb(BACKDROPS[b])];
        expect(Math.max(...x.map((v, k) => Math.abs(v - y[k]))), `${BACKDROPS[a]} ${BACKDROPS[b]}`).toBeGreaterThanOrEqual(12);
      }
  });

  it('every Parkur level has its own path colour', () => {
    const paths = [4, 5].flatMap((w) => Array.from({ length: 10 }, (_, i) => levelLook(id(w, i)).path));
    expect(new Set(paths).size).toBe(20);
    expect(paths).toEqual([...PATHS]);
    for (let w = 1; w <= 3; w++) expect(levelLook(id(w, 4)).path).toBeNull();
    expect(levelLook('lab-01').path).toBeNull();
  });

  it('path colours walk the colour wheel in small steps', () => {
    for (let k = 1; k < PATHS.length; k++) {
      const d = Math.abs(hsl(PATHS[k])[0] - hsl(PATHS[k - 1])[0]);
      expect(Math.min(d, 360 - d), `${PATHS[k - 1]} → ${PATHS[k]}`).toBeLessThanOrEqual(30);
    }
  });

  it('path colours read on cream', () => {
    for (const p of PATHS) {
      expect(contrastRatio(p, CREAM), p).toBeGreaterThanOrEqual(1.8);
      const [, s, l] = hsl(p);
      expect(s, p).toBeGreaterThanOrEqual(0.35);
      expect(s, p).toBeLessThanOrEqual(0.75);
      expect(l, p).toBeGreaterThanOrEqual(0.35);
      expect(l, p).toBeLessThanOrEqual(0.75);
    }
  });
});
