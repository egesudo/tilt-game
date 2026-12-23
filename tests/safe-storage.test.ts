import { expect, test } from 'vitest';
import { safeStorage } from '../src/game/store/safe-storage';

test('a storage getter that throws gives a working in-memory storage', () => {
  const s = safeStorage(() => {
    throw new DOMException('blocked', 'SecurityError');
  });
  s.setItem('k', 'v');
  expect(s.getItem('k')).toBe('v');
  expect(s.getItem('missing')).toBeNull();
  s.removeItem('k');
  expect(s.getItem('k')).toBeNull();
});

test('a working storage is used as it is', () => {
  const real = { getItem: () => 'x' } as unknown as Storage;
  expect(safeStorage(() => real)).toBe(real);
});
