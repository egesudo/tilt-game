import { expect, test } from 'vitest';
import { WORLD1 } from '../src/levels';
import { raceTargetMs, trophyOf } from '../src/game/race/types';
import { emptyRace, loadRace, recordRaceWin, saveRace, withLast } from '../src/game/store/race';

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
}
const withRaw = (raw: string): Storage => {
  const s = memoryStorage();
  s.setItem('tilt.race.v1', raw);
  return s;
};

test('trophies follow difficulty', () => {
  expect(trophyOf('easy')).toBe('bronze');
  expect(trophyOf('medium')).toBe('silver');
  expect(trophyOf('hard')).toBe('gold');
});

test('the target is the star time times the pace', () => {
  const l = WORLD1[0]!;
  expect(l.par?.timeSec).toBe(5);
  expect(raceTargetMs(l, 'easy')).toBeCloseTo(8500);
  expect(raceTargetMs(l, 'medium')).toBeCloseTo(6500);
  expect(raceTargetMs(l, 'hard')).toBeCloseTo(5000);
});

test('a trophy only rises', () => {
  const s0 = emptyRace();
  const a = recordRaceWin(s0, 'w1-01', 'easy');
  const b = recordRaceWin(a.state, 'w1-01', 'hard');
  const c = recordRaceWin(b.state, 'w1-01', 'medium');
  expect([a.raised, b.raised, c.raised]).toEqual([true, true, false]);
  expect(c.state.best['w1-01']).toBe('hard');
  expect(s0).toEqual(emptyRace());
  expect(a.state.best['w1-01']).toBe('easy');
});

test('bad or blocked storage reads as empty', () => {
  expect(loadRace(withRaw('{'))).toEqual(emptyRace());
  expect(loadRace(withRaw('{"v":2}'))).toEqual(emptyRace());
  expect(loadRace(withRaw('{"v":1,"best":{"w1-01":"platinum"},"last":"x"}'))).toEqual(emptyRace());
  const throwing = { ...memoryStorage(), getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } } as Storage;
  expect(loadRace(throwing)).toEqual(emptyRace());
  expect(() => saveRace(throwing, emptyRace())).not.toThrow();
});

test('the last difficulty round-trips', () => {
  const st = memoryStorage();
  saveRace(st, withLast(emptyRace(), 'hard'));
  expect(loadRace(st).last).toBe('hard');
});
