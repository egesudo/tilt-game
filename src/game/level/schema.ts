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

export interface WallObject {
  id: string;
  type: 'wall';
  pos: Vec2;
  size: Vec2;
  rotDeg: number;
  height?: number;
}

export interface BlockObject {
  id: string;
  type: 'block';
  pos: Vec2;
  size: Vec2;
  rotDeg: number;
  height: number;
}

/** Discriminated union — new object types are added as new members (Plan 2). */
export type LevelObject = WallObject | BlockObject;
export type ObjectType = LevelObject['type'];
export const OBJECT_TYPES: readonly ObjectType[] = ['wall', 'block'];

export interface LevelData {
  schemaVersion: 1;
  id: string;
  name: LocalizedText;
  author?: string;
  board: BoardSpec;
  balls: BallSpec[];
  holes: HoleSpec[];
  objects: LevelObject[];
  goal: { type: 'allBallsInGoals' };
  par?: { moves?: number; timeSec?: number };
  hint?: LocalizedText;
}
