import { expect, test } from 'vitest';
import { inputAt } from '../src/game/replay/autopilot';
import type { Keyframes } from '../src/levels/solutions';

test('inputAt holds each keyframe until the next', () => {
  const keys: Keyframes = [[0, 0, 1], [500, -0.6, 0], [900, 0, 0]];
  expect(inputAt(keys, 0)).toEqual({ x: 0, y: 1, engaged: true });
  expect(inputAt(keys, 499)).toEqual({ x: 0, y: 1, engaged: true });
  expect(inputAt(keys, 500)).toEqual({ x: -0.6, y: 0, engaged: true });
  expect(inputAt(keys, 5000)).toEqual({ x: 0, y: 0, engaged: false });
});

test('before the first keyframe the board is level and not engaged', () => {
  expect(inputAt([[200, 1, 0]], 100)).toEqual({ x: 0, y: 0, engaged: false });
});
