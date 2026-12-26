import { expect, test } from 'vitest';
import type { LevelData } from '../src/game/level/schema';
import { dragHandle, handlesOf, hitTest } from '../src/game/editor/hit';
import { findRef, newDraft, place, setFields } from '../src/game/editor/model';

const put = (l: LevelData, tool: Parameters<typeof place>[1], at: [number, number], fields: Record<string, unknown> = {}) => {
  const r = place(l, tool, at)!;
  return { level: setFields(r.level, r.ref, fields), ref: r.ref };
};

test('a rotated wall is hit along its length', () => {
  const { level, ref } = put(newDraft('board'), 'wall', [0, 0], { size: [4, 0.4], rotDeg: 90 });
  expect(hitTest(level, [0, 1.5], 0)).toEqual(ref);
  expect(hitTest(level, [1.5, 0], 0)).toBeNull();
});

test('a ball on a zone wins', () => {
  const { level } = put(newDraft('board'), 'zone', [0, -5], { size: [3, 3] });
  expect(hitTest(level, [0, -5], 0)).toEqual({ kind: 'ball', id: 'b1' });
  expect(hitTest(level, [1, -4], 0)?.kind).toBe('object');
});

test('slop widens small things for a finger', () => {
  const { level, ref } = put(newDraft('board'), 'pillar', [0, 0]);
  expect(hitTest(level, [0, 0.55], 0)).toBeNull();
  expect(hitTest(level, [0, 0.55], 0.3)).toEqual(ref);
});

test('a mover is hit at its midpoint and has two ends', () => {
  const { level, ref } = put(newDraft('board'), 'mover', [0, 0], { from: [-2, 0], to: [2, 0] });
  expect(hitTest(level, [0, 0], 0)).toEqual(ref);
  const kinds = handlesOf(findRef(level, ref)!).map((h) => h.kind);
  expect(kinds).toEqual(expect.arrayContaining(['from', 'to', 'size']));
});

test('the size handle keeps the opposite corner', () => {
  const { level, ref } = put(newDraft('board'), 'block', [0, 0]);
  const h = handlesOf(findRef(level, ref)!).find((x) => x.kind === 'size')!;
  expect(h.at).toEqual([0.75, 0.75]);
  const out = findRef(dragHandle(level, ref, 'size', [3, 3], true), ref) as unknown as { pos: number[]; size: number[] };
  expect(out.pos[0] - out.size[0] / 2).toBeCloseTo(-0.75);
  expect(out.pos[1] - out.size[1] / 2).toBeCloseTo(-0.75);
  expect(out.size[0] % 0.5).toBeCloseTo(0);
});

test('a hole radius stays in range', () => {
  const l = newDraft('board');
  const ref = { kind: 'hole' as const, id: 'g1' };
  const small = findRef(dragHandle(l, ref, 'radius', [0, 5], false), ref) as unknown as { radius: number };
  const big = findRef(dragHandle(l, ref, 'radius', [9, 5], false), ref) as unknown as { radius: number };
  expect(small.radius).toBeCloseTo(0.3);
  expect(big.radius).toBe(3);
});

test('a mover end moves alone', () => {
  const { level, ref } = put(newDraft('board'), 'mover', [0, 0], { from: [-2, 0], to: [2, 0] });
  const m = findRef(dragHandle(level, ref, 'to', [3.2, 1.1], true), ref) as unknown as { from: number[]; to: number[] };
  expect(m.from).toEqual([-2, 0]);
  expect(m.to).toEqual([3, 1]);
});

test('balls have no handles', () => {
  const l = newDraft('board');
  expect(handlesOf(l.balls[0]!)).toEqual([]);
});
