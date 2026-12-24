import * as THREE from 'three';
import type { Materials } from '../objects/materials';
import type { Tier } from '../engine/quality';

/** World units one wood texture tile spans. */
export const WOOD_TILE = 2;

/** The scanned wood (Poly Haven `ash_veneer`, CC0): colour, OpenGL normal and roughness. */
export interface WoodTextures {
  map: THREE.Texture;
  normal: THREE.Texture;
  rough: THREE.Texture;
}

/**
 * World-scaled UVs with the grain (texture u) along a part's long side: tops of parts longer in z
 * take u from z, so a wall turned lengthways does not show its grain across. Sides keep u horizontal.
 */
export function grainUV(geo: THREE.BufferGeometry, tile: number = WOOD_TILE): void {
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  const zLong = b.max.z - b.min.z > b.max.x - b.min.x;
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
    if (ay >= ax && ay >= az) uv.setXY(i, zLong ? -z / tile : x / tile, zLong ? x / tile : -z / tile);
    else if (ax >= az) uv.setXY(i, z / tile, y / tile);
    else uv.setXY(i, x / tile, y / tile);
  }
  uv.needsUpdate = true;
}

/** File urls for a tier: the high tier takes the 2k set, the low tier the 1k set. */
export function woodUrls(tier: Tier, base: string): { map: string; normal: string; rough: string } {
  const res = tier === 'high' ? '2k' : '1k';
  const f = (kind: string) => `${base}assets/wood/ash_${kind}_${res}.webp`;
  return { map: f('diff'), normal: f('nor'), rough: f('rough') };
}

/** Loads the wood set for a tier; rejects if any file fails (the game then keeps its drawn surfaces). */
export async function loadWood(tier: Tier, load: (url: string) => Promise<THREE.Texture>, base: string): Promise<WoodTextures> {
  const u = woodUrls(tier, base);
  const [map, normal, rough] = await Promise.all([load(u.map), load(u.normal), load(u.rough)]);
  for (const t of [map, normal, rough]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normal, rough };
}

/** Tints over the natural ash: the floor stays pale, the rim and walls a shade deeper so they read. */
const TINT = { floor: 0xffffff, wall: 0xd9b48a, block: 0xf0dcc0 } as const;

/** Puts the scanned wood on every wooden surface, in place, so meshes already built pick it up. */
export function applyWood(mats: Materials, wood: WoodTextures): void {
  const parts: [THREE.Material, number][] = [
    [mats.board, TINT.floor],
    [mats.terrain, TINT.floor],
    [mats.wall, TINT.wall],
    [mats.frame, TINT.wall],
    [mats.block, TINT.block],
  ];
  for (const [m, tint] of parts) {
    const s = m as THREE.MeshStandardMaterial;
    s.map = wood.map;
    s.normalMap = wood.normal;
    s.normalScale.set(1, 1);
    s.roughnessMap = wood.rough;
    s.roughness = 1;
    s.color.setHex(tint);
    // Wood carries its own colour; the terrain's green vertex shading would stain it.
    s.vertexColors = false;
    if (s instanceof THREE.MeshPhysicalMaterial) {
      s.clearcoat = 0.3;
      s.clearcoatRoughness = 0.35;
    }
    s.needsUpdate = true;
  }
}
