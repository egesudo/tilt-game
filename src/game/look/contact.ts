import * as THREE from 'three';
import type { Materials } from '../objects/materials';

/** Height of contact decals above the felt: above z-fighting, below anything a ball touches. */
export const CONTACT_Y = 0.008;

/** Alpha at fractions of the spread outside the footprint: a soft, roughly quadratic falloff. */
const FALLOFF: [number, number][] = [
  [0, 1],
  [0.4, 0.32],
  [1, 0],
];
const ARC = 6;

/**
 * Soft dark patch under an object (spec §2.2): fully dark on its w×d footprint (or a circle of
 * diameter w when `round`), fading to nothing `spread` beyond it. Vertex alpha, so the falloff has the
 * same width for every size. Local to the object's group: centred, flat on the floor.
 */
export function contactShadow(w: number, d: number, spread: number, mats: Materials, round = false, hollow = false): THREE.Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const add = (x: number, z: number, a: number) => {
    pos.push(x, 0, z);
    col.push(1, 1, 1, a);
    return pos.length / 3 - 1;
  };
  // One outline per falloff step; each outline has the same number of points.
  const outline = (grow: number): [number, number][] => {
    if (round) {
      const n = 40;
      return Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return [Math.cos(a) * (w / 2 + grow), Math.sin(a) * (w / 2 + grow)];
      });
    }
    const pts: [number, number][] = [];
    const corners: [number, number, number][] = [
      [w / 2, d / 2, 0],
      [-w / 2, d / 2, Math.PI / 2],
      [-w / 2, -d / 2, Math.PI],
      [w / 2, -d / 2, (3 * Math.PI) / 2],
    ];
    for (const [cx, cz, a0] of corners) {
      for (let k = 0; k <= ARC; k++) {
        const a = a0 + (k / ARC) * (Math.PI / 2);
        pts.push([cx + Math.cos(a) * grow, cz + Math.sin(a) * grow]);
      }
    }
    return pts;
  };
  const rings = FALLOFF.map(([f, a]) => outline(f * spread).map(([x, z]) => add(x, z, a)));
  const centre = add(0, 0, 1);
  const n = rings[0].length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // `hollow`: only the falloff outside the footprint (something opaque covers the footprint itself).
    if (!hollow) idx.push(centre, rings[0][j], rings[0][i]);
    for (let r = 0; r < rings.length - 1; r++) {
      const [a, b] = [rings[r], rings[r + 1]];
      idx.push(a[i], a[j], b[j], a[i], b[j], b[i]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, mats.contact);
  m.position.y = CONTACT_Y;
  m.renderOrder = 1;
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}
