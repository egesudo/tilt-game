import * as THREE from 'three';
import { CONFIG } from '../config';
import type { PathObject } from '../level/schema';
import { roundedBox } from '../look/shapes';
import { grainUV } from '../look/wood';
import { pieceHolds } from '../level/path';
import { flatWithHoles, type HoleCut } from './board';
import type { Materials } from './materials';

/** Drops the beam's flat lid: the felt is the top, so a hole's cup shows through its opening. */
function withoutLid(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const src = geo.index ? geo.toNonIndexed() : geo;
  const n = src.attributes.normal!;
  const keep: number[] = [];
  for (let i = 0; i < n.count; i += 3) if (![0, 1, 2].every((k) => n.getY(i + k) > 0.99)) keep.push(i, i + 1, i + 2);
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(src.attributes)) {
    const a = src.attributes[name] as THREE.BufferAttribute;
    const arr = new Float32Array(keep.length * a.itemSize);
    keep.forEach((v, j) => {
      for (let c = 0; c < a.itemSize; c++) arr[j * a.itemSize + c] = a.array[v * a.itemSize + c]!;
    });
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  if (src !== geo) src.dispose();
  geo.dispose();
  return out;
}

/** One piece of Parkur's floating path: a wooden beam (top at y = 0) with a felt top cut for the holes on it. */
export function createPathView(piece: PathObject, holes: readonly HoleCut[], mats: Materials): THREE.Group {
  const [x, y] = piece.pos;
  const [w, d] = piece.size;
  const t = CONFIG.path.thickness;
  const g = new THREE.Group();
  g.name = 'path';
  const beamGeo = withoutLid(roundedBox(w, t, d));
  grainUV(beamGeo);
  const beam = new THREE.Mesh(beamGeo, mats.wood);
  beam.name = 'beam';
  beam.position.set(x, -t / 2, y === 0 ? 0 : -y);
  beam.castShadow = true;
  beam.receiveShadow = true;
  const own = holes.filter((h) => pieceHolds(piece, h.pos[0], h.pos[1], h.radius));
  const feltGeo = flatWithHoles(x - w / 2, x + w / 2, y - d / 2, y + d / 2, own);
  grainUV(feltGeo);
  const felt = new THREE.Mesh(feltGeo, mats.felt);
  felt.name = 'felt';
  felt.receiveShadow = true;
  g.add(beam, felt);
  return g;
}
