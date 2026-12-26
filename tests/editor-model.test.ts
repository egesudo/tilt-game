import { describe, expect, test } from 'vitest';
import { validateLevel } from '../src/game/level/validate';
import type { LevelData, LevelObject } from '../src/game/level/schema';
import { EDITOR, PALETTE } from '../src/game/editor/catalog';
import { count, findRef, moveTo, newDraft, place, remove, rotate, setSettings, snapV } from '../src/game/editor/model';

const ok = (l: LevelData) => {
  const v = validateLevel(l);
  if (!v.ok) throw new Error(JSON.stringify(v.errors));
};
const obj = (l: LevelData, id: string) => l.objects.find((o) => o.id === id) as LevelObject & Record<string, unknown>;

describe('editor model', () => {
  test('new draft is a valid 10×16 level', () => {
    for (const f of ['board', 'path'] as const) {
      const d = newDraft(f);
      ok(d);
      expect([d.board.width, d.board.depth]).toEqual([10, 16]);
      expect(d.balls).toHaveLength(1);
      expect(d.holes.filter((h) => h.kind === 'goal')).toHaveLength(1);
      expect(d.id).toMatch(/^u-[a-z0-9]{8}$/);
      if (f === 'path') {
        expect(d.board.floor).toBe('path');
        expect(d.objects.map((o) => o.type)).toEqual(['path']);
      } else expect(d.objects).toEqual([]);
    }
  });

  test('place adds the default object, snapped', () => {
    expect(snapV([1.2, 0.3], true)).toEqual([1, 0.5]);
    expect(snapV([1.2, 0.3], false)).toEqual([1.2, 0.3]);
    const d = newDraft('board');
    const before = structuredClone(d);
    const r = place(d, 'wall', snapV([1.2, 0.3], true))!;
    expect(r.ref.kind).toBe('object');
    const w = obj(r.level, r.ref.id);
    expect(w.type).toBe('wall');
    expect(w.pos).toEqual([1, 0.5]);
    expect(w.size).toEqual([3, 0.4]);
    expect(d).toEqual(before);
    ok(r.level);
  });

  test('every palette tool places a valid item', () => {
    for (const floor of ['board', 'path'] as const) {
      for (const g of PALETTE) {
        for (const tool of g.tools) {
          const d = newDraft(floor);
          const r = place(d, tool, floor === 'path' ? [0, 0] : [2, 2]);
          if (floor === 'board' && tool === 'path') {
            expect(r).toBeNull();
            continue;
          }
          if (floor === 'path' && tool === 'hill') {
            expect(r).toBeNull();
            continue;
          }
          expect(r, tool).not.toBeNull();
          expect(findRef(r!.level, r!.ref)).not.toBeNull();
        }
      }
    }
  });

  test('rotate steps 15° and wraps', () => {
    let { level: l, ref } = place(newDraft('board'), 'wall', [0, 0])!;
    for (let i = 0; i < 24; i++) l = rotate(l, ref, 15);
    expect(obj(l, ref.id).rotDeg).toBe(0);
    l = rotate(l, ref, -15);
    expect(obj(l, ref.id).rotDeg).toBe(345);
    const p = newDraft('path');
    const pref = { kind: 'object' as const, id: p.objects[0]!.id };
    expect(rotate(p, pref, 15)).toBe(p);
  });

  test('mover moves as a whole', () => {
    const { level, ref } = place(newDraft('board'), 'mover', [0, 0])!;
    const m = moveTo(level, ref, [1, 2]);
    expect(obj(m, ref.id).from).toEqual([-0.5, 2]);
    expect(obj(m, ref.id).to).toEqual([2.5, 2]);
  });

  test('floor switch', () => {
    const toBoard = setSettings(newDraft('path'), { floor: 'board' });
    expect(toBoard.objects.some((o) => o.type === 'path')).toBe(false);
    expect(toBoard.board.floor).toBeUndefined();
    ok(toBoard);
    const withHill = place(newDraft('board'), 'hill', [3, 0])!.level;
    const toPath = setSettings(withHill, { floor: 'path' });
    expect(toPath.board.floor).toBe('path');
    expect(toPath.objects.filter((o) => o.type === 'path')).toHaveLength(1);
    expect(toPath.objects.some((o) => o.type === 'hill')).toBe(false);
    ok(toPath);
  });

  test('checkpoints follow the board', () => {
    const a = place(newDraft('board'), 'checkpoint', [2, 0])!;
    const b = place(a.level, 'checkpoint', [-2, 0])!;
    expect(b.level.goal.checkpoints).toEqual([a.ref.id, b.ref.id]);
    const c = remove(b.level, a.ref);
    expect(c.goal.checkpoints).toEqual([b.ref.id]);
    expect(remove(c, b.ref).goal.checkpoints).toBeUndefined();
  });

  test('minBalls follows the balls', () => {
    const two = place(newDraft('board'), 'ball', [2, -5])!;
    const set = setSettings(two.level, { minBalls: 1 });
    expect(set.goal.minBalls).toBe(1);
    expect(remove(set, two.ref).goal.minBalls).toBeUndefined();
  });

  test('object cap', () => {
    let l = newDraft('board');
    let i = 0;
    while (count(l) < EDITOR.maxObjects) {
      const x = -4 + (i % 9);
      const y = -7 + Math.floor(i / 9);
      l = place(l, 'zone', [x, y])!.level;
      i++;
    }
    expect(count(l)).toBe(120);
    expect(place(l, 'pillar', [0, 0])).toBeNull();
  });

  test('settings clamp', () => {
    const s = setSettings(newDraft('board'), { width: 20, depth: 5, name: 'x'.repeat(50) });
    expect([s.board.width, s.board.depth]).toEqual([14, 8]);
    expect(s.name.tr).toHaveLength(40);
    expect(s.name.en).toBe(s.name.tr);
  });
});
