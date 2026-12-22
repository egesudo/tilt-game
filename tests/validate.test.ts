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
});
