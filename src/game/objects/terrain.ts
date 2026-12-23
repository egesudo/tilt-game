import { CONFIG } from '../config';
import { PALETTE } from './materials';
import { worldUV } from '../look/shapes';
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

/**
 * Contour line shade at height h: 0 on a line (every multiple of `step` but 0), 1 between lines,
 * linear over `width` (height units) across a line. The terrain shader draws the same lines.
 */
export function contourShade(h: number, step: number, width: number): number {
  const k = Math.round(h / step);
  if (k === 0) return 1;
  return Math.min(1, Math.abs(h - k * step) / (width / 2));
}

/** GLSL twin of contourShade for the terrain material; lines keep a ~1 px minimum on screen. */
export function addContourLines(material: THREE.Material): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.contourStep = { value: CONFIG.look.contourStep };
    shader.uniforms.contourWidth = { value: CONFIG.look.contourWidth };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vTerrainH;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTerrainH = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTerrainH;\nuniform float contourStep;\nuniform float contourWidth;')
      .replace(
        '#include <color_fragment>',
        [
          '#include <color_fragment>',
          'float contourFw = fwidth(vTerrainH);',
          'float contourK = floor(vTerrainH / contourStep + 0.5);',
          'float contourW = max(contourWidth * 0.5, contourFw * 1.2);',
          'float contourS = contourK == 0.0 ? 1.0 : clamp(abs(vTerrainH - contourK * contourStep) / contourW, 0.0, 1.0);',
          'diffuseColor.rgb *= mix(0.74, 1.0, contourS);',
        ].join('\n'),
      );
  };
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

// Built on first use: materials.ts and this module import each other, so PALETTE may not exist yet at load.
let FLAT: THREE.Color | null = null;
const UP = new THREE.Color(0xf1f6f2);
const DOWN = new THREE.Color(0x8fb59c);

/** Felt colour at height h: lighter up a hill, deeper green down a pit, so they read from straight above. */
export function terrainColour(h: number, out: THREE.Color): THREE.Color {
  FLAT ??= new THREE.Color(PALETTE.board);
  return out.copy(FLAT).lerp(h >= 0 ? UP : DOWN, Math.min(1, Math.abs(h) / CONFIG.terrainShadeHeight));
}

/** Surface normal of the terrain at level point (x, y), in world axes (level y is world −z). */
export function terrainNormal(hills: readonly HillObject[], x: number, y: number, out: THREE.Vector3): THREE.Vector3 {
  const e = 1e-3;
  const dx = (terrainHeight(hills, x + e, y) - terrainHeight(hills, x - e, y)) / (2 * e);
  const dy = (terrainHeight(hills, x, y + e) - terrainHeight(hills, x, y - e)) / (2 * e);
  // World height Y(x, z) = H(x, −z): dY/dx = dx, dY/dz = −dy.
  return out.set(-dx, 1, dy).normalize();
}

/** Visible floor surface: a plane displaced by the same height function the physics uses. */
export function createTerrainMesh(width: number, depth: number, hills: readonly HillObject[], cellsPerUnit: number, material: THREE.Material): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth, Math.round(width * cellsPerUnit), Math.round(depth * cellsPerUnit));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const c = new THREE.Color();
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const h = terrainHeight(hills, pos.getX(i), -pos.getZ(i));
    pos.setY(i, h);
    terrainColour(h, c).toArray(colours, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  worldUV(geo, CONFIG.look.tileUnits);
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}
