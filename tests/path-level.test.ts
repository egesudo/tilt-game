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
    for (const l of [...WORLDS.filter((w) => w.id !== 'w4' && w.id !== 'w5').flatMap((w) => w.levels), ...LAB]) {
      expect(validateLevel(JSON.parse(JSON.stringify(l))).ok, l.id).toBe(true);
      expect(isPathBoard(l), l.id).toBe(false);
    }
  });
  describe('obstacles on the path (Plan 8)', () => {
    const withObj = (o: Record<string, unknown>, extra?: Record<string, unknown>) => {
      const d = pathFixture();
      objs(d).push(o);
      if (extra) objs(d).push(extra);
      return d;
    };
    const at = (d: Record<string, unknown>) => objs(d).length - 1;

    it('a zone or booster must lie wholly on the path', () => {
      expect(errorsOf(withObj({ id: 'z', type: 'zone', material: 'ice', pos: [0, -3], size: [1.8, 1], rotDeg: 0 }))).toEqual([]);
      const bad = withObj({ id: 'z', type: 'zone', material: 'ice', pos: [0, -3], size: [2.4, 1], rotDeg: 0 });
      expect(errorsOf(bad)).toContain(`objects[${at(bad)}].pos`);
      expect(errorsOf(withObj({ id: 'k', type: 'booster', pos: [0, -3], size: [1.8, 1], rotDeg: 0 }))).toEqual([]);
      const badB = withObj({ id: 'k', type: 'booster', pos: [0, -3], size: [2.4, 1], rotDeg: 0 });
      expect(errorsOf(badB)).toContain(`objects[${at(badB)}].pos`);
    });

    it('a zone may span two touching pieces', () => {
      expect(errorsOf(withObj({ id: 'z', type: 'zone', material: 'ice', pos: [0, 0], size: [1.5, 1.5], rotDeg: 0 }))).toEqual([]);
    });

    it("a mover's whole sweep must be on the path", () => {
      const mover = { id: 'm', type: 'mover', from: [0, -4], to: [0, 2], size: [1, 0.5], rotDeg: 0, periodSec: 2 };
      expect(errorsOf(withObj(mover))).toEqual([]);
      const bad = withObj({ ...mover, to: [2, 2] });
      expect(errorsOf(bad)).toContain(`objects[${at(bad)}].to`);
    });

    it('a bumper or wall footprint must be on the path', () => {
      const bad = withObj({ id: 'b', type: 'bumper', pos: [0.9, -3], radius: 0.4 });
      expect(errorsOf(bad)).toContain(`objects[${at(bad)}].pos`);
      expect(errorsOf(withObj({ id: 'b', type: 'bumper', pos: [0, -3], radius: 0.4 }))).toEqual([]);
      const badW = withObj({ id: 'w', type: 'wall', pos: [0, -3], size: [2.4, 0.3], rotDeg: 0 });
      expect(errorsOf(badW)).toContain(`objects[${at(badW)}].pos`);
    });

    it('a spinner needs only its hub on the path', () => {
      expect(errorsOf(withObj({ id: 's', type: 'spinner', pos: [0, -3], length: 3, speedDeg: 90 }))).toEqual([]);
    });

    it('pieces touching only at a corner are rejected', () => {
      // p2 moved so it meets p1 only at the corner (1, 0).
      const d = pathFixture();
      objs(d)[1] = { id: 'p2', type: 'path', pos: [2, 1], size: [2, 2] };
      expect(errorsOf(d)).toContain('objects[1].pos');
      const r = validateLevel(d);
      expect(r.ok ? '' : r.errors.map((e) => e.message).join()).toMatch(/corner/);
    });
  });
});
