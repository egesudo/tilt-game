import { expect, test } from 'vitest';
import { History } from '../src/game/editor/history';
import { newDraft, setSettings } from '../src/game/editor/model';

const named = (n: number) => setSettings(newDraft('board', 'u-test0000'), { name: `n${n}` });

test('history keeps at least 50 steps and redoes', () => {
  const h = new History(named(0));
  for (let i = 1; i <= 60; i++) h.push(named(i));
  for (let i = 59; i >= 0; i--) expect(h.undo()!.name.tr).toBe(`n${i}`);
  expect(h.canUndo).toBe(false);
  expect(h.undo()).toBeNull();
  expect(h.redo()!.name.tr).toBe('n1');
  h.push(named(99));
  expect(h.canRedo).toBe(false);
  expect(h.now.name.tr).toBe('n99');
});

test('an equal level is not a step', () => {
  const h = new History(named(0));
  h.push(named(0));
  expect(h.canUndo).toBe(false);
});

test('the oldest step drops beyond the limit', () => {
  const h = new History(named(0), 3);
  for (let i = 1; i <= 5; i++) h.push(named(i));
  let n = 0;
  while (h.undo()) n++;
  expect(n).toBe(3);
  expect(h.now.name.tr).toBe('n2');
});
