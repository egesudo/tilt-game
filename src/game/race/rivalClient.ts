import { initPhysics } from '../physics/world';
import type { LevelData } from '../level/schema';
import type { Keyframes } from '../../levels/solutions';
import { fallbackRival, makeRival, type RivalRun } from './rival';
import type { Difficulty } from './types';

type Reply = { id: number; run?: RivalRun; error?: string };

let worker: Worker | null = null;
let broken = typeof Worker === 'undefined';
let nextId = 1;
const waiting = new Map<number, (run: RivalRun | null) => void>();

/** A broken worker hands every pending and later request to the main thread. */
function fail(): void {
  broken = true;
  worker?.terminate();
  worker = null;
  for (const done of waiting.values()) done(null);
  waiting.clear();
}

function fromWorker(level: LevelData, keys: Keyframes, d: Difficulty, seed: number): Promise<RivalRun | null> {
  if (broken) return Promise.resolve(null);
  try {
    if (!worker) {
      worker = new Worker(new URL('./rival.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<Reply>) => {
        waiting.get(e.data.id)?.(e.data.run ?? null);
        waiting.delete(e.data.id);
      };
      worker.onerror = () => fail();
    }
  } catch {
    fail();
    return Promise.resolve(null);
  }
  const id = nextId++;
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    worker!.postMessage({ id, level, keys, d, seed });
  });
}

/** One rival run, generated in a worker when there is one, else (or on its error) on this thread. */
export async function requestRival(level: LevelData, keys: Keyframes, d: Difficulty, seed: number): Promise<RivalRun> {
  const run = await fromWorker(level, keys, d, seed);
  if (run) return run;
  await initPhysics();
  try {
    return makeRival(level, keys, d, seed);
  } catch {
    // Last resort: the stored solution after a wait (spec §5.5).
    return fallbackRival(level, keys, d);
  }
}
