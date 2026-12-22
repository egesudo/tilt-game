import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config';
import { worldUV } from '../look/shapes';
import type { Vec2 } from '../types';

export interface HoleCut {
  pos: Vec2;
  radius: number;
}

const SEGMENTS = 48;

function circlePath(x: number, y: number, r: number): THREE.Path {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  return p;
}

/** Flat, up-facing rectangle [x0,x1]×[y0,y1] (level coords, y up-screen) with circular openings, at y = 0. */
function flatWithHoles(x0: number, x1: number, y0: number, y1: number, holes: readonly HoleCut[]): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(x0, y0);
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0, y1);
  s.lineTo(x0, y0);
  for (const h of holes) s.holes.push(circlePath(h.pos[0], h.pos[1], h.radius));
  const geo = new THREE.ShapeGeometry(s, SEGMENTS / 4);
  geo.rotateX(-Math.PI / 2); // shape y (level y) → world −z, normal → +y
  worldUV(geo, CONFIG.look.tileUnits);
  return geo;
}

/** The felt top of a board without hills: w×d at y = 0 with a real opening for every hole. */
export function boardTopGeometry(w: number, d: number, holes: readonly HoleCut[]): THREE.BufferGeometry {
  return flatWithHoles(-w / 2, w / 2, -d / 2, d / 2, holes);
}

/**
 * Opens holes in a terrain mesh (holes always sit on flat floor; the validator keeps them off hills).
 * Grid cells around each hole are dropped and replaced by a flat collar with an exact round opening,
 * so the opening is as clean as on a flat board. Colours are carried over from the terrain.
 */
export function cutHoles(geo: THREE.BufferGeometry, holes: readonly HoleCut[], w: number, d: number, cellsPerUnit: number): THREE.BufferGeometry {
  const nx = Math.max(1, Math.round(w * cellsPerUnit));
  const nz = Math.max(1, Math.round(d * cellsPerUnit));
  const cw = w / nx;
  const cd = d / nz;
  // Cell-aligned rectangles (level coords) around each hole; overlapping ones are merged.
  let rects = holes.map((h) => ({
    x0: -w / 2 + Math.floor((h.pos[0] - h.radius + w / 2) / cw) * cw,
    x1: -w / 2 + Math.ceil((h.pos[0] + h.radius + w / 2) / cw) * cw,
    y0: -d / 2 + Math.floor((h.pos[1] - h.radius + d / 2) / cd) * cd,
    y1: -d / 2 + Math.ceil((h.pos[1] + h.radius + d / 2) / cd) * cd,
    holes: [h],
  }));
  for (let merged = true; merged; ) {
    merged = false;
    outer: for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) {
          rects[i] = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), holes: [...a.holes, ...b.holes] };
          rects = rects.filter((_, k) => k !== j);
          merged = true;
          break outer;
        }
      }
    }
  }

  const src = geo.index ? geo.toNonIndexed() : geo.clone();
  const pos = src.attributes.position;
  const col = src.attributes.color;
  const eps = 1e-6;
  const inRect = (x: number, ly: number) => rects.some((r) => x > r.x0 - eps && x < r.x1 + eps && ly > r.y0 - eps && ly < r.y1 + eps);
  const keep: number[] = [];
  let flatColour: number[] | null = null;
  for (let t = 0; t < pos.count; t += 3) {
    const cx = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3;
    const cy = -(pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3;
    if (inRect(cx, cy)) {
      flatColour ??= col ? [col.getX(t), col.getY(t), col.getZ(t)] : null;
      continue;
    }
    keep.push(t, t + 1, t + 2);
  }
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(src.attributes)) {
    const a = src.attributes[name];
    const arr = new Float32Array(keep.length * a.itemSize);
    keep.forEach((v, k) => {
      for (let c = 0; c < a.itemSize; c++) arr[k * a.itemSize + c] = a.array[v * a.itemSize + c];
    });
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  src.dispose();
  const parts = [out];
  for (const r of rects) {
    const collar = flatWithHoles(r.x0, r.x1, r.y0, r.y1, r.holes).toNonIndexed();
    if (out.attributes.color) {
      const c = flatColour ?? [1, 1, 1];
      collar.setAttribute('color', new THREE.BufferAttribute(new Float32Array(collar.attributes.position.count * 3).map((_, i) => c[i % 3]), 3));
    }
    for (const name of Object.keys(collar.attributes)) if (!out.attributes[name]) collar.deleteAttribute(name);
    parts.push(collar);
  }
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Fine flat grid w×d (local, centred, at y = 0) with every triangle that touches a hole removed.
 * Fallback for floor patches crossed by a hole's edge; the jagged cut stays under the hole's ring.
 */
export function gridWithoutHoles(w: number, d: number, holes: readonly HoleCut[], step = 0.06): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, d, Math.max(1, Math.ceil(w / step)), Math.max(1, Math.ceil(d / step)));
  g.rotateX(-Math.PI / 2);
  const flat = g.toNonIndexed();
  g.dispose();
  const pos = flat.attributes.position;
  const touches = (t: number) =>
    holes.some((h) => {
      // Distance from the hole centre to the triangle ≤ radius ⇔ the triangle reaches into the hole.
      const p = new THREE.Vector3(h.pos[0], 0, -h.pos[1]);
      const tri = new THREE.Triangle(
        new THREE.Vector3().fromBufferAttribute(pos, t),
        new THREE.Vector3().fromBufferAttribute(pos, t + 1),
        new THREE.Vector3().fromBufferAttribute(pos, t + 2),
      );
      return tri.closestPointToPoint(p, new THREE.Vector3()).distanceTo(p) < h.radius;
    });
  const keep: number[] = [];
  for (let t = 0; t < pos.count; t += 3) if (!touches(t)) keep.push(t, t + 1, t + 2);
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = flat.attributes[name];
    const arr = new Float32Array(keep.length * a.itemSize);
    keep.forEach((v, k) => {
      for (let c = 0; c < a.itemSize; c++) arr[k * a.itemSize + c] = a.array[v * a.itemSize + c];
    });
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  flat.dispose();
  worldUV(out, CONFIG.look.tileUnits);
  return out;
}
