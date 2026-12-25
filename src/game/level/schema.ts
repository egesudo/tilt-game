import type { Vec2 } from '../types';

export type BallColor = 'silver' | 'coral' | 'blue' | 'green' | 'yellow';
export const BALL_COLORS: readonly BallColor[] = ['silver', 'coral', 'blue', 'green', 'yellow'];

export interface LocalizedText {
  tr: string;
  en: string;
}

export interface BoardSpec {
  width: number;
  depth: number;
  wallHeight: number;
  maxTiltDeg: number;
  gravityScale?: number;
  /** 'path': no tray, no walls; the only floor is the level's path pieces (Parkur). Default 'board'. */
  floor?: 'board' | 'path';
}

export interface BallSpec {
  id: string;
  pos: Vec2;
  color?: BallColor;
}

export interface HoleSpec {
  id: string;
  pos: Vec2;
  radius: number;
  kind: 'goal' | 'trap';
  color?: BallColor;
}

export type SurfaceMaterial = 'default' | 'rubber' | 'metal';
export const SURFACE_MATERIALS: readonly SurfaceMaterial[] = ['default', 'rubber', 'metal'];
export type ZoneMaterial = 'ice' | 'sand' | 'rubber';
export const ZONE_MATERIALS: readonly ZoneMaterial[] = ['ice', 'sand', 'rubber'];

export interface WallObject {
  id: string;
  type: 'wall';
  pos: Vec2;
  size: Vec2;
  rotDeg: number;
  height?: number;
  material?: SurfaceMaterial;
}

export interface BlockObject {
  id: string;
  type: 'block';
  pos: Vec2;
  size: Vec2;
  rotDeg: number;
  height: number;
  material?: SurfaceMaterial;
}

export interface PillarObject {
  id: string;
  type: 'pillar';
  pos: Vec2;
  radius: number;
  height?: number;
  material?: SurfaceMaterial;
}

export interface BumperObject {
  id: string;
  type: 'bumper';
  pos: Vec2;
  radius: number;
}

/** Wedge: height 0 on its local −y edge, `height` on its local +y edge. */
export interface RampObject {
  id: string;
  type: 'ramp';
  pos: Vec2;
  size: Vec2;
  rotDeg: number;
  height: number;
}

/** Smooth bump in the floor; a negative height makes a pit. */
export interface HillObject {
  id: string;
  type: 'hill';
  pos: Vec2;
  radius: number;
  height: number;
}

/** Box that eases back and forth between `from` and `to`. */
export interface MoverObject {
  id: string;
  type: 'mover';
  from: Vec2;
  to: Vec2;
  size: Vec2;
  rotDeg: number;
  periodSec: number;
  phase?: number;
  height?: number;
  material?: SurfaceMaterial;
}

/** Bar rotating about its centre. */
export interface SpinnerObject {
  id: string;
  type: 'spinner';
  pos: Vec2;
  length: number;
  width?: number;
  speedDeg: number;
  height?: number;
}

export interface ZoneObject {
  id: string;
  type: 'zone';
  material: ZoneMaterial;
  pos: Vec2;
  size: Vec2;
  rotDeg: number;
}

/** Pad that pushes balls toward its local +y. */
export interface BoosterObject {
  id: string;
  type: 'booster';
  pos: Vec2;
  size: Vec2;
  rotDeg: number;
}

/** A piece of floating path (axis-aligned, top at y = 0); pieces touch but never overlap. */
export interface PathObject {
  id: string;
  type: 'path';
  pos: Vec2;
  size: Vec2;
}

export interface CheckpointObject {
  id: string;
  type: 'checkpoint';
  pos: Vec2;
  radius: number;
}

export type LevelObject =
  | WallObject
  | BlockObject
  | PillarObject
  | BumperObject
  | RampObject
  | HillObject
  | MoverObject
  | SpinnerObject
  | ZoneObject
  | BoosterObject
  | CheckpointObject
  | PathObject;
export type ObjectType = LevelObject['type'];
export const OBJECT_TYPES: readonly ObjectType[] = [
  'wall', 'block', 'pillar', 'bumper', 'ramp', 'hill', 'mover', 'spinner', 'zone', 'booster', 'checkpoint', 'path',
];

/** Forgiving by design (spec 2): no time or move limits, no order or colour losses. */
export interface GoalSpec {
  type: 'allBallsInGoals';
  /** How many balls must reach a goal; defaults to all of them. Extra balls may be lost. */
  minBalls?: number;
  /** Checkpoint ids to collect, in any order, before the goal holes open. */
  checkpoints?: string[];
}

export interface LevelData {
  schemaVersion: 1;
  id: string;
  name: LocalizedText;
  author?: string;
  board: BoardSpec;
  balls: BallSpec[];
  holes: HoleSpec[];
  objects: LevelObject[];
  goal: GoalSpec;
  par?: { moves?: number; timeSec?: number };
  hint?: LocalizedText;
}
