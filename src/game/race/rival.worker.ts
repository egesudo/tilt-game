import { initPhysics } from '../physics/world';
import { makeRival } from './rival';
import type { LevelData } from '../level/schema';
import type { Keyframes } from '../../levels/solutions';
import type { Difficulty } from './types';

/** Rival worker: one rival run per message (spec §5.5: generated off the main thread). */
interface Request {
  id: number;
  level: LevelData;
  keys: Keyframes;
  d: Difficulty;
  seed: number;
}
const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<Request>) => void) | null;
  postMessage(message: unknown): void;
};
ctx.onmessage = async (e) => {
  const { id, level, keys, d, seed } = e.data;
  try {
    await initPhysics();
    ctx.postMessage({ id, run: makeRival(level, keys, d, seed) });
  } catch (err) {
    ctx.postMessage({ id, error: String(err) });
  }
};
