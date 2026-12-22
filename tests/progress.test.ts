import { expect, test } from 'vitest';
import { emptyProgress, loadProgress, recordResult, saveProgress } from '../src/game/store/progress';

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
}

test('keeps the best of each field independently', () => {
  let p = emptyProgress();
  p = recordResult(p, 'x', { timeMs: 9000, moves: 2, stars: 2 }).progress;
  p = recordResult(p, 'x', { timeMs: 7000, moves: 5, stars: 1 }).progress;
  expect(p.levels.x).toEqual({ stars: 2, bestTimeMs: 7000, bestMoves: 2 });
});

test('reports what improved', () => {
  const first = recordResult(emptyProgress(), 'x', { timeMs: 9000, moves: 2, stars: 2 });
  expect(first.improved).toEqual({ stars: true, time: true, moves: true });
  const second = recordResult(first.progress, 'x', { timeMs: 8000, moves: 3, stars: 2 });
  expect(second.improved).toEqual({ stars: false, time: true, moves: false });
});

test('recordResult does not mutate its input', () => {
  const p = emptyProgress();
  recordResult(p, 'x', { timeMs: 1, moves: 1, stars: 3 });
  expect(p.levels).toEqual({});
});

test('round-trips', () => {
  const s = memoryStorage();
  const p = recordResult(emptyProgress(), 'w1-01', { timeMs: 3000, moves: 1, stars: 3 }).progress;
  saveProgress(s, p);
  expect(loadProgress(s)).toEqual(p);
});

test('corrupt storage returns empty progress', () => {
  const s = memoryStorage();
  for (const bad of ['{', '"x"', '{"v":2,"levels":{}}', '{"v":1,"levels":{"a":{"stars":9}}}', '{"v":1,"levels":[]}']) {
    s.setItem('tilt.progress.v1', bad);
    const p = loadProgress(s);
    expect(p.v).toBe(1);
    expect(Object.values(p.levels).every((r) => r.stars >= 1 && r.stars <= 3)).toBe(true);
  }
});
