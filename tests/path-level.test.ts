import { describe, expect, it } from 'vitest';
import { validateLevel } from '../src/game/level/validate';
import { isPathBoard, pathPieces, pieceAt } from '../src/game/level/path';
import { LAB, WORLDS } from '../src/levels';
import { pathFixture } from './path-fixture';

const errorsOf = (d: unknown) => {
  const r = validateLevel(d);
  return r.ok ? [] : r.errors.map((e) => e.path);
};
const objs = (d: Record<string, unknown>) => d.objects as Record<string, unknown>[];

describe('path levels', () => {
  it('a path level validates', () => {
    const r = validateLevel(pathFixture());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(isPathBoard(r.level)).toBe(true);
    expect(pathPieces(r.level).map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(pieceAt(r.level, 0, 4.5, 0.6)?.id).toBe('p2');
    expect(pieceAt(r.level, 1.5, 0, 0)).toBeNull();
  });

  it('a hole that hangs over the edge is rejected', () => {
    const d = pathFixture();
    (d.holes as Record<string, unknown>[])[0]!.pos = [0.8, 4.5];
    expect(errorsOf(d)).toContain('holes[0].pos');
  });

  it('a ball start off the path is rejected', () => {
    const d = pathFixture();
    (d.balls as Record<string, unknown>[])[0]!.pos = [2.5, -5];
    expect(errorsOf(d)).toContain('balls[0].pos');
  });

  it('a checkpoint or obstacle off the path is rejected', () => {
    const d = pathFixture();
    objs(d).push({ id: 'c1', type: 'checkpoint', pos: [3, 0], radius: 0.5 });
    objs(d).push({ id: 'w1', type: 'wall', pos: [-3, 2], size: [0.4, 1], rotDeg: 0 });
    const e = errorsOf(d);
    expect(e).toContain('objects[2].pos');
    expect(e).toContain('objects[3].pos');
  });

  it('overlapping pieces are rejected, touching ones are fine', () => {
    const d = pathFixture();
    objs(d)[1]!.pos = [0, 2.5];
    expect(errorsOf(d)).toContain('objects[1].pos');
    const side = pathFixture();
    objs(side).push({ id: 'p3', type: 'path', pos: [2, -1], size: [2, 2] });
    expect(errorsOf(side)).toEqual([]);
  });

  it('pieces that do not touch are at least a path width apart', () => {
    // A ball (0.6 across) rolls straight over a narrow slit, so a near gap would be a shortcut.
    const near = pathFixture();
    objs(near).push({ id: 'p3', type: 'path', pos: [2.2, -1], size: [2, 2] });
    expect(errorsOf(near)).toContain('objects[2].pos');
    const far = pathFixture();
    objs(far).push({ id: 'p3', type: 'path', pos: [3, -1], size: [2, 2] });
    expect(errorsOf(far)).toEqual([]);
  });

  it('a piece narrower than 1.0 is rejected', () => {
    const d = pathFixture();
    objs(d)[0]!.size = [0.9, 6];
    expect(errorsOf(d)).toContain('objects[0].size');
  });

  it('hills are not allowed on a path board', () => {
    const d = pathFixture();
    objs(d).push({ id: 'h1', type: 'hill', pos: [0, -2], radius: 0.8, height: 0.3 });
    expect(errorsOf(d)).toContain('objects[2].type');
  });

  it('a path piece on a normal board is rejected', () => {
    const d = pathFixture();
    (d.board as Record<string, unknown>).floor = undefined;
    expect(errorsOf(d)).toContain('objects[0].type');
    const bad = pathFixture();
    (bad.board as Record<string, unknown>).floor = 'lava';
    expect(errorsOf(bad)).toContain('board.floor');
  });

  it('a path board needs at least one piece', () => {
    const d = pathFixture();
    d.objects = [];
    expect(errorsOf(d)).toContain('objects');
  });

  it('old levels still validate', () => {
    for (const l of [...WORLDS.filter((w) => w.id !== 'w4').flatMap((w) => w.levels), ...LAB]) {
      expect(validateLevel(JSON.parse(JSON.stringify(l))).ok, l.id).toBe(true);
      expect(isPathBoard(l), l.id).toBe(false);
    }
  });
});
