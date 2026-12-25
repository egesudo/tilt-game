import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { LevelData } from '../src/game/level/schema';
import type { LoadOptions } from '../src/game/replay/autopilot';
import type { SimEvent } from '../src/game/sim/simulation';
import type { Keyframes, Solutions } from '../src/levels/solutions';
import { demoItems, runDemo, type DemoHost, type DemoItem } from '../src/ui/demo';

const lvl = (id: string) => ({ id }) as unknown as LevelData;
const L1 = lvl('l1'), L2 = lvl('l2'), L3 = lvl('l3');
const K1: Keyframes = [[0, 0, 1]], K2: Keyframes = [[0, 1, 0]];
const ITEMS: DemoItem[] = [{ level: L1, keys: K1 }, { level: L2, keys: K2 }];
const OPTS = { still: false, pauseMs: 1500, maxMs: 30_000 };

function host() {
  const calls: [LevelData, LoadOptions][] = [];
  let listener: ((e: SimEvent) => void) | null = null;
  const h = {
    time: 0,
    calls,
    get listening() { return listener !== null; },
    emit: (e: SimEvent) => listener?.(e),
    loadLevel: (level: LevelData, opts: LoadOptions) => void calls.push([level, opts]),
    on: (cb: (e: SimEvent) => void) => {
      listener = cb;
      return () => { listener = null; };
    },
    timeMs: () => h.time,
  };
  return h satisfies DemoHost;
}

const won: SimEvent = { type: 'levelWon', timeMs: 3000, moves: 1 };
const failed: SimEvent = { type: 'levelFailed', reason: 'trap', timeMs: 900, moves: 1 };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test('demo items keep level order and skip levels without a solution', () => {
  const sol = { l3: { keys: K2 }, l1: { keys: K1 } } as unknown as Solutions;
  expect(demoItems([L1, L2, L3], sol)).toEqual([{ level: L1, keys: K1 }, { level: L3, keys: K2 }]);
});

test('plays the first item with its keys', async () => {
  const h = host();
  runDemo(h, Promise.resolve(ITEMS), OPTS);
  await vi.advanceTimersByTimeAsync(0);
  expect(h.calls).toEqual([[L1, { autopilot: K1, still: false, menu: true }]]);
});

test('a win waits pauseMs, then plays the next, wrapping around', async () => {
  const h = host();
  runDemo(h, Promise.resolve(ITEMS), OPTS);
  await vi.advanceTimersByTimeAsync(0);
  h.emit(won);
  await vi.advanceTimersByTimeAsync(1499);
  expect(h.calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(h.calls[1][0]).toBe(L2);
  h.emit(won);
  await vi.advanceTimersByTimeAsync(1500);
  expect(h.calls[2][0]).toBe(L1);
});

test('a failure or running past maxMs skips to the next at once', async () => {
  const h = host();
  runDemo(h, Promise.resolve(ITEMS), OPTS);
  await vi.advanceTimersByTimeAsync(0);
  h.emit(failed);
  expect(h.calls[1][0]).toBe(L2);
  h.time = 30_001;
  await vi.advanceTimersByTimeAsync(500);
  expect(h.calls[2][0]).toBe(L1);
});

test('stopping before the solutions arrive loads nothing', async () => {
  const h = host();
  let resolve!: (v: DemoItem[]) => void;
  const stop = runDemo(h, new Promise((r) => (resolve = r)), OPTS);
  stop();
  resolve(ITEMS);
  await vi.advanceTimersByTimeAsync(5000);
  expect(h.calls).toHaveLength(0);
  expect(h.listening).toBe(false);
});

test('stopping cancels a pending next and unsubscribes', async () => {
  const h = host();
  const stop = runDemo(h, Promise.resolve(ITEMS), OPTS);
  await vi.advanceTimersByTimeAsync(0);
  h.emit(won);
  stop();
  h.time = 99_999;
  await vi.advanceTimersByTimeAsync(10_000);
  expect(h.calls).toHaveLength(1);
  expect(h.listening).toBe(false);
});

test('still mode loads the first item still and never advances', async () => {
  const h = host();
  runDemo(h, Promise.resolve(ITEMS), { ...OPTS, still: true });
  await vi.advanceTimersByTimeAsync(0);
  h.emit(won);
  h.emit(failed);
  h.time = 99_999;
  await vi.advanceTimersByTimeAsync(10_000);
  expect(h.calls).toEqual([[L1, { autopilot: K1, still: true, menu: true }]]);
});

test('no items: nothing is loaded', async () => {
  const h = host();
  runDemo(h, Promise.resolve([]), OPTS);
  await vi.advanceTimersByTimeAsync(5000);
  expect(h.calls).toHaveLength(0);
});

test('an autoRestart moves the demo on', async () => {
  const h = host();
  runDemo(h, Promise.resolve(ITEMS), OPTS);
  await vi.advanceTimersByTimeAsync(0);
  h.emit({ type: 'autoRestart' });
  expect(h.calls[1][0]).toBe(L2);
});
