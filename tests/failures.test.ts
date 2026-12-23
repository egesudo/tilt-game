import { expect, test } from 'vitest';
import { addFailure, clearFailures, countsAsFailure, loadFailures } from '../src/game/store/failures';

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

test('counts per level and clears on win', () => {
  const s = memoryStorage();
  expect(addFailure(s, 'w1-03')).toBe(1);
  expect(addFailure(s, 'w1-03')).toBe(2);
  expect(loadFailures(s, 'w1-03')).toBe(2);
  expect(loadFailures(s, 'w1-02')).toBe(0);
  clearFailures(s, 'w1-03');
  expect(loadFailures(s, 'w1-03')).toBe(0);
});

test('bad stored data counts as zero', () => {
  const s = memoryStorage();
  s.setItem('tilt.fails.v1', '{x');
  expect(loadFailures(s, 'w1-03')).toBe(0);
  expect(addFailure(s, 'w1-03')).toBe(1);
  s.setItem('tilt.fails.v1', JSON.stringify({ 'w1-03': -4, 'w1-02': 'many' }));
  expect(loadFailures(s, 'w1-03')).toBe(0);
  expect(loadFailures(s, 'w1-02')).toBe(0);
});

test('a storage that throws never breaks play', () => {
  const bad = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } } as unknown as Storage;
  expect(loadFailures(bad, 'w1-03')).toBe(0);
  expect(addFailure(bad, 'w1-03')).toBe(1);
  expect(() => clearFailures(bad, 'w1-03')).not.toThrow();
});

test('a trap then restart from the result card counts once', () => {
  expect(countsAsFailure('trap', 'playing')).toBe(true);
  expect(countsAsFailure('restart', 'failed')).toBe(false);
});

test('restart before the first tilt does not count', () => {
  expect(countsAsFailure('restart', 'ready')).toBe(false);
  expect(countsAsFailure('restart', 'won')).toBe(false);
  expect(countsAsFailure('restart', 'playing')).toBe(true);
});
