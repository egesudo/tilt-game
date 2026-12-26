import { CONFIG } from '../config';
import type { BallSpec, HoleSpec, LevelData, LevelObject } from '../level/schema';
import { LIMITS } from '../level/validate';
import type { Vec2 } from '../types';
import { DEFAULTS, EDITOR, HOLE_RADIUS, MOVER_REACH, ROTATES, type Tool } from './catalog';

/** One thing on the board: a ball, a hole or an object, by id. */
export type Ref = { kind: 'ball' | 'hole' | 'object'; id: string };
export type Item = BallSpec | HoleSpec | LevelObject;

export interface LevelSettings {
  name: string;
  width: number;
  depth: number;
  maxTiltDeg: number;
  gravityScale: number;
  floor: 'board' | 'path';
  minBalls: number;
}

const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number, step: number) => Math.round(v / step) * step;
const fix = (v: number) => Math.round(v * 1000) / 1000;

function randomId(): string {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  return 'u-' + [...a].map((b) => ID_CHARS[b % ID_CHARS.length]).join('');
}

/** Balls, holes and objects together (the editor's cap counts all three). */
export function count(l: LevelData): number {
  return l.balls.length + l.holes.length + l.objects.length;
}

export function snapV(p: Vec2, on: boolean): Vec2 {
  return on ? [fix(round(p[0], EDITOR.snap)), fix(round(p[1], EDITOR.snap))] : [p[0], p[1]];
}

/** A path piece that covers every ball and hole, axis-aligned, on half units, inside the board. */
function starterPath(l: LevelData, id: string): LevelObject {
  const pts = [...l.balls.map((b) => ({ p: b.pos, r: CONFIG.ballRadius + 0.5 })), ...l.holes.map((h) => ({ p: h.pos, r: h.radius + 0.4 }))];
  const hw = l.board.width / 2;
  const hd = l.board.depth / 2;
  let x0 = Math.min(...pts.map((q) => q.p[0] - q.r));
  let x1 = Math.max(...pts.map((q) => q.p[0] + q.r));
  let y0 = Math.min(...pts.map((q) => q.p[1] - q.r));
  let y1 = Math.max(...pts.map((q) => q.p[1] + q.r));
  const widen = (a: number, b: number) => (b - a < 2 ? [(a + b) / 2 - 1, (a + b) / 2 + 1] : [a, b]);
  [x0, x1] = widen(x0, x1) as [number, number];
  [y0, y1] = widen(y0, y1) as [number, number];
  x0 = clamp(Math.floor(x0 * 2) / 2, -hw, hw);
  x1 = clamp(Math.ceil(x1 * 2) / 2, -hw, hw);
  y0 = clamp(Math.floor(y0 * 2) / 2, -hd, hd);
  y1 = clamp(Math.ceil(y1 * 2) / 2, -hd, hd);
  return { id, type: 'path', pos: [fix((x0 + x1) / 2), fix((y0 + y1) / 2)], size: [fix(x1 - x0), fix(y1 - y0)] };
}

/** Keeps the goal's derived fields true: every checkpoint counts, minBalls only with 2+ balls. */
function normalize(l: LevelData): LevelData {
  const cps = l.objects.filter((o) => o.type === 'checkpoint').map((o) => o.id);
  const goal = { ...l.goal };
  if (cps.length) goal.checkpoints = cps;
  else delete goal.checkpoints;
  if (goal.minBalls !== undefined && (l.balls.length < 2 || goal.minBalls > l.balls.length || goal.minBalls < 1)) delete goal.minBalls;
  l.goal = goal;
  return l;
}

/** A new level: 10×16, one ball, one goal; on a path floor a piece under both (spec §5.2). */
export function newDraft(floor: 'board' | 'path', id: string = randomId()): LevelData {
  const l: LevelData = {
    schemaVersion: 1,
    id,
    name: { tr: 'Bölümüm', en: 'My level' },
    board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: floor === 'path' ? 30 : 45, ...(floor === 'path' ? { floor } : {}) },
    balls: [{ id: 'b1', pos: [0, -5] }],
    holes: [{ id: 'g1', pos: [0, 5], radius: HOLE_RADIUS, kind: 'goal' }],
    objects: [],
    goal: { type: 'allBallsInGoals' },
  };
  if (floor === 'path') l.objects.push(starterPath(l, 'path-1'));
  return l;
}

function freeId(l: LevelData, prefix: string, sep = '-'): string {
  const used = new Set<string>([...l.balls, ...l.holes, ...l.objects].map((o) => o.id));
  for (let n = 1; ; n++) if (!used.has(`${prefix}${sep}${n}`)) return `${prefix}${sep}${n}`;
}

export function findRef(l: LevelData, ref: Ref): Item | null {
  const list: Item[] = ref.kind === 'ball' ? l.balls : ref.kind === 'hole' ? l.holes : l.objects;
  return list.find((o) => o.id === ref.id) ?? null;
}

/** Copies the level and returns the copy's item for `ref` (null if it is gone). */
function edit(l: LevelData, ref: Ref): [LevelData, (Item & Record<string, unknown>) | null] {
  const c = structuredClone(l);
  return [c, findRef(c, ref) as (Item & Record<string, unknown>) | null];
}

/** Places a tool's default item centred on `at`; null at the cap or where the floor forbids it. */
export function place(l: LevelData, tool: Tool, at: Vec2): { level: LevelData; ref: Ref } | null {
  if (count(l) >= EDITOR.maxObjects) return null;
  const path = l.board.floor === 'path';
  const c = structuredClone(l);
  const pos: Vec2 = [at[0], at[1]];
  if (tool === 'ball') {
    if (c.balls.length >= LIMITS.maxBalls) return null;
    const id = freeId(c, 'b', '');
    c.balls.push({ id, pos });
    return { level: normalize(c), ref: { kind: 'ball', id } };
  }
  if (tool === 'goal' || tool === 'trap') {
    if (c.holes.length >= LIMITS.maxHoles) return null;
    const id = freeId(c, tool === 'goal' ? 'g' : 't', '');
    c.holes.push({ id, pos, radius: HOLE_RADIUS, kind: tool });
    return { level: normalize(c), ref: { kind: 'hole', id } };
  }
  if ((tool === 'path') !== path && (tool === 'path' || tool === 'hill')) return null;
  const id = freeId(c, tool);
  const base = structuredClone(DEFAULTS[tool]);
  const o = (
    tool === 'mover'
      ? { id, type: tool, from: [fix(at[0] - MOVER_REACH), at[1]], to: [fix(at[0] + MOVER_REACH), at[1]], ...base }
      : { id, type: tool, pos, ...base }
  ) as LevelObject;
  c.objects.push(o);
  return { level: normalize(c), ref: { kind: 'object', id } };
}

/** Moves an item so its centre is `at` (a mover's two ends move together). */
export function moveTo(l: LevelData, ref: Ref, at: Vec2): LevelData {
  const [c, it] = edit(l, ref);
  if (!it) return l;
  if ('from' in it && 'to' in it) {
    const f = it.from as Vec2;
    const t = it.to as Vec2;
    const dx = at[0] - (f[0] + t[0]) / 2;
    const dy = at[1] - (f[1] + t[1]) / 2;
    it.from = [fix(f[0] + dx), fix(f[1] + dy)];
    it.to = [fix(t[0] + dx), fix(t[1] + dy)];
  } else it.pos = [at[0], at[1]];
  return c;
}

/** Turns an item by one step; things that do not turn come back unchanged (same object). */
export function rotate(l: LevelData, ref: Ref, stepDeg: 15 | -15): LevelData {
  const it = findRef(l, ref) as (Item & { type?: string }) | null;
  if (!it || ref.kind !== 'object' || !ROTATES.includes(it.type as never)) return l;
  const [c, o] = edit(l, ref);
  o!.rotDeg = (((((o!.rotDeg as number) ?? 0) + stepDeg) % 360) + 360) % 360;
  return c;
}

export function remove(l: LevelData, ref: Ref): LevelData {
  const c = structuredClone(l);
  if (ref.kind === 'ball') c.balls = c.balls.filter((o) => o.id !== ref.id);
  else if (ref.kind === 'hole') c.holes = c.holes.filter((o) => o.id !== ref.id);
  else c.objects = c.objects.filter((o) => o.id !== ref.id);
  return normalize(c);
}

/** Sets an item's own fields (the properties panel); `undefined` removes a field. */
export function setFields(l: LevelData, ref: Ref, patch: Record<string, unknown>): LevelData {
  const [c, it] = edit(l, ref);
  if (!it) return l;
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'id' || k === 'type') continue;
    if (v === undefined) delete it[k];
    else it[k] = v;
  }
  return normalize(c);
}

/** Level settings, clamped to the editor's ranges; a floor switch adds or drops what the floor needs. */
export function setSettings(l: LevelData, s: Partial<LevelSettings>): LevelData {
  const c = structuredClone(l);
  if (s.name !== undefined) {
    const n = s.name.slice(0, EDITOR.nameMax);
    c.name = { tr: n, en: n };
  }
  if (s.width !== undefined) c.board.width = clamp(Math.round(s.width), EDITOR.width[0], EDITOR.width[1]);
  if (s.depth !== undefined) c.board.depth = clamp(Math.round(s.depth), EDITOR.depth[0], EDITOR.depth[1]);
  if (s.maxTiltDeg !== undefined) c.board.maxTiltDeg = clamp(round(s.maxTiltDeg, 5), EDITOR.tilt[0], EDITOR.tilt[1]);
  if (s.gravityScale !== undefined) c.board.gravityScale = fix(clamp(round(s.gravityScale, 0.1), EDITOR.gravity[0], EDITOR.gravity[1]));
  if (s.minBalls !== undefined) c.goal = { ...c.goal, minBalls: Math.round(s.minBalls) };
  if (s.floor !== undefined && s.floor !== (c.board.floor ?? 'board')) {
    if (s.floor === 'board') {
      delete c.board.floor;
      c.objects = c.objects.filter((o) => o.type !== 'path');
    } else {
      c.board.floor = 'path';
      c.objects = c.objects.filter((o) => o.type !== 'hill');
      c.objects.unshift(starterPath(c, freeId(c, 'path')));
    }
  }
  return normalize(c);
}
