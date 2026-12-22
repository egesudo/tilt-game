import { describe, expect, test } from 'vitest';
import { validateLevel } from '../src/game/level/validate';
import type { LevelData } from '../src/game/level/schema';

function base(): LevelData {
  return {
    schemaVersion: 1,
    id: 't',
    name: { tr: 'Test', en: 'Test' },
    board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
    balls: [{ id: 'b1', pos: [0, -6] }],
    holes: [{ id: 'h1', pos: [0, 6], radius: 0.55, kind: 'goal' }],
    objects: [{ id: 'w1', type: 'wall', pos: [0, 0], size: [4, 0.4], rotDeg: 0 }],
    goal: { type: 'allBallsInGoals' },
  };
}

function paths(data: unknown): string[] {
  const r = validateLevel(data);
  return r.ok ? [] : r.errors.map((e) => e.path);
}

describe('validateLevel', () => {
  test('accepts a valid level', () => {
    const r = validateLevel(base());
    expect(r.ok).toBe(true);
  });

  test('rejects a level with no balls', () => {
    expect(paths({ ...base(), balls: [] })).toContain('balls');
  });

  test('rejects a level with no goal hole', () => {
    const l = base();
    l.holes = [{ id: 'h1', pos: [0, 6], radius: 0.55, kind: 'trap' }];
    expect(paths(l)).toContain('holes');
  });

  test('rejects objects outside the board', () => {
    const l = base();
    l.objects = [{ id: 'w1', type: 'wall', pos: [20, 0], size: [1, 1], rotDeg: 0 }];
    expect(paths(l)).toContain('objects[0].pos');
  });

  test('rejects a ball outside the board', () => {
    const l = base();
    l.balls = [{ id: 'b1', pos: [0, -9] }];
    expect(paths(l)).toContain('balls[0].pos');
  });

  test('rejects overlapping holes', () => {
    const l = base();
    l.holes.push({ id: 'h2', pos: [0.5, 6], radius: 0.5, kind: 'trap' });
    expect(paths(l)).toContain('holes[1].pos');
  });

  test('rejects unknown object types', () => {
    const l = base() as unknown as { objects: unknown[] };
    l.objects = [{ id: 'x', type: 'laser', pos: [0, 0] }];
    expect(paths(l)).toContain('objects[0].type');
  });

  test('rejects maxTiltDeg above 90', () => {
    const l = base();
    l.board.maxTiltDeg = 120;
    expect(paths(l)).toContain('board.maxTiltDeg');
  });

  test('rejects duplicate ids', () => {
    const l = base();
    l.balls.push({ id: 'b1', pos: [1, -6] });
    expect(paths(l)).toContain('balls[1].id');
  });

  test.each([null, 42, 'level', [], { schemaVersion: 2 }])('does not crash on garbage input %j', (input) => {
    const r = validateLevel(input);
    expect(r.ok).toBe(false);
  });

  test('accepts one valid example of every object type', () => {
    const l = base();
    l.objects = [
      { id: 'o1', type: 'wall', pos: [-3, 0], size: [2, 0.4], rotDeg: 0, material: 'rubber' },
      { id: 'o2', type: 'block', pos: [3, 0], size: [1, 1], rotDeg: 15, height: 0.6, material: 'metal' },
      { id: 'o3', type: 'pillar', pos: [-3, 3], radius: 0.4 },
      { id: 'o4', type: 'bumper', pos: [3, 3], radius: 0.6 },
      { id: 'o5', type: 'ramp', pos: [0, -2], size: [2, 3], rotDeg: 0, height: 0.6 },
      { id: 'o6', type: 'hill', pos: [-3, -4], radius: 1.5, height: 0.6 },
      { id: 'o7', type: 'mover', from: [-2, 2], to: [2, 2], size: [1.5, 0.4], rotDeg: 0, periodSec: 4 },
      { id: 'o8', type: 'spinner', pos: [0, 4], length: 3, speedDeg: 90 },
      { id: 'o9', type: 'zone', material: 'ice', pos: [3, -4], size: [2, 2], rotDeg: 0 },
      { id: 'o10', type: 'booster', pos: [0, 1], size: [1, 1.5], rotDeg: 0 },
      { id: 'o11', type: 'checkpoint', pos: [3, -2], radius: 0.8 },
    ];
    l.goal = { type: 'allBallsInGoals', checkpoints: ['o11'] };
    const r = validateLevel(l);
    expect(r.ok ? [] : r.errors).toEqual([]);
  });

  test('rejects a ball spawning inside a hole', () => {
    const l = base();
    l.holes.push({ id: 'h2', pos: [0, -6], radius: 0.5, kind: 'trap' });
    expect(paths(l)).toContain('balls[0].pos');
  });

  test('rejects a ball spawning inside a block', () => {
    const l = base();
    l.objects.push({ id: 'k', type: 'block', pos: [0.5, -6], size: [1, 1], rotDeg: 0, height: 1 });
    expect(paths(l)).toContain('balls[0].pos');
  });

  test('every ball needs a goal hole that accepts it', () => {
    const l = base();
    l.balls = [{ id: 'b1', pos: [0, -6], color: 'coral' }];
    l.holes = [{ id: 'h1', pos: [0, 6], radius: 0.55, kind: 'goal', color: 'blue' }];
    expect(paths(l)).toContain('balls[0].color');
    l.holes[0].color = 'coral';
    expect(paths(l)).toEqual([]);
    l.holes[0].color = undefined; // an uncoloured goal takes any ball
    expect(paths(l)).toEqual([]);
  });

  test('checkpoints must reference checkpoint objects once', () => {
    const l = base();
    l.goal = { type: 'allBallsInGoals', checkpoints: ['w1'] };
    expect(paths(l)).toContain('goal.checkpoints');
  });

  test('removed options are rejected', () => {
    for (const goal of [
      { type: 'matchColors' },
      { type: 'allBallsInGoals', maxMoves: 4 },
      { type: 'allBallsInGoals', timeLimitSec: 30 },
      { type: 'allBallsInGoals', checkpoints: { order: [], strict: true } },
    ]) {
      expect(validateLevel({ ...base(), goal }).ok).toBe(false);
    }
  });

  test('rejects a hole on a hill', () => {
    const l = base();
    l.objects.push({ id: 'hl', type: 'hill', pos: [0, 5.5], radius: 2, height: 1 });
    expect(paths(l)).toContain('holes[0].pos');
  });

  test('hostile values are rejected without throwing', () => {
    const bad: unknown[] = [
      { ...base(), objects: [{ id: 'm', type: 'mover', from: [0, 0], to: [1, 1], size: [1, 1], rotDeg: 0, periodSec: 0 }] },
      { ...base(), objects: [{ id: 's', type: 'spinner', pos: [0, 0], length: 2, speedDeg: 1e9 }] },
      { ...base(), objects: [{ id: 'p', type: 'pillar', pos: [NaN, 0], radius: 0.5 }] },
      { ...base(), objects: [{ id: 'z', type: 'zone', material: 'lava', pos: [0, 0], size: [1, 1], rotDeg: 0 }] },
      { ...base(), objects: [{ id: 'h', type: 'hill', pos: [0, 0], radius: Infinity, height: 1 }] },
      { ...base(), objects: Array.from({ length: 10000 }, (_, i) => ({ id: `w${i}`, type: 'wall', pos: [0, 0], size: [1, 1], rotDeg: 0 })) },
      { ...base(), objects: 'x' },
      { ...base(), goal: null },
      { ...base(), goal: { type: 'allBallsInGoals', minBalls: 7 } },
      { ...base(), goal: { type: 'allBallsInGoals', maxMoves: 0.5 } },
      { ...base(), goal: { type: 'allBallsInGoals', timeLimitSec: -1 } },
      { ...base(), goal: { type: 'allBallsInGoals', checkpoints: { order: 'abc', strict: 1 } } },
      { ...base(), balls: [{ id: { toString: 1 }, pos: [0, -6] }] },
      { ...base(), objects: [{ id: 'x', type: { toString: 1 }, pos: [0, 0] }] },
    ];
    for (const b of bad) {
      expect(() => validateLevel(b)).not.toThrow();
      expect(validateLevel(b).ok).toBe(false);
    }
  });

  test('rejects a zone or booster over a hill', () => {
    const l = base();
    l.objects.push({ id: 'hl', type: 'hill', pos: [-3, 0], radius: 1.5, height: 0.5 });
    l.objects.push({ id: 'zn', type: 'zone', material: 'ice', pos: [-2, 0], size: [2, 2], rotDeg: 0 });
    expect(paths(l)).toContain('objects[2].pos');
  });

  test('rejects stacked pits deeper than the walls reach', () => {
    const l = base();
    const pit = { type: 'hill' as const, pos: [3, 0] as [number, number], radius: 2, height: -1.5 };
    l.objects.push({ id: 'p1', ...pit }, { id: 'p2', ...pit });
    expect(paths(l)).toContain('objects');
  });

  test('rejects terrain that rises into the lid', () => {
    const l = base();
    l.objects.push({ id: 'hl1', type: 'hill', pos: [3, 0], radius: 2, height: 1.2 });
    expect(paths(l)).toContain('objects');
  });

  test('a single deepest pit and a modest hill are fine', () => {
    const l = base();
    l.objects.push({ id: 'p1', type: 'hill', pos: [3, 0], radius: 1.5, height: -1.5 });
    l.objects.push({ id: 'hl1', type: 'hill', pos: [-3, 2], radius: 1.5, height: 0.5 });
    expect(paths(l)).toEqual([]);
  });

  test('a mover must stay inside the board at both ends', () => {
    const l = base();
    l.objects.push({ id: 'm', type: 'mover', from: [0, 0], to: [4.99, 7.99], size: [3, 3], rotDeg: 45, periodSec: 1 });
    expect(paths(l)).toContain('objects[1].to');
    l.objects[1] = { id: 'm', type: 'mover', from: [0, 0], to: [3, 0], size: [3, 1], rotDeg: 0, periodSec: 2 };
    expect(paths(l)).toEqual([]);
  });

  test('a spinner sweep must stay inside the board', () => {
    const l = base();
    l.objects.push({ id: 's', type: 'spinner', pos: [3, 0], length: 6, speedDeg: 90 });
    expect(paths(l)).toContain('objects[1].length');
  });
});
