import { expect, test } from 'vitest';
import { evaluateHole } from '../src/game/rules/capture';

const C = { captureSpeed: 2.4, pullRadiusFactor: 1.3, pullForce: 2 };
const hole = { pos: [0, 5] as [number, number], radius: 0.5 };
const at = (x: number, y: number, vx = 0, vz = 0) => ({ pos: { x, y: 0.3, z: -y }, vel: { x: vx, y: 0, z: vz } });

test('slow ball inside radius is captured', () => {
  expect(evaluateHole(at(0.1, 5, 1, 0), hole, C).kind).toBe('capture');
});

test('fast ball inside radius only gets pulled', () => {
  expect(evaluateHole(at(0.1, 5, 6, 0), hole, C).kind).toBe('pull');
});

test('ball outside pull radius is untouched', () => {
  expect(evaluateHole(at(2, 5), hole, C).kind).toBe('none');
});

test('pull points toward the hole centre', () => {
  const r = evaluateHole(at(0.6, 5, 5, 0), hole, C);
  expect(r.kind).toBe('pull');
  if (r.kind === 'pull') {
    expect(r.force.x).toBeLessThan(0);
    expect(Math.abs(r.force.z)).toBeLessThan(1e-9);
    expect(r.force.y).toBe(0);
  }
});

test('pull is stronger near the centre', () => {
  const near = evaluateHole(at(0.2, 5, 5, 0), hole, C);
  const far = evaluateHole(at(0.6, 5, 5, 0), hole, C);
  if (near.kind !== 'pull' || far.kind !== 'pull') throw new Error('expected pulls');
  expect(Math.abs(near.force.x)).toBeGreaterThan(Math.abs(far.force.x));
});
