import { expect, test } from 'vitest';
import { editorProjection } from '../src/game/engine/editorView';
import type { BoardSpec } from '../src/game/level/schema';

const board: BoardSpec = { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 };

test('zoom 1 centres the board and keeps it inside', () => {
  for (const size of [{ w: 400, h: 800 }, { w: 800, h: 400 }]) {
    const p = editorProjection(board, { center: [0, 0], zoom: 1 }, size);
    const c = p.toScreen([0, 0]);
    expect(c.x).toBeCloseTo(size.w / 2);
    expect(c.y).toBeCloseTo(size.h / 2);
    const tl = p.toScreen([-5.6, 8.6]);
    const br = p.toScreen([5.6, -8.6]);
    expect(tl.x).toBeGreaterThanOrEqual(-1e-9);
    expect(tl.y).toBeGreaterThanOrEqual(-1e-9);
    expect(br.x).toBeLessThanOrEqual(size.w + 1e-9);
    expect(br.y).toBeLessThanOrEqual(size.h + 1e-9);
  }
});

test('board +y is up on screen', () => {
  const p = editorProjection(board, { center: [0, 0], zoom: 1 }, { w: 400, h: 800 });
  expect(p.toScreen([0, 8]).y).toBeLessThan(p.toScreen([0, -8]).y);
  expect(p.toScreen([4, 0]).x).toBeGreaterThan(p.toScreen([-4, 0]).x);
});

test('toBoard undoes toScreen', () => {
  const p = editorProjection(board, { center: [1.5, -2], zoom: 2.5 }, { w: 390, h: 700 });
  for (const q of [[0, 0], [3, 4], [-5, 8], [2.25, -7.5], [-1, -1]] as [number, number][]) {
    const s = p.toScreen(q);
    const b = p.toBoard(s.x, s.y);
    expect(b[0]).toBeCloseTo(q[0], 9);
    expect(b[1]).toBeCloseTo(q[1], 9);
  }
});

test('zoom 2 doubles the scale and zoom is clamped', () => {
  const s = { w: 400, h: 800 };
  const one = editorProjection(board, { center: [0, 0], zoom: 1 }, s).unitPx;
  expect(editorProjection(board, { center: [0, 0], zoom: 2 }, s).unitPx).toBeCloseTo(2 * one);
  expect(editorProjection(board, { center: [0, 0], zoom: 9 }, s).unitPx).toBeCloseTo(4 * one);
  expect(editorProjection(board, { center: [0, 0], zoom: 0.1 }, s).unitPx).toBeCloseTo(one);
});

test('insets keep the board between the bars', () => {
  const p = editorProjection(board, { center: [0, 0], zoom: 1 }, { w: 400, h: 800 }, { top: 60, bottom: 200 });
  expect(p.toScreen([0, 8.6]).y).toBeGreaterThanOrEqual(60 - 1e-9);
  expect(p.toScreen([0, -8.6]).y).toBeLessThanOrEqual(600 + 1e-9);
  expect(p.toScreen([0, 0]).y).toBeCloseTo(60 + 540 / 2);
});

test('a right inset keeps the board left of a side panel', () => {
  const p = editorProjection(board, { center: [0, 0], zoom: 1 }, { w: 1200, h: 800 }, { top: 60, bottom: 0, right: 320 });
  expect(p.toScreen([0, 0]).x).toBeCloseTo(880 / 2);
  expect(p.toScreen([5.6, 0]).x).toBeLessThanOrEqual(880 + 1e-9);
});
