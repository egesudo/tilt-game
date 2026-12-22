import { expect, test } from 'vitest';
import type { LevelData } from '../src/game/level/schema';
import { starsFor } from '../src/game/rules/scoring';
import { isLevelUnlocked, isWorldUnlocked, totalStars } from '../src/game/rules/unlock';
import type { Progress } from '../src/game/store/progress';

const par = { moves: 3, timeSec: 10 };

test('one star for finishing over par', () => {
  expect(starsFor({ timeMs: 15_000, moves: 9 }, par)).toBe(1);
});

test('two stars within par time', () => {
  expect(starsFor({ timeMs: 10_000, moves: 9 }, par)).toBe(2);
});

test('three stars within par time and moves', () => {
  expect(starsFor({ timeMs: 9_000, moves: 3 }, par)).toBe(3);
  expect(starsFor({ timeMs: 12_000, moves: 1 }, par)).toBe(1); // moves alone do not lift the time star
});

test('missing par counts as met', () => {
  expect(starsFor({ timeMs: 99_000, moves: 99 })).toBe(3);
  expect(starsFor({ timeMs: 99_000, moves: 2 }, { moves: 3 })).toBe(3);
  expect(starsFor({ timeMs: 5_000, moves: 9 }, { timeSec: 10 })).toBe(3);
});

const lvl = (id: string) => ({ id }) as LevelData;
const worlds = [
  { id: 'w1' as const, levels: [lvl('a'), lvl('b')] },
  { id: 'w2' as const, levels: [lvl('c'), lvl('d')] },
  { id: 'w3' as const, levels: [lvl('e')] },
];
const prog = (ids: string[], stars: 1 | 2 | 3 = 1): Progress => ({
  v: 1,
  levels: Object.fromEntries(ids.map((id) => [id, { stars, bestTimeMs: 1000, bestMoves: 1 }])),
});

test('first level of world 1 is always open', () => {
  expect(isLevelUnlocked(worlds, 0, 0, prog([]))).toBe(true);
  expect(isLevelUnlocked(worlds, 0, 1, prog([]))).toBe(false);
});

test('finishing a level opens the next', () => {
  expect(isLevelUnlocked(worlds, 0, 1, prog(['a']))).toBe(true);
});

test('world 2 opens when every world 1 level is finished', () => {
  expect(isWorldUnlocked(worlds, 1, prog(['a']))).toBe(false);
  expect(isWorldUnlocked(worlds, 1, prog(['a', 'b']))).toBe(true);
  expect(isLevelUnlocked(worlds, 1, 0, prog(['a', 'b']))).toBe(true);
  expect(isWorldUnlocked(worlds, 2, prog(['a', 'b', 'c']))).toBe(false);
});

test('stars never gate progress', () => {
  expect(isWorldUnlocked(worlds, 2, prog(['a', 'b', 'c', 'd'], 1))).toBe(true);
  expect(totalStars(prog(['a', 'b'], 3))).toBe(6);
});
