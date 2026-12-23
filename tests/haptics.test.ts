import { expect, test } from 'vitest';
import { canVibrate, vibrate } from '../src/game/feel/haptics';

test('no vibrate function means no vibration', () => {
  expect(canVibrate({} as Navigator)).toBe(false);
  expect(canVibrate({ vibrate: () => true } as unknown as Navigator)).toBe(true);
});

test('a throwing vibrate is ignored', () => {
  expect(() => vibrate([10], { vibrate: () => { throw new Error('no'); } } as unknown as Navigator)).not.toThrow();
});
