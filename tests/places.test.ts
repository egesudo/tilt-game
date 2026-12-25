import { describe, expect, it } from 'vitest';
import { newlyUnlocked, PLACES, starsToUnlock, unlockedPlaces } from '../src/game/places/places';
import { loadPlace, savePlace } from '../src/game/store/place';

function memory(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

describe('places', () => {
  it('places open at 0, 15 and 40 stars', () => {
    expect(PLACES.map((p) => [p.id, p.stars])).toEqual([['sky', 0], ['mountain', 15], ['space', 40]]);
    expect(unlockedPlaces(0)).toEqual(['sky']);
    expect(unlockedPlaces(14)).toEqual(['sky']);
    expect(unlockedPlaces(15)).toEqual(['sky', 'mountain']);
    expect(unlockedPlaces(90)).toEqual(['sky', 'mountain', 'space']);
    expect(starsToUnlock('space', 31)).toBe(9);
    expect(starsToUnlock('mountain', 31)).toBe(0);
  });

  it('newlyUnlocked names only the places crossed', () => {
    expect(newlyUnlocked(14, 15)).toEqual(['mountain']);
    expect(newlyUnlocked(10, 45)).toEqual(['mountain', 'space']);
    expect(newlyUnlocked(20, 21)).toEqual([]);
    expect(newlyUnlocked(0, 0)).toEqual([]);
  });

  it('a stored place that is unknown or locked reads as sky', () => {
    const s = memory();
    s.setItem('tilt.place.v1', '"moon"');
    expect(loadPlace(s, 90)).toBe('sky');
    s.setItem('tilt.place.v1', '{broken');
    expect(loadPlace(s, 90)).toBe('sky');
    savePlace(s, 'space');
    expect(loadPlace(s, 39)).toBe('sky');
  });

  it('a chosen place survives a reload', () => {
    const plain = memory();
    savePlace(plain, 'plain');
    // The plain backdrop is open from the start, with no stars.
    expect(loadPlace(plain, 0)).toBe('plain');
    const s = memory();
    savePlace(s, 'mountain');
    expect(loadPlace(s, 20)).toBe('mountain');
  });

  it('blocked storage reads as sky and saving does not throw', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } } as unknown as Storage;
    expect(loadPlace(blocked, 90)).toBe('sky');
    expect(() => savePlace(blocked, 'space')).not.toThrow();
  });
});
