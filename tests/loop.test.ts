import { expect, test } from 'vitest';
import { advance } from '../src/game/engine/loop';

const DT = 1 / 120;

test('exact frame gives exact steps', () => {
  const r = advance(0, 2 * DT, DT, 8);
  expect(r.steps).toBe(2);
  expect(r.accumulator).toBeCloseTo(0, 9);
});

test('remainder carries over', () => {
  const r = advance(0, 1.5 * DT, DT, 8);
  expect(r.steps).toBe(1);
  expect(r.accumulator).toBeCloseTo(0.5 * DT, 9);
  const r2 = advance(r.accumulator, 0.5 * DT, DT, 8);
  expect(r2.steps).toBe(1);
});

test('huge frame delta is clamped', () => {
  const r = advance(0, 30, DT, 8);
  expect(r.steps).toBe(8);
  expect(r.accumulator).toBeLessThan(DT);
});
