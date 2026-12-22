import { expect, test } from 'vitest';
import { evaluateGoal, holeAccepts } from '../src/game/rules/goals';

const s = (o: Partial<Parameters<typeof evaluateGoal>[0]>) =>
  evaluateGoal({ minBalls: 1, ballCount: 1, inGoal: 0, inTrap: 0, checkpointsDone: true, ...o });

test('all balls in goals wins by default', () => {
  expect(s({ ballCount: 2, minBalls: 2, inGoal: 1 })).toBe('playing');
  expect(s({ ballCount: 2, minBalls: 2, inGoal: 2 })).toBe('won');
});

test('trap wins over goal in the same step', () => {
  expect(s({ ballCount: 2, minBalls: 2, inGoal: 1, inTrap: 1 })).toBe('failed');
  expect(s({ inGoal: 1, inTrap: 1 })).toBe('failed');
});

test('minBalls lets one ball be lost', () => {
  expect(s({ ballCount: 3, minBalls: 2, inTrap: 1 })).toBe('playing');
  expect(s({ ballCount: 3, minBalls: 2, inTrap: 1, inGoal: 2 })).toBe('won');
  expect(s({ ballCount: 3, minBalls: 2, inTrap: 2 })).toBe('failed');
});

test('checkpoints must be done before winning', () => {
  expect(s({ inGoal: 1, checkpointsDone: false })).toBe('playing');
});

test('coloured goal holes accept only their own colour', () => {
  const blue = { kind: 'goal' as const, color: 'blue' as const };
  expect(holeAccepts(blue, { color: 'blue' })).toBe(true);
  expect(holeAccepts(blue, { color: 'coral' })).toBe(false);
  expect(holeAccepts(blue, {})).toBe(false);
  expect(holeAccepts({ kind: 'goal', color: 'silver' }, {})).toBe(true);
  expect(holeAccepts({ kind: 'goal' }, { color: 'coral' })).toBe(true);
  expect(holeAccepts({ kind: 'trap' }, { color: 'coral' })).toBe(true);
});
