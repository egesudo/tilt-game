import type { ObjectType } from '../level/schema';

/** What the palette can place: the pieces (ball, holes) and every object type. */
export type Tool = 'ball' | 'goal' | 'trap' | ObjectType;

export type PaletteGroup = 'pieces' | 'obstacles' | 'floors' | 'moving' | 'path';

/** Palette groups in order (spec §5.2); the path group shows only on a path floor. */
export const PALETTE: readonly { key: PaletteGroup; tools: readonly Tool[] }[] = [
  { key: 'pieces', tools: ['ball', 'goal', 'trap'] },
  { key: 'obstacles', tools: ['wall', 'block', 'pillar', 'bumper', 'ramp'] },
  { key: 'floors', tools: ['zone', 'booster', 'hill', 'checkpoint'] },
  { key: 'moving', tools: ['mover', 'spinner'] },
  { key: 'path', tools: ['path'] },
];

/** Editor limits (spec §5.3). */
export const EDITOR = {
  snap: 0.5,
  rotStep: 15,
  maxObjects: 120,
  width: [6, 14] as const,
  depth: [8, 20] as const,
  tilt: [15, 60] as const,
  gravity: [0.5, 1.5] as const,
  nameMax: 40,
} as const;

/** Types that turn (path pieces stay axis-aligned; round things have nothing to turn). */
export const ROTATES: readonly ObjectType[] = ['wall', 'block', 'ramp', 'mover', 'zone', 'booster'];

/** Default fields of a newly placed object, besides id, type and position (spec plan 9a, Task 1). */
export const DEFAULTS: { [K in ObjectType]: Record<string, unknown> } = {
  wall: { size: [3, 0.4], rotDeg: 0 },
  block: { size: [1.5, 1.5], rotDeg: 0, height: 0.8 },
  pillar: { radius: 0.4 },
  bumper: { radius: 0.4 },
  ramp: { size: [3, 3], rotDeg: 0, height: 0.45 },
  hill: { radius: 1.5, height: 0.5 },
  mover: { size: [1.2, 0.8], rotDeg: 0, periodSec: 4 },
  spinner: { length: 3.8, speedDeg: 60 },
  zone: { material: 'ice', size: [2, 2], rotDeg: 0 },
  booster: { size: [1.6, 1.4], rotDeg: 0 },
  checkpoint: { radius: 0.6 },
  path: { size: [2, 4] },
};

/** Half the distance between a new mover's two ends. */
export const MOVER_REACH = 1.5;
export const HOLE_RADIUS = 0.6;
