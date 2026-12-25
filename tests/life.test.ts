import { describe, expect, it } from 'vitest';
import { LifeClock, lifeFor, type LifeEffect } from '../src/game/places/life/life';

const PLACES = ['sky', 'mountain', 'space'] as const;

describe('life recipe', () => {
  it('reduced effects bring no life', () => {
    for (const p of PLACES) for (const t of ['high', 'low'] as const) expect(lifeFor(p, t, true)).toEqual([]);
  });

  it('the low tier halves life', () => {
    for (const p of PLACES) {
      const hi = lifeFor(p, 'high', false);
      const lo = lifeFor(p, 'low', false);
      expect(lo.map((e) => e.id)).toEqual(hi.map((e) => e.id));
      hi.forEach((h, i) => {
        const l = lo[i]!;
        if (h.count !== undefined) expect(l.count).toBe(Math.ceil(h.count / 2));
        if (h.everySec) expect(l.everySec).toEqual([h.everySec[0] * 2, h.everySec[1] * 2]);
      });
    }
  });

  it('each place has life on the high tier', () => {
    for (const p of PLACES) expect(lifeFor(p, 'high', false).length).toBeGreaterThan(0);
  });
});

describe('life clock', () => {
  const ROCKS: LifeEffect[] = [{ id: 'rocks', everySec: [8, 15] }];
  const run = (effects: LifeEffect[], seed: number, ms: number) => {
    const c = new LifeClock(effects, seed);
    const at: number[] = [];
    for (let t = 0; t <= ms; t += 16) for (const e of c.tick(t)) if (e.id === 'rocks') at.push(t);
    return at;
  };

  it('events come at their intervals', () => {
    const at = run(ROCKS, 7, 10 * 60_000);
    expect(at.length).toBeGreaterThan(30);
    for (let i = 1; i < at.length; i++) {
      const gap = at[i]! - at[i - 1]!;
      expect(gap).toBeGreaterThanOrEqual(8000);
      expect(gap).toBeLessThanOrEqual(15000 + 16);
    }
  });

  it('a long gap fires nothing late', () => {
    const c = new LifeClock([{ id: 'meteor', everySec: [1, 2] }], 3);
    c.tick(0);
    expect(c.tick(60_000).length).toBeLessThanOrEqual(1);
    // After the gap the next one is scheduled afresh, at least the minimum interval later.
    let next = -1;
    for (let t = 60_016; t < 70_000 && next < 0; t += 16) if (c.tick(t).length) next = t;
    expect(next).toBeGreaterThanOrEqual(61_000);
  });

  it('the clock is seeded', () => {
    expect(run(ROCKS, 42, 120_000)).toEqual(run(ROCKS, 42, 120_000));
    expect(run(ROCKS, 42, 120_000)).not.toEqual(run(ROCKS, 43, 120_000));
  });

  it('events carry their kind', () => {
    const c = new LifeClock([{ id: 'eagle', everySec: [1, 1] }], 1);
    c.tick(0);
    expect(c.tick(1000)).toEqual([{ id: 'eagle', kind: 'eagle' }]);
  });
});

describe('sky life', () => {
  it('the sky has clouds, a veil, birds and a sun glow', async () => {
    expect(lifeFor('sky', 'high', false)).toEqual([
      { id: 'cloudBanks', count: 18 },
      { id: 'veil', everySec: [25, 45] },
      { id: 'birds', everySec: [20, 40] },
      { id: 'sunGlow', count: 1 },
    ]);
    await import('../src/game/places/life/all');
    const { lifeFactory } = await import('../src/game/places/life/layer');
    for (const id of ['cloudBanks', 'veil', 'birds', 'sunGlow']) expect(lifeFactory('sky', id), id).toBeTypeOf('function');
  });
});

describe('mountain life', () => {
  it('the mountain has rocks, an eagle, swaying plants and cloud shadows', async () => {
    expect(lifeFor('mountain', 'high', false)).toEqual([
      { id: 'rocks', everySec: [8, 15] },
      { id: 'eagle', everySec: [30, 60] },
      { id: 'sway', count: 1 },
      { id: 'cloudShadows', count: 3 },
    ]);
    await import('../src/game/places/life/all');
    const { lifeFactory } = await import('../src/game/places/life/layer');
    for (const id of ['rocks', 'eagle', 'sway', 'cloudShadows']) expect(lifeFactory('mountain', id), id).toBeTypeOf('function');
  });

  it('every rock path stays on the far plate and runs downhill', async () => {
    const { default: P } = await import('../src/game/places/life/mountain-paths.json');
    const sharp = (await import('sharp')).default;
    const meta = await sharp('public/assets/places/mountain/mountain_plate_far.webp').metadata();
    expect([P.plate.w, P.plate.h]).toEqual([meta.width, meta.height]);
    expect(P.paths.length).toBeGreaterThanOrEqual(3);
    for (const path of P.paths) {
      expect(path.points.length, path.name).toBeGreaterThanOrEqual(4);
      path.points.forEach(([x, y], i) => {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(P.plate.w);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(P.plate.h);
        if (i > 0) expect(y, path.name).toBeGreaterThan(path.points[i - 1]![1]!);
      });
    }
  });
});

describe('space life', () => {
  it('space has twinkling stars, meteors, a planet and asteroids', async () => {
    expect(lifeFor('space', 'high', false)).toEqual([
      { id: 'twinkle', count: 160 },
      { id: 'meteor', everySec: [10, 25] },
      { id: 'planet', count: 1 },
      { id: 'asteroids', count: 6 },
    ]);
    await import('../src/game/places/life/all');
    const { lifeFactory } = await import('../src/game/places/life/layer');
    for (const id of ['twinkle', 'meteor', 'planet', 'asteroids']) expect(lifeFactory('space', id), id).toBeTypeOf('function');
  });

  it('star points are listed and within the plates', async () => {
    const { readFileSync } = await import('node:fs');
    const { ASSETS } = await import('../src/game/look/assets');
    const stars = JSON.parse(readFileSync('public/assets/places/space/stars.json', 'utf8')) as number[][];
    expect(stars.length).toBeGreaterThanOrEqual(160);
    for (const [u, v, b] of stars) {
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThanOrEqual(1);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(b).toBeGreaterThan(0);
      expect(b).toBeLessThanOrEqual(1);
    }
    expect(ASSETS.places.space!.files.map((f) => f.path)).toContain('assets/places/space/stars.json');
  });
});
