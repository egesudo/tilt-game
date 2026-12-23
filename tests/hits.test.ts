import { expect, test } from 'vitest';
import { HitTracker, rollFloorOf, type RawContact } from '../src/game/sim/hits';

const wall = (tag: RawContact['tag'] = 'wood', n = { x: 1, y: 0, z: 0 }): RawContact => ({ key: 'w', tag, normal: n });
const V = { x: -3, y: 0, z: 0 };

test('a new wall contact hits with the approach speed', () => {
  expect(new HitTracker().update('b', [wall()], V, 0)).toEqual([{ surface: 'wood', speed: 3 }]);
});

test('a contact that stays does not hit again', () => {
  const h = new HitTracker();
  h.update('b', [wall()], V, 0);
  expect(h.update('b', [wall()], V, 8)).toEqual([]);
});

test('a contact that returns within the cooldown is silent', () => {
  const h = new HitTracker();
  h.update('b', [wall()], V, 0);
  h.update('b', [], V, 10);
  expect(h.update('b', [wall()], V, 30)).toEqual([]);
  h.update('b', [], V, 60);
  expect(h.update('b', [wall()], V, 100)).toHaveLength(1);
});

test('an upward normal is a floor landing', () => {
  expect(new HitTracker().update('b', [wall('wood', { x: 0, y: 1, z: 0 })], { x: 0, y: -2, z: 0 }, 0)).toEqual([{ surface: 'floor', speed: 2 }]);
});

test('a ramp side knocks as wood', () => {
  expect(new HitTracker().update('b', [wall('ramp')], V, 0)[0].surface).toBe('wood');
});

test('the lid and bumpers never hit', () => {
  const h = new HitTracker();
  expect(h.update('b', [wall('lid'), { ...wall('bumper'), key: 'p' }], V, 0)).toEqual([]);
});

test('a downward normal never hits', () => {
  expect(new HitTracker().update('b', [wall('wood', { x: 0, y: -1, z: 0 })], { x: 0, y: 3, z: 0 }, 0)).toEqual([]);
});

test('below minSpeed nothing hits', () => {
  expect(new HitTracker().update('b', [wall()], { x: -0.1, y: 0, z: 0 }, 0)).toEqual([]);
});

test('ball–ball uses the relative velocity', () => {
  const c: RawContact = { key: 'o', tag: 'ball', normal: { x: 1, y: 0, z: 0 }, relVel: { x: -2, y: 0, z: 0 } };
  expect(new HitTracker().update('b', [c], { x: 0, y: 0, z: 0 }, 0)).toEqual([{ surface: 'ball', speed: 2 }]);
});

test('rolling floors follow the spec mapping', () => {
  expect(rollFloorOf('floor', 'ice')).toBe('ice');
  expect(rollFloorOf('floor', 'none')).toBe('felt');
  expect(rollFloorOf('ramp', 'none')).toBe('felt');
  expect(rollFloorOf('metal', 'none')).toBe('wood');
  expect(rollFloorOf('wood', 'sand')).toBe('wood');
});
