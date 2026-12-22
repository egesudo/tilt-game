import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CONFIG } from '../config';

/** Box of exactly w×h×d with corners rounded by up to CONFIG.look.bevel. */
export function roundedBox(w: number, h: number, d: number, r: number = CONFIG.look.bevel): THREE.BufferGeometry {
  const radius = Math.min(r, Math.min(w, h, d) / 2.05);
  return new RoundedBoxGeometry(w, h, d, 3, radius);
}

/**
 * Rewrites UVs in world units (one tile per `tileUnits`), picking the projection by face direction:
 * top/bottom → (x, −z), x-facing → (z, y), z-facing → (x, y). Keeps texture detail one size everywhere.
 */
export function worldUV(geo: THREE.BufferGeometry, tileUnits: number): void {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, x / tileUnits, -z / tileUnits);
    else if (ax >= az) uv.setXY(i, z / tileUnits, y / tileUnits);
    else uv.setXY(i, x / tileUnits, y / tileUnits);
  }
  uv.needsUpdate = true;
}
