import { expect, test } from 'vitest';
import { emptyProgress } from '../src/game/store/progress';
import { levelTiles, worldCards } from '../src/ui/select';
import { done, fake, lab, real } from './shell-fixtures';

test('world cards: world 1 open with its stars; empty worlds are soon', () => {
  expect(worldCards(real(done(emptyProgress(), ['w1-01', 2])))).toEqual([
    { world: 1, state: 'open', stars: 2, maxStars: 9 },
    { world: 2, state: 'soon', stars: 0, maxStars: 0 },
    { world: 3, state: 'soon', stars: 0, maxStars: 0 },
  ]);
});

test('world 2 is locked until world 1 is finished', () => {
  expect(worldCards(fake()).map((c) => c.state)).toEqual(['open', 'locked', 'locked']);
  expect(worldCards(fake(done(emptyProgress(), ['a1', 3], ['a2', 1]))).map((c) => c.state)).toEqual(['open', 'open', 'locked']);
});

test('level tiles: done with stars, next open, the rest locked', () => {
  const tiles = levelTiles(1, real(done(emptyProgress(), ['w1-01', 3])));
  expect(tiles.map((t) => t.state)).toEqual(['done', 'open', 'locked']);
  expect(tiles.map((t) => t.code)).toEqual(['1-1', '1-2', '1-3']);
  expect(tiles[0].stars).toBe(3);
  expect(tiles[1].stars).toBeUndefined();
  expect(tiles[0].name).toEqual({ tr: 'Eğ', en: 'Tilt' });
});

test('lab tiles are all open with L- codes', () => {
  const tiles = levelTiles(1, lab());
  expect(tiles.every((t) => t.state === 'open')).toBe(true);
  expect(tiles[0].code).toBe('L-1');
  expect(tiles[9].code).toBe('L-10');
});
