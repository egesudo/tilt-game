import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config';
import { worldUV } from '../look/shapes';
import type { Vec2 } from '../types';
import type { HillObject } from '../level/schema';
import { terrainColour, terrainHeight, terrainNormal } from './terrain';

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
export function flatWithHoles(x0: number, x1: number, y0: number, y1: number, holes: readonly HoleCut[]): THREE.BufferGeometry {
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
 * Opens holes in a terrain mesh. Grid cells around each hole are dropped and replaced by a collar with
 * an exact round opening. The collar's outline runs through every grid vertex on its edge and every
 * collar vertex takes the terrain's own height, colour and normal, so it joins the surrounding
 * triangles without a step even where a hill or pit touches the hole (the validator allows that).
 */
export function cutHoles(
  geo: THREE.BufferGeometry,
  holes: readonly HoleCut[],
  w: number,
  d: number,
  cellsPerUnit: number,
  hills: readonly HillObject[] = [],
): THREE.BufferGeometry {
  const nx = Math.max(1, Math.round(w * cellsPerUnit));
  const nz = Math.max(1, Math.round(d * cellsPerUnit));
  const cw = w / nx;
  const cd = d / nz;
  // Cell-aligned rectangles (grid indices, level coords) around each hole; overlapping ones are merged.
  let rects = holes.map((h) => ({
    i0: Math.max(0, Math.floor((h.pos[0] - h.radius + w / 2) / cw)),
    i1: Math.min(nx, Math.ceil((h.pos[0] + h.radius + w / 2) / cw)),
    j0: Math.max(0, Math.floor((h.pos[1] - h.radius + d / 2) / cd)),
    j1: Math.min(nz, Math.ceil((h.pos[1] + h.radius + d / 2) / cd)),
    holes: [h],
  }));
  for (let merged = true; merged; ) {
    merged = false;
    outer: for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        if (a.i0 < b.i1 && b.i0 < a.i1 && a.j0 < b.j1 && b.j0 < a.j1) {
          rects[i] = { i0: Math.min(a.i0, b.i0), i1: Math.max(a.i1, b.i1), j0: Math.min(a.j0, b.j0), j1: Math.max(a.j1, b.j1), holes: [...a.holes, ...b.holes] };
          rects = rects.filter((_, k) => k !== j);
          merged = true;
          break outer;
        }
      }
    }
  }
  const gx = (i: number) => -w / 2 + i * cw;
  const gy = (j: number) => -d / 2 + j * cd;

  const src = geo.index ? geo.toNonIndexed() : geo.clone();
  const pos = src.attributes.position;
  const inRect = (x: number, ly: number) => rects.some((r) => x > gx(r.i0) && x < gx(r.i1) && ly > gy(r.j0) && ly < gy(r.j1));
  const keep: number[] = [];
  for (let t = 0; t < pos.count; t += 3) {
    const cx = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3;
    const cy = -(pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3;
    if (!inRect(cx, cy)) keep.push(t, t + 1, t + 2);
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
  const colour = new THREE.Color();
  const normal = new THREE.Vector3();
  for (const r of rects) {
    // Outline through every grid vertex on the rectangle's edge (counter-clockwise in level coords).
    const s = new THREE.Shape();
    const pts: [number, number][] = [];
    for (let i = r.i0; i < r.i1; i++) pts.push([gx(i), gy(r.j0)]);
    for (let j = r.j0; j < r.j1; j++) pts.push([gx(r.i1), gy(j)]);
    for (let i = r.i1; i > r.i0; i--) pts.push([gx(i), gy(r.j1)]);
    for (let j = r.j1; j > r.j0; j--) pts.push([gx(r.i0), gy(j)]);
    s.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) s.lineTo(x, y);
    for (const h of r.holes) {
      const p = new THREE.Path();
      p.absarc(h.pos[0], h.pos[1], h.radius, 0, Math.PI * 2, true);
      s.holes.push(p);
    }
    const shape = new THREE.ShapeGeometry(s, SEGMENTS / 4);
    shape.rotateX(-Math.PI / 2);
    const collar = shape.toNonIndexed();
    shape.dispose();
    const cp = collar.attributes.position;
    const cn = collar.attributes.normal;
    const colours = new Float32Array(cp.count * 3);
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i);
      const y = -cp.getZ(i);
      const h = terrainHeight(hills, x, y);
      cp.setY(i, h);
      terrainNormal(hills, x, y, normal);
      cn.setXYZ(i, normal.x, normal.y, normal.z);
      terrainColour(h, colour).toArray(colours, i * 3);
    }
    worldUV(collar, CONFIG.look.tileUnits);
    if (out.attributes.color) collar.setAttribute('color', new THREE.BufferAttribute(colours, 3));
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
