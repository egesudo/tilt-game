import { afterEach, expect, test } from 'vitest';
import { prefersReducedMotion, setReducedEffects } from '../src/game/look/motion';

afterEach(() => setReducedEffects(false));

test('reduced effects forces reduced motion', () => {
  expect(prefersReducedMotion()).toBe(false);
  setReducedEffects(true);
  expect(prefersReducedMotion()).toBe(true);
  setReducedEffects(false);
  expect(prefersReducedMotion()).toBe(false);
});
