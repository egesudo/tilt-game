import type { Keyframes } from '../../levels/solutions';
import type { TiltInput } from '../types';

/** How Game.loadLevel plays a level: by the player, or by a solution script (the menu demo). */
export interface LoadOptions {
  /** Input comes from these keyframes on the board clock; nothing is recorded or saved. */
  autopilot?: Keyframes;
  /** Draw one frame and do not start the loop. */
  still?: boolean;
  /** The menu demo: the plain cream look, whatever the level (Plan 8). */
  menu?: boolean;
  /** "Sonraki": ease in from the look on screen. */
  fade?: boolean;
  /** A race (Plan 7b): no recording; the referee holds the board still until "Başla". */
  race?: boolean;
}

/** The input a keyframe script holds at `ms`: each keyframe lasts until the next. */
export function inputAt(keys: Keyframes, ms: number): TiltInput {
  let cur: [number, number, number] = [0, 0, 0];
  for (const k of keys) if (k[0] <= ms) cur = k;
  return { x: cur[1], y: cur[2], engaged: cur[1] !== 0 || cur[2] !== 0 };
}
