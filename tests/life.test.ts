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
