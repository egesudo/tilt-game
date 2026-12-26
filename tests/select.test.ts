import { WORLDS } from '../src/levels';
import { expect, test } from 'vitest';
import { emptyProgress } from '../src/game/store/progress';
import { levelTiles, raceTiles, worldCards } from '../src/ui/select';
import { emptyRace } from '../src/game/store/race';
import { done, fake, lab, real } from './shell-fixtures';

test('world cards: world 1 and Parkur open; the worlds between locked, or soon while empty', () => {
  expect(worldCards(real(done(emptyProgress(), ['w1-01', 2])))).toEqual([
    { world: 1, state: 'open', stars: 2, maxStars: WORLDS[0].levels.length * 3 },
    ...[1, 2].map((i) => ({ world: i + 1, state: WORLDS[i].levels.length ? 'locked' : 'soon', stars: 0, maxStars: WORLDS[i].levels.length * 3 })),
    { world: 4, state: 'open', stars: 0, maxStars: 30 },
    { world: 5, state: 'locked', stars: 0, maxStars: 30 },
  ]);
});

test('world 2 is locked until world 1 is finished', () => {
  expect(worldCards(fake()).map((c) => c.state)).toEqual(['open', 'locked', 'locked']);
  expect(worldCards(fake(done(emptyProgress(), ['a1', 3], ['a2', 1]))).map((c) => c.state)).toEqual(['open', 'open', 'locked']);
});

test('level tiles: done with stars, next open, the rest locked', () => {
  const tiles = levelTiles(1, real(done(emptyProgress(), ['w1-01', 3])));
  const n = WORLDS[0].levels.length;
  expect(tiles.map((t) => t.state)).toEqual(['done', 'open', ...Array(n - 2).fill('locked')]);
  expect(tiles.map((t) => t.code)).toEqual(Array.from({ length: n }, (_, i) => `1-${i + 1}`));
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

test('race tiles open only finished levels and show trophies', () => {
  const ctx = real(done(emptyProgress(), ['w1-01', 3]));
  const race = { ...emptyRace(), best: { 'w1-01': 'medium' as const } };
  const tiles = raceTiles(1, ctx, race);
  expect(tiles[0]).toMatchObject({ id: 'w1-01', code: '1-1', state: 'open', trophy: 'silver' });
  expect(tiles[1]).toMatchObject({ id: 'w1-02', state: 'locked' });
  expect(tiles[1]!.trophy).toBeUndefined();
  expect(raceTiles(4, ctx, race).every((t) => t.state === 'locked')).toBe(true);
});
