import { expect, test } from 'vitest';
import { issues } from '../src/game/editor/issues';
import { newDraft, place } from '../src/game/editor/model';
import { en, tr } from '../src/i18n/strings';

test('an off-board goal points at the goal', () => {
  const d = newDraft('board');
  d.holes[0]!.pos = [0, 20];
  const is = issues(d);
  expect(is.length).toBeGreaterThan(0);
  expect(is[0]!.ref).toEqual({ kind: 'hole', id: 'g1' });
  expect(is[0]!.key).toBe('editor.err.outside');
});

test('overlapping path pieces point at objects', () => {
  const d = place(newDraft('path'), 'path', [0, 0])!.level;
  const is = issues(d);
  expect(is.some((i) => i.ref?.kind === 'object' && i.key === 'editor.err.overlap')).toBe(true);
});

test('a valid draft has no issues', () => {
  expect(issues(newDraft('board'))).toEqual([]);
  expect(issues(newDraft('path'))).toEqual([]);
});

test('board errors have no item', () => {
  const d = newDraft('board');
  d.holes = [];
  expect(issues(d)[0]).toEqual({ ref: null, field: 'holes', key: 'editor.err.noGoal' });
});

test('every issue key is translated', async () => {
  const { ISSUE_KEYS } = await import('../src/game/editor/issues');
  for (const k of ISSUE_KEYS) {
    expect(tr[k], k).toBeTruthy();
    expect(en[k], k).toBeTruthy();
  }
});
