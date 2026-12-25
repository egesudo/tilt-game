import { expect, test } from 'vitest';
import { WORLDS } from '../src/levels';
import { isLevelUnlocked, isWorldUnlocked, totalStars } from '../src/game/rules/unlock';
import { emptyProgress, recordResult } from '../src/game/store/progress';
import { isPathBoard } from '../src/game/level/path';
import { validateLevel } from '../src/game/level/validate';
import { unlockedPlaces } from '../src/game/places/places';

test('world 4 is open on a fresh save, its levels in order', () => {
  const fresh = emptyProgress();
  expect(isWorldUnlocked(WORLDS, 3, fresh)).toBe(true);
  expect(isLevelUnlocked(WORLDS, 3, 0, fresh)).toBe(true);
  expect(isLevelUnlocked(WORLDS, 3, 1, fresh)).toBe(false);
  const after = recordResult(fresh, 'w4-01', { timeMs: 9000, moves: 3, stars: 2 }).progress;
  expect(isLevelUnlocked(WORLDS, 3, 1, after)).toBe(true);
  // World 2 still waits for world 1.
  expect(isWorldUnlocked(WORLDS, 1, fresh)).toBe(false);
});

test('world 4 has ten path levels', () => {
  const w4 = WORLDS[3]!;
  expect(w4.id).toBe('w4');
  expect(w4.levels.map((l) => l.id)).toEqual(Array.from({ length: 10 }, (_, i) => `w4-${String(i + 1).padStart(2, '0')}`));
  for (const l of w4.levels) {
    expect(isPathBoard(l), l.id).toBe(true);
    expect(validateLevel(JSON.parse(JSON.stringify(l))).ok, l.id).toBe(true);
    expect(l.board.maxTiltDeg, l.id).toBeGreaterThanOrEqual(25);
    expect(l.board.maxTiltDeg, l.id).toBeLessThanOrEqual(35);
  }
});

test('path stars count toward the total and place locks', () => {
  let p = emptyProgress();
  for (const id of ['w4-01', 'w4-02', 'w4-03', 'w4-04', 'w4-05']) p = recordResult(p, id, { timeMs: 9000, moves: 3, stars: 3 }).progress;
  expect(totalStars(p)).toBe(15);
  expect(unlockedPlaces(totalStars(p))).toContain('mountain');
});

test('Next from 3-10 leads into Parkur', () => {
  const all = WORLDS.flatMap((w, wi) => w.levels.map((l) => ({ id: l.id, wi })));
  const i = all.findIndex((e) => e.id === 'w3-10');
  expect(all[i + 1]!.id).toBe('w4-01');
  expect(isWorldUnlocked(WORLDS, all[i + 1]!.wi, emptyProgress())).toBe(true);
});
