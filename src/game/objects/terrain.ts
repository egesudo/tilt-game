import { CONFIG } from '../config';
import { PALETTE } from './materials';
import * as THREE from 'three';
import type { HillObject, LevelObject } from '../level/schema';

/** Floor height at level point (x, y): every hill adds a smooth cosine bump (negative = pit). */
export function terrainHeight(hills: readonly HillObject[], x: number, y: number): number {
  let h = 0;
  for (const k of hills) {
    const d = Math.hypot(x - k.pos[0], y - k.pos[1]);
    if (d < k.radius) h += k.height * 0.5 * (1 + Math.cos((Math.PI * d) / k.radius));
  }
  return h;
}

export const hillsOf = (objects: readonly LevelObject[]): HillObject[] =>
  objects.filter((o): o is HillObject => o.type === 'hill');

export interface FloorField {
  /** Cells along x (columns) and along level y / world z (rows). */
  nx: number;
  nz: number;
  /** (nz + 1) × (nx + 1) heights, column-major as Rapier expects. */
  heights: Float32Array;
  min: number;
}

/**
 * Samples the terrain over the whole board. Row i runs along world z (from −depth/2 to +depth/2),
 * column j along world x (from −width/2 to +width/2).
 */
export function buildFloorField(width: number, depth: number, hills: readonly HillObject[], cellsPerUnit: number): FloorField {
  const nx = Math.max(1, Math.round(width * cellsPerUnit));
  const nz = Math.max(1, Math.round(depth * cellsPerUnit));
  const heights = new Float32Array((nx + 1) * (nz + 1));
  let min = 0;
  for (let j = 0; j <= nx; j++) {
    const x = -width / 2 + (width * j) / nx;
    for (let i = 0; i <= nz; i++) {
      const z = -depth / 2 + (depth * i) / nz;
      const h = terrainHeight(hills, x, -z);
      heights[j * (nz + 1) + i] = h;
      min = Math.min(min, h);
    }
  }
  return { nx, nz, heights, min };
}

/** Visible floor surface: a plane displaced by the same height function the physics uses. */
export function createTerrainMesh(width: number, depth: number, hills: readonly HillObject[], cellsPerUnit: number, material: THREE.Material): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth, Math.round(width * cellsPerUnit), Math.round(depth * cellsPerUnit));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  // Colour follows height so hills and pits read from straight above: lighter up, deeper green down.
  const flat = new THREE.Color(PALETTE.board);
  const up = new THREE.Color(0xf1f6f2);
  const down = new THREE.Color(0x8fb59c);
  const c = new THREE.Color();
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const h = terrainHeight(hills, pos.getX(i), -pos.getZ(i));
    pos.setY(i, h);
    c.copy(flat).lerp(h >= 0 ? up : down, Math.min(1, Math.abs(h) / CONFIG.terrainShadeHeight));
    c.toArray(colours, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}
