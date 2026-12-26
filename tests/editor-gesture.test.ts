import { expect, test } from 'vitest';
import { Gesture, type GestureEvent } from '../src/game/editor/gesture';

const types = (es: GestureEvent[]) => es.map((e) => e.type);

test('a short still touch is a tap', () => {
  const g = new Gesture();
  g.down(1, { x: 100, y: 100 }, 0);
  g.move(1, { x: 103, y: 102 }, 100);
  expect(types(g.up(1, 200))).toEqual(['tap']);
});

test('a long press without moving is not a tap', () => {
  const g = new Gesture();
  g.down(1, { x: 100, y: 100 }, 0);
  expect(g.up(1, 900)).toEqual([]);
});

test('moving past 10 px starts a drag', () => {
  const g = new Gesture();
  g.down(1, { x: 100, y: 100 }, 0);
  const a = g.move(1, { x: 130, y: 100 }, 50);
  expect(types(a)).toEqual(['dragStart', 'drag']);
  expect(a[0]).toMatchObject({ at: { x: 100, y: 100 } });
  expect(types(g.move(1, { x: 140, y: 100 }, 60))).toEqual(['drag']);
  expect(types(g.up(1, 70))).toEqual(['dragEnd']);
});

test('pinch never moves or selects', () => {
  const g = new Gesture();
  const all: GestureEvent[] = [];
  all.push(...g.down(1, { x: 100, y: 100 }, 0));
  all.push(...g.down(2, { x: 120, y: 100 }, 10));
  all.push(...g.move(1, { x: 80, y: 100 }, 20));
  all.push(...g.move(2, { x: 160, y: 100 }, 30));
  all.push(...g.up(1, 40));
  all.push(...g.up(2, 50));
  expect(all.some((e) => e.type === 'tap' || e.type === 'dragStart' || e.type === 'drag')).toBe(false);
  const scale = all.filter((e) => e.type === 'pinch').reduce((s, e) => s * (e as { scale: number }).scale, 1);
  expect(scale).toBeCloseTo(4);
});

test('a second finger cancels a drag', () => {
  const g = new Gesture();
  g.down(1, { x: 100, y: 100 }, 0);
  g.move(1, { x: 140, y: 100 }, 10);
  expect(types(g.down(2, { x: 200, y: 200 }, 20))).toEqual(['cancel']);
  g.up(2, 30);
  expect(types(g.up(1, 40))).toEqual([]);
});
