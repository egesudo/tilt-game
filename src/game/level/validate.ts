import { CONFIG } from '../config';
import { BALL_COLORS, OBJECT_TYPES, type LevelData } from './schema';

export interface ValidationError {
  path: string;
  message: string;
}

export type ValidationResult = { ok: true; level: LevelData } | { ok: false; errors: ValidationError[] };

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isVec2 = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]);

/** Validates untrusted level data and returns readable errors (never throws). */
export function validateLevel(data: unknown): ValidationResult {
  const errors: ValidationError[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });

  if (!isObj(data)) return { ok: false, errors: [{ path: '', message: 'Level must be an object' }] };
  if (data.schemaVersion !== 1) err('schemaVersion', 'Unsupported schema version');
  if (!isStr(data.id)) err('id', 'Missing id');
  if (!isObj(data.name) || typeof data.name.tr !== 'string' || typeof data.name.en !== 'string') {
    err('name', 'Name needs tr and en');
  }

  const board = data.board;
  let halfW = 0;
  let halfD = 0;
  if (!isObj(board)) {
    err('board', 'Missing board');
  } else {
    if (!isNum(board.width) || board.width < 2 || board.width > 40) err('board.width', 'Width must be 2–40');
    if (!isNum(board.depth) || board.depth < 2 || board.depth > 40) err('board.depth', 'Depth must be 2–40');
    if (!isNum(board.wallHeight) || board.wallHeight <= 0) err('board.wallHeight', 'Wall height must be > 0');
    if (!isNum(board.maxTiltDeg) || board.maxTiltDeg <= 0 || board.maxTiltDeg > CONFIG.hardMaxTiltDeg) {
      err('board.maxTiltDeg', `Max tilt must be 1–${CONFIG.hardMaxTiltDeg}`);
    }
    if (board.gravityScale !== undefined && (!isNum(board.gravityScale) || board.gravityScale <= 0)) {
      err('board.gravityScale', 'Gravity scale must be > 0');
    }
    halfW = isNum(board.width) ? board.width / 2 : 0;
    halfD = isNum(board.depth) ? board.depth / 2 : 0;
  }

  const inside = (p: [number, number], margin = 0) => Math.abs(p[0]) <= halfW - margin && Math.abs(p[1]) <= halfD - margin;
  const ids = new Set<string>();
  const checkId = (v: unknown, path: string) => {
    if (!isStr(v)) err(path, 'Missing id');
    else if (ids.has(v)) err(path, `Duplicate id "${v}"`);
    else ids.add(v);
  };

  if (!Array.isArray(data.balls) || data.balls.length === 0) {
    err('balls', 'Level needs at least one ball');
  } else {
    data.balls.forEach((b: unknown, i: number) => {
      const p = `balls[${i}]`;
      if (!isObj(b)) return err(p, 'Ball must be an object');
      checkId(b.id, `${p}.id`);
      if (!isVec2(b.pos)) err(`${p}.pos`, 'Position must be [x, y]');
      else if (!inside(b.pos, CONFIG.ballRadius)) err(`${p}.pos`, 'Ball is outside the board');
      if (b.color !== undefined && !BALL_COLORS.includes(b.color as never)) err(`${p}.color`, 'Unknown colour');
    });
  }

  if (!Array.isArray(data.holes) || !data.holes.some((h: unknown) => isObj(h) && h.kind === 'goal')) {
    err('holes', 'Level needs at least one goal hole');
  }
  if (Array.isArray(data.holes)) {
    const placed: { pos: [number, number]; r: number }[] = [];
    data.holes.forEach((h: unknown, i: number) => {
      const p = `holes[${i}]`;
      if (!isObj(h)) return err(p, 'Hole must be an object');
      checkId(h.id, `${p}.id`);
      if (h.kind !== 'goal' && h.kind !== 'trap') err(`${p}.kind`, 'Kind must be goal or trap');
      if (!isNum(h.radius) || h.radius < CONFIG.ballRadius || h.radius > 3) err(`${p}.radius`, 'Radius out of range');
      if (h.color !== undefined && !BALL_COLORS.includes(h.color as never)) err(`${p}.color`, 'Unknown colour');
      if (!isVec2(h.pos)) return err(`${p}.pos`, 'Position must be [x, y]');
      const r = isNum(h.radius) ? h.radius : 0;
      if (!inside(h.pos, r)) return err(`${p}.pos`, 'Hole is outside the board');
      const pos = h.pos;
      if (placed.some((o) => Math.hypot(o.pos[0] - pos[0], o.pos[1] - pos[1]) < o.r + r)) {
        err(`${p}.pos`, 'Hole overlaps another hole');
      }
      placed.push({ pos, r });
    });
  }

  if (!Array.isArray(data.objects)) {
    err('objects', 'Objects must be a list');
  } else {
    data.objects.forEach((o: unknown, i: number) => {
      const p = `objects[${i}]`;
      if (!isObj(o)) return err(p, 'Object must be an object');
      checkId(o.id, `${p}.id`);
      if (!OBJECT_TYPES.includes(o.type as never)) return err(`${p}.type`, `Unknown object type "${String(o.type)}"`);
      if (!isVec2(o.pos)) err(`${p}.pos`, 'Position must be [x, y]');
      else if (!inside(o.pos)) err(`${p}.pos`, 'Object is outside the board');
      if (!isVec2(o.size) || o.size[0] <= 0 || o.size[1] <= 0) err(`${p}.size`, 'Size must be positive [w, d]');
      if (!isNum(o.rotDeg)) err(`${p}.rotDeg`, 'Rotation must be a number');
      if (o.type === 'block' && (!isNum(o.height) || o.height <= 0)) err(`${p}.height`, 'Block needs a height');
      if (o.type === 'wall' && o.height !== undefined && (!isNum(o.height) || o.height <= 0)) err(`${p}.height`, 'Bad height');
    });
  }

  if (!isObj(data.goal) || data.goal.type !== 'allBallsInGoals') err('goal', 'Unknown goal type');

  return errors.length ? { ok: false, errors } : { ok: true, level: data as unknown as LevelData };
}
