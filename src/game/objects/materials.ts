import * as THREE from 'three';
import { addContourLines } from './terrain';
import type { Tier } from '../engine/quality';
import { BALL_SYMBOL } from '../level/colors';
import type { BallColor, SurfaceMaterial, ZoneMaterial } from '../level/schema';
import { TextureLibrary } from '../look/library';
import { ballSymbolTexture } from './textures';

/** Palette from spec 6.1, mirrored from tokens.css for WebGL materials. */
export const PALETTE = {
  bg: 0xf4f1ea,
  board: 0xcfe0d3,
  boardEdge: 0xb4cbbb,
  wall: 0xfbfaf7,
  accent: 0xff6b5b,
  trap: 0x2e3440,
  rubber: 0xe9b8c8,
  metal: 0xc9ced6,
  ghost: 0x7fa8ff,
} as const;

export const BALL_HEX: Record<BallColor, number> = {
  silver: 0xd9dde2,
  coral: 0xff6b5b,
  blue: 0x4c7bf4,
  green: 0x3e9b6e,
  yellow: 0xf5b83d,
};

export interface Materials {
  readonly tier: Tier;
  /** Felt board top (alias: board). */
  felt: THREE.Material;
  board: THREE.Material;
  terrain: THREE.Material;
  boardEdge: THREE.Material;
  /** Painted wood: tray rim and walls (alias: wall). */
  wood: THREE.Material;
  wall: THREE.Material;
  /** Wood for blocks and movers (alias: block). */
  woodBlock: THREE.Material;
  block: THREE.Material;
  ramp: THREE.Material;
  /** Soft contact-shadow decal under objects. */
  contact: THREE.Material;
  /** Mover track in the felt. */
  groove: THREE.Material;
  /** Thin wooden frame round the sand bed. */
  frame: THREE.Material;
  holeWall: THREE.Material;
  holeBottom: THREE.Material;
  /** Glossy white bumper dome. */
  dome: THREE.Material;
  /** Parkur path top: flat matte colour, set per level by the renderer (Plan 8). */
  pathTop: THREE.MeshStandardMaterial;
  /** Parkur beam sides: the path colour, darker. */
  pathSide: THREE.MeshStandardMaterial;
  /** Shared chevron pixels; boosters clone it to flow independently. */
  chevronMap: THREE.Texture;
  /** Top of an ice/sand/rubber floor patch. */
  zone(m: ZoneMaterial): THREE.Material;
  /** Bevelled edge of a floor patch. */
  zoneEdge(m: ZoneMaterial): THREE.Material;
  goalRing: THREE.Material;
  trapRing: THREE.Material;
  rubber: THREE.Material;
  metal: THREE.Material;
  surface(m: SurfaceMaterial | undefined, fallback: THREE.Material): THREE.Material;
  ball(color: BallColor): THREE.Material;
  dispose(): void;
}

let fallbackLibrary: TextureLibrary | null = null;

/**
 * Shared materials for one quality tier. Textures belong to `lib` (the caller disposes it);
 * `dispose()` frees only the materials and the ball symbol textures made here.
 */
export function createMaterials(tier: Tier = 'low', lib?: TextureLibrary): Materials {
  const tex = lib ?? (fallbackLibrary ??= new TextureLibrary({ size: 64, useWorker: false, useCache: false }));
  const physical = tier === 'high';
  const felt = tex.get('felt');
  const feltN = tex.get('feltNeutral');
  const woodT = tex.get('wood');
  const brushed = tex.get('brushed');
  const rampT = tex.get('ramp');

  // The high tier makes the wooden parts physical so the scanned wood can take a varnish (clearcoat).
  const Wood = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const board = new Wood({ map: felt.map, normalMap: felt.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.95 });
  // White-based felt: the terrain's vertex colours carry the board green and its height shading.
  const terrain = new THREE.MeshStandardMaterial({ map: feltN.map, normalMap: feltN.normal, normalScale: new THREE.Vector2(0.6, 0.6), vertexColors: true, roughness: 0.95 });
  addContourLines(terrain);
  const boardEdge = new THREE.MeshStandardMaterial({ color: PALETTE.boardEdge, roughness: 0.9 });
  const wall = new Wood({ map: woodT.map, normalMap: woodT.normal, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.62 });
  const block = new Wood({ map: woodT.map, normalMap: woodT.normal, normalScale: new THREE.Vector2(0.4, 0.4), color: 0xfff6ea, roughness: 0.5 });
  const ramp = new THREE.MeshStandardMaterial({ map: rampT.map, normalMap: rampT.normal, roughness: 0.7, vertexColors: true });
  const contact = new THREE.MeshBasicMaterial({
    // No polygonOffset: at the camera's slant it would lift decals over the zone slabs above them.
    color: 0x1f2d25, vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide,
  });
  const groove = new THREE.MeshStandardMaterial({ color: 0x9dbba6, roughness: 1 });
  const frame = new Wood({ map: woodT.map, color: 0xe2c29a, roughness: 0.6 });
  const holeWall = new THREE.MeshStandardMaterial({ color: 0x3a4640, roughness: 1, side: THREE.BackSide });
  const holeBottom = new THREE.MeshBasicMaterial({ color: 0x14181c });
  const dome = physical
    ? new THREE.MeshPhysicalMaterial({ color: 0xfbf8f2, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 })
    : new THREE.MeshStandardMaterial({ color: 0xfbf8f2, roughness: 0.3 });
  const goalRing = new THREE.MeshStandardMaterial({ color: PALETTE.accent, roughness: 0.5 });
  const trapRing = new THREE.MeshStandardMaterial({ color: PALETTE.trap, roughness: 0.6 });
  const rubber = physical
    ? new THREE.MeshPhysicalMaterial({ color: PALETTE.rubber, roughness: 0.55, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xffd6e4), clearcoat: 0.3, clearcoatRoughness: 0.4 })
    : new THREE.MeshStandardMaterial({ color: PALETTE.rubber, roughness: 0.6 });
  const metal = new THREE.MeshStandardMaterial({ color: PALETTE.metal, map: brushed.map, metalness: 1, roughness: 1, roughnessMap: brushed.rough });
  const zoneTops = new Map<ZoneMaterial, THREE.Material>();
  const zoneEdges = new Map<ZoneMaterial, THREE.Material>();
  const makeZone = (m: ZoneMaterial): THREE.Material => {
    const t = tex.get(m);
    if (m === 'ice') {
      return physical
        ? new THREE.MeshPhysicalMaterial({
            map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 1, roughnessMap: t.rough, metalness: 0,
            clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.31, specularIntensity: 1, envMapIntensity: 4, sheen: 0.3, sheenColor: new THREE.Color(0xdff4ff),
          })
        : new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 1, roughnessMap: t.rough, envMapIntensity: 2.5 });
    }
    if (m === 'sand') return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 1 });
    return physical
      ? new THREE.MeshPhysicalMaterial({
          map: t.map, normalMap: t.normal, roughness: 0.55, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xffd6e4), clearcoat: 0.15, clearcoatRoughness: 0.5,
        })
      : new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, roughness: 0.6 });
  };
  const EDGE: Record<ZoneMaterial, [number, number]> = { ice: [0xe6f3fa, 0.3], sand: [0xd9c49a, 1], rubber: [0xb9768e, 0.7] };
  const balls = new Map<BallColor, THREE.Material>();
  const textures: THREE.Texture[] = [];
  const pathTop = new THREE.MeshStandardMaterial({ color: 0x5ea7d4, roughness: 0.9, metalness: 0 });
  const pathSide = new THREE.MeshStandardMaterial({ color: 0x467d9f, roughness: 0.9, metalness: 0 });
  const all: THREE.Material[] = [pathTop, pathSide, terrain, board, boardEdge, wall, block, ramp, contact, groove, frame, holeWall, holeBottom, dome, goalRing, trapRing, rubber, metal];
  return {
    tier,
    felt: board, board, terrain, boardEdge, wood: wall, wall, woodBlock: block, block, ramp, contact, groove, frame, holeWall, holeBottom, dome, pathTop, pathSide,
    goalRing, trapRing, rubber, metal,
    chevronMap: tex.get('chevron').map,
    zone(m) {
      let x = zoneTops.get(m);
      if (!x) {
        x = makeZone(m);
        zoneTops.set(m, x);
        all.push(x);
      }
      return x;
    },
    zoneEdge(m) {
      let x = zoneEdges.get(m);
      if (!x) {
        x = new THREE.MeshStandardMaterial({ color: EDGE[m][0], roughness: EDGE[m][1] });
        zoneEdges.set(m, x);
        all.push(x);
      }
      return x;
    },
    surface(m, fallback) {
      return m === 'rubber' ? rubber : m === 'metal' ? metal : fallback;
    },
    ball(color) {
      let m = balls.get(color);
      if (!m) {
        // Coloured balls carry their symbol (spec 6.1); the default silver ball stays plain chrome.
        const map = color !== 'silver' && typeof document !== 'undefined' ? ballSymbolTexture(BALL_HEX[color], BALL_SYMBOL[color]) : null;
        m = new THREE.MeshStandardMaterial({
          color: map ? 0xffffff : BALL_HEX[color],
          map,
          metalness: color === 'silver' ? 1 : 0.35,
          roughness: color === 'silver' ? 0.18 : 0.3,
        });
        if (map) textures.push(map);
        balls.set(color, m);
        all.push(m);
      }
      return m;
    },
    dispose() {
      all.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
