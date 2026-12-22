import { expect, test } from 'vitest';
import { MoveCounter } from '../src/game/rules/moves';

test('first engage counts one', () => {
  const m = new MoveCounter(250);
  m.update(false, 16);
  m.update(true, 16);
  m.update(true, 16);
  expect(m.count).toBe(1);
});

test('brief release under 250 ms does not count again', () => {
  const m = new MoveCounter(250);
  m.update(true, 16);
  for (let i = 0; i < 10; i++) m.update(false, 16); // 160 ms
  m.update(true, 16);
  expect(m.count).toBe(1);
});

test('release for 250 ms then engage counts two', () => {
  const m = new MoveCounter(250);
  m.update(true, 16);
  for (let i = 0; i < 16; i++) m.update(false, 16); // 256 ms
  m.update(true, 16);
  expect(m.count).toBe(2);
});

test('releaseMs 0 counts every touch', () => {
  const m = new MoveCounter(0);
  m.update(true, 16);
  m.update(false, 16);
  m.update(true, 16);
  expect(m.count).toBe(2);
});

test('reset clears the count', () => {
  const m = new MoveCounter(250);
  m.update(true, 16);
  m.reset();
  expect(m.count).toBe(0);
  m.update(true, 16);
  expect(m.count).toBe(1);
});
