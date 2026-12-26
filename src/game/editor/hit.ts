import { CONFIG } from '../config';
import type { LevelData } from '../level/schema';
import type { Vec2 } from '../types';
import { findRef, type Item, type Ref } from './model';

type Shape = { kind: 'rect'; c: Vec2; size: Vec2; rotDeg: number } | { kind: 'circle'; c: Vec2; r: number };
type Any = Item & Record<string, unknown>;

export type HandleKind = 'size' | 'radius' | 'from' | 'to' | 'length';
export interface Handle {
  kind: HandleKind;
  at: Vec2;
}

/** Radius and length ranges the validator accepts, per type (holes: ball radius … 3). */
const RADIUS: Record<string, [number, number]> = {
  hole: [CONFIG.ballRadius, 3],
  pillar: [0.2, 2],
  bumper: [0.3, 1.5],
  hill: [1, 4],
  checkpoint: [0.4, 1.5],
};
const LENGTH: [number, number] = [1, 8];
const MIN_SIDE = 0.4;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const fix = (v: number) => Math.round(v * 1000) / 1000;
const snapTo = (v: number, step: number, on: boolean) => (on ? Math.round(v / step) * step : v);
const mid = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const rot = (v: Vec2, deg: number): Vec2 => {
  const a = (deg * Math.PI) / 180;
  return [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
};

function kindOf(it: Any): string {
  return typeof it.type === 'string' ? it.type : 'kind' in it ? 'hole' : 'ball';
}

function shapeOf(it: Any): Shape {
  const t = kindOf(it);
  if (t === 'ball') return { kind: 'circle', c: it.pos as Vec2, r: CONFIG.ballRadius };
  if (t === 'mover') return { kind: 'rect', c: mid(it.from as Vec2, it.to as Vec2), size: it.size as Vec2, rotDeg: (it.rotDeg as number) ?? 0 };
  if (t === 'spinner') return { kind: 'rect', c: it.pos as Vec2, size: [it.length as number, (it.width as number) ?? CONFIG.spinnerWidth], rotDeg: 0 };
  if ('size' in it) return { kind: 'rect', c: it.pos as Vec2, size: it.size as Vec2, rotDeg: (it.rotDeg as number) ?? 0 };
  return { kind: 'circle', c: it.pos as Vec2, r: it.radius as number };
}

function inside(s: Shape, p: Vec2, slop: number): boolean {
  if (s.kind === 'circle') return Math.hypot(p[0] - s.c[0], p[1] - s.c[1]) <= s.r + slop;
  const l = rot([p[0] - s.c[0], p[1] - s.c[1]], -s.rotDeg);
  return Math.abs(l[0]) <= s.size[0] / 2 + slop && Math.abs(l[1]) <= s.size[1] / 2 + slop;
}

/** The topmost item under `p`: balls, then holes, then objects last to first. */
export function hitTest(l: LevelData, p: Vec2, slop: number): Ref | null {
  for (const b of [...l.balls].reverse()) if (inside(shapeOf(b as Any), p, slop)) return { kind: 'ball', id: b.id };
  for (const h of [...l.holes].reverse()) if (inside(shapeOf(h as Any), p, slop)) return { kind: 'hole', id: h.id };
  for (const o of [...l.objects].reverse()) if (inside(shapeOf(o as Any), p, slop)) return { kind: 'object', id: o.id };
  return null;
}

/** Board-space outline of an item (the overlay draws it). */
export function outlineOf(it: Item): Shape {
  return shapeOf(it as Any);
}

export function handlesOf(item: Item): Handle[] {
  const it = item as Any;
  const t = kindOf(it);
  if (t === 'ball') return [];
  const s = shapeOf(it);
  const out: Handle[] = [];
  if (t === 'mover') out.push({ kind: 'from', at: it.from as Vec2 }, { kind: 'to', at: it.to as Vec2 });
  if (t === 'spinner') return [{ kind: 'length', at: [s.c[0] + (it.length as number) / 2, s.c[1]] }];
  if (s.kind === 'rect') {
    const c = rot([s.size[0] / 2, s.size[1] / 2], s.rotDeg);
    out.push({ kind: 'size', at: [fix(s.c[0] + c[0]), fix(s.c[1] + c[1])] });
  } else out.push({ kind: 'radius', at: [s.c[0] + s.r, s.c[1]] });
  return out;
}

/** Applies a handle drag; the item keeps its opposite corner (a mover keeps its midpoint). */
export function dragHandle(l: LevelData, ref: Ref, kind: HandleKind, to: Vec2, snap: boolean): LevelData {
  const c = structuredClone(l);
  const it = findRef(c, ref) as Any | null;
  if (!it) return l;
  const t = kindOf(it);
  const pt: Vec2 = snap ? [snapTo(to[0], 0.5, true), snapTo(to[1], 0.5, true)] : to;
  if (kind === 'from' || kind === 'to') {
    it[kind] = [fix(pt[0]), fix(pt[1])];
    return c;
  }
  const s = shapeOf(it);
  if (kind === 'radius' && s.kind === 'circle') {
    const [lo, hi] = RADIUS[t] ?? [0.2, 3];
    it.radius = fix(clamp(snapTo(Math.hypot(to[0] - s.c[0], to[1] - s.c[1]), 0.1, snap), lo, hi));
    return c;
  }
  if (kind === 'length') {
    it.length = fix(clamp(snapTo(2 * Math.abs(to[0] - s.c[0]), 0.5, snap), LENGTH[0], LENGTH[1]));
    return c;
  }
  if (kind === 'size' && s.kind === 'rect') {
    const min = t === 'path' ? CONFIG.path.minWidth : MIN_SIDE;
    const side = (v: number) => fix(Math.max(min, snapTo(v, 0.5, snap)));
    if (t === 'mover') {
      const loc = rot([to[0] - s.c[0], to[1] - s.c[1]], -s.rotDeg);
      it.size = [side(2 * Math.abs(loc[0])), side(2 * Math.abs(loc[1]))];
      return c;
    }
    const opp = rot([-s.size[0] / 2, -s.size[1] / 2], s.rotDeg);
    const o: Vec2 = [s.c[0] + opp[0], s.c[1] + opp[1]];
    const loc = rot([to[0] - o[0], to[1] - o[1]], -s.rotDeg);
    const size: Vec2 = [side(loc[0]), side(loc[1])];
    const half = rot([size[0] / 2, size[1] / 2], s.rotDeg);
    it.size = size;
    it.pos = [fix(o[0] + half[0]), fix(o[1] + half[1])];
  }
  return c;
}
