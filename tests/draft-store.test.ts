import { expect, test } from 'vitest';
import { validateLevel } from '../src/game/level/validate';
import { newDraft, place } from '../src/game/editor/model';
import { DRAFT_KEY, loadDraft, saveDraft } from '../src/game/store/draft';

function mem(init: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

test('loadDraft falls back on junk', () => {
  for (const v of ['{', 'null', JSON.stringify({ schemaVersion: 2 })]) {
    const d = loadDraft(mem({ [DRAFT_KEY]: v }));
    expect(validateLevel(d).ok).toBe(true);
    expect(d.objects).toEqual([]);
  }
  const broken = { ...mem(), getItem: () => { throw new Error('blocked'); } } as Storage;
  expect(validateLevel(loadDraft(broken)).ok).toBe(true);
  expect(validateLevel(loadDraft(mem())).ok).toBe(true);
});

test('a saved draft round-trips', () => {
  const s = mem();
  const d = place(newDraft('board'), 'wall', [1, 1])!.level;
  saveDraft(d, s);
  expect(loadDraft(s)).toEqual(d);
});

test('saveDraft is silent when storage fails', () => {
  const full = { ...mem(), setItem: () => { throw new Error('quota'); } } as Storage;
  expect(() => saveDraft(newDraft('board'), full)).not.toThrow();
});

test('a draft with a malformed item opens fresh (it would crash the board)', () => {
  const base = newDraft('board');
  const noPos = { ...base, balls: [{ id: 'b1' }] };
  const noSize = place(base, 'wall', [0, 0])!.level;
  delete (noSize.objects[0] as { size?: unknown }).size;
  for (const bad of [noPos, noSize]) {
    const d = loadDraft(mem({ [DRAFT_KEY]: JSON.stringify(bad) }));
    expect(validateLevel(d).ok).toBe(true);
    expect(d.objects).toEqual([]);
  }
});
