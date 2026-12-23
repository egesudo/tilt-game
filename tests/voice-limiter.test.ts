import { expect, test } from 'vitest';
import { VoiceLimiter } from '../src/game/audio/limiter';
import { rng } from '../src/game/look/noise';

test('the voice limiter never holds more than its size', () => {
  const l = new VoiceLimiter(8);
  const r = rng(3);
  for (let i = 0; i < 100; i++) l.admit(r(), 2, 0);
  expect(l.live(0)).toBeLessThanOrEqual(8);
});

test('a louder voice replaces the quietest', () => {
  const l = new VoiceLimiter(2);
  expect(l.admit(0.2, 2, 0)).toBe(true);
  expect(l.admit(0.5, 2, 0)).toBe(true);
  expect(l.admit(0.1, 2, 0)).toBe(false);
  expect(l.admit(0.9, 2, 0)).toBe(true);
  expect(l.admit(0.3, 2, 0)).toBe(false);
});

test('expired voices free their slot', () => {
  const l = new VoiceLimiter(1);
  l.admit(1, 0.5, 0);
  expect(l.admit(0.1, 2, 0.2)).toBe(false);
  expect(l.admit(0.1, 2, 0.6)).toBe(true);
});
