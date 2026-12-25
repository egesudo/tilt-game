import { describe, expect, it } from 'vitest';
import { PlaceLoader } from '../src/game/engine/placeLoader';
import type { PlaceId } from '../src/game/places/places';

/** A loader whose loads finish only when the test says so. */
function harness() {
  const pending = new Map<PlaceId, { resolve: (v: string) => void; reject: (e: unknown) => void }>();
  const loads: PlaceId[] = [];
  const shown: [PlaceId, string][] = [];
  const dropped: string[] = [];
  const loader = new PlaceLoader<string>(
    (id) => {
      loads.push(id);
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    },
    (id, a) => shown.push([id, a]),
    (a) => dropped.push(a),
  );
  const flush = () => new Promise((r) => setTimeout(r, 0));
  return { loader, pending, loads, shown, dropped, flush };
}

describe('place loader', () => {
  it('a late load for a place no longer chosen is dropped', async () => {
    const h = harness();
    h.loader.choose('sky');
    h.loader.choose('mountain');
    h.pending.get('mountain')!.resolve('M');
    h.pending.get('sky')!.resolve('S');
    await h.flush();
    expect(h.shown).toEqual([['mountain', 'M']]);
    expect(h.dropped).toEqual(['S']);
    expect(h.loader.shown).toBe('mountain');
  });

  it('a failed load keeps the flat backdrop and reports no error', async () => {
    const h = harness();
    h.loader.choose('sky');
    h.pending.get('sky')!.reject(new Error('offline'));
    await h.flush();
    expect(h.shown).toEqual([]);
    expect(h.loader.shown).toBeNull();
    // Choosing it again tries again.
    h.loader.choose('sky');
    expect(h.loads).toEqual(['sky', 'sky']);
  });

  it('choosing the shown place again loads nothing', async () => {
    const h = harness();
    h.loader.choose('sky');
    h.pending.get('sky')!.resolve('S');
    await h.flush();
    h.loader.choose('sky');
    expect(h.loads).toEqual(['sky']);
  });

  it('clear goes back to the flat backdrop and drops a load in flight', async () => {
    const h = harness();
    h.loader.choose('sky');
    h.pending.get('sky')!.resolve('S');
    await h.flush();
    h.loader.choose('mountain');
    h.loader.clear();
    expect(h.loader.shown).toBeNull();
    h.pending.get('mountain')!.resolve('M');
    await h.flush();
    expect(h.dropped).toEqual(['M']);
    expect(h.loader.shown).toBeNull();
    // Choosing the sky again after clearing loads it afresh.
    h.loader.choose('sky');
    expect(h.loads).toEqual(['sky', 'mountain', 'sky']);
  });

  it('dispose drops a load in flight', async () => {
    const h = harness();
    h.loader.choose('sky');
    h.loader.dispose();
    h.pending.get('sky')!.resolve('S');
    await h.flush();
    expect(h.shown).toEqual([]);
    expect(h.dropped).toEqual(['S']);
  });
});
