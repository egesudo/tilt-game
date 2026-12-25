import { expect, test } from 'vitest';
import { WORLDS } from '../src/levels';
import { isLevelUnlocked, isWorldUnlocked, totalStars } from '../src/game/rules/unlock';
import { emptyProgress, recordResult } from '../src/game/store/progress';
import { isPathBoard } from '../src/game/level/path';
import { validateLevel } from '../src/game/level/validate';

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

test('path stars count toward the total', () => {
  let p = emptyProgress();
  for (const id of ['w4-01', 'w4-02', 'w4-03', 'w4-04', 'w4-05']) p = recordResult(p, id, { timeMs: 9000, moves: 3, stars: 3 }).progress;
  expect(totalStars(p)).toBe(15);
});

test('Next from 3-10 leads into Parkur', () => {
  const all = WORLDS.flatMap((w, wi) => w.levels.map((l) => ({ id: l.id, wi })));
  const i = all.findIndex((e) => e.id === 'w3-10');
  expect(all[i + 1]!.id).toBe('w4-01');
  expect(isWorldUnlocked(WORLDS, all[i + 1]!.wi, emptyProgress())).toBe(true);
});

test('world 5 opens when Parkur is finished', () => {
  const fresh = emptyProgress();
  expect(isWorldUnlocked(WORLDS, 4, fresh)).toBe(false);
  let p = fresh;
  for (const l of WORLDS[3]!.levels) p = recordResult(p, l.id, { timeMs: 9000, moves: 3, stars: 1 }).progress;
  expect(isWorldUnlocked(WORLDS, 4, p)).toBe(true);
  expect(isLevelUnlocked(WORLDS, 4, 0, p)).toBe(true);
  expect(isLevelUnlocked(WORLDS, 4, 1, p)).toBe(false);
  p = recordResult(p, 'w5-01', { timeMs: 9000, moves: 3, stars: 1 }).progress;
  expect(isLevelUnlocked(WORLDS, 4, 1, p)).toBe(true);
});

test('world 5 has ten path levels with the planned obstacles', () => {
  const w5 = WORLDS[4]!;
  expect(w5.id).toBe('w5');
  expect(w5.open).toBeUndefined();
  expect(w5.levels.map((l) => l.id)).toEqual(Array.from({ length: 10 }, (_, i) => `w5-${String(i + 1).padStart(2, '0')}`));
  const types = (l: (typeof w5.levels)[number]) => new Set(l.objects.map((o) => (o.type === 'zone' ? `zone:${o.material}` : o.type)));
  const traps = (l: (typeof w5.levels)[number]) => l.holes.some((h) => h.kind === 'trap');
  for (const l of w5.levels) {
    expect(isPathBoard(l), l.id).toBe(true);
    expect(validateLevel(JSON.parse(JSON.stringify(l))).ok, l.id).toBe(true);
    expect(l.board.maxTiltDeg, l.id).toBeGreaterThanOrEqual(25);
    expect(l.board.maxTiltDeg, l.id).toBeLessThanOrEqual(35);
    expect(l.hint?.tr, l.id).toBeTruthy();
    expect(l.hint?.en, l.id).toBeTruthy();
  }
  const [l1, l2, l3, l4, l5, l6, l7, l8, l9, l10] = w5.levels as [typeof w5.levels[0], ...typeof w5.levels];
  expect(types(l1!).has('checkpoint')).toBe(true);
  expect(l1!.goal.checkpoints?.length).toBeGreaterThan(0);
  expect(types(l2!).has('zone:ice')).toBe(true);
  expect(types(l3!).has('zone:sand')).toBe(true);
  expect(types(l4!).has('bumper')).toBe(true);
  expect(types(l5!).has('zone:ice') && traps(l5!)).toBe(true);
  expect(types(l6!).has('booster')).toBe(true);
  expect(types(l7!).has('mover')).toBe(true);
  expect(types(l8!).has('spinner')).toBe(true);
  expect(['zone:sand', 'bumper', 'mover'].every((t) => types(l9!).has(t))).toBe(true);
  expect([...types(l10!)].filter((t) => t !== 'path').length).toBeGreaterThanOrEqual(3);
  expect(l10!.objects.some((o) => o.type === 'path' && Math.min(o.size[0], o.size[1]) <= 1.0 + 1e-9)).toBe(true);
});
