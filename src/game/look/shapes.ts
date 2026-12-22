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

/**
 * Lathe profile of a pillar of radius r and height h: a low flared lip (≤ 1.12 r, under 0.1 high),
 * a straight side at exactly r, and a rounded top.
 */
export function pillarProfile(r: number, h: number): THREE.Vector2[] {
  const c = Math.min(0.14, r * 0.45, h * 0.3);
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r * 1.12, 0), new THREE.Vector2(r * 1.12, 0.04), new THREE.Vector2(r, 0.09), new THREE.Vector2(r, 0.1)];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r - c + c * Math.cos(a), h - c + c * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(0, h));
  return pts;
}
