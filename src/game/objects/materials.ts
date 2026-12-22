import * as THREE from 'three';
import type { BallColor, SurfaceMaterial } from '../level/schema';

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
  board: THREE.Material;
  boardEdge: THREE.Material;
  wall: THREE.Material;
  block: THREE.Material;
  holeInside: THREE.Material;
  goalRing: THREE.Material;
  trapRing: THREE.Material;
  rubber: THREE.Material;
  metal: THREE.Material;
  surface(m: SurfaceMaterial | undefined, fallback: THREE.Material): THREE.Material;
  ball(color: BallColor): THREE.Material;
  dispose(): void;
}

export function createMaterials(): Materials {
  const board = new THREE.MeshStandardMaterial({ color: PALETTE.board, roughness: 0.9 });
  const boardEdge = new THREE.MeshStandardMaterial({ color: PALETTE.boardEdge, roughness: 0.9 });
  const wall = new THREE.MeshStandardMaterial({ color: PALETTE.wall, roughness: 0.75 });
  const block = new THREE.MeshStandardMaterial({ color: PALETTE.wall, roughness: 0.6 });
  const holeInside = new THREE.MeshBasicMaterial({ color: 0x1c2026 });
  const goalRing = new THREE.MeshStandardMaterial({ color: PALETTE.accent, roughness: 0.5 });
  const trapRing = new THREE.MeshStandardMaterial({ color: PALETTE.trap, roughness: 0.6 });
  const rubber = new THREE.MeshStandardMaterial({ color: PALETTE.rubber, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: PALETTE.metal, metalness: 0.9, roughness: 0.28 });
  const balls = new Map<BallColor, THREE.Material>();
  const all: THREE.Material[] = [board, boardEdge, wall, block, holeInside, goalRing, trapRing, rubber, metal];
  return {
    board, boardEdge, wall, block, holeInside, goalRing, trapRing, rubber, metal,
    surface(m, fallback) {
      return m === 'rubber' ? rubber : m === 'metal' ? metal : fallback;
    },
    ball(color) {
      let m = balls.get(color);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          color: BALL_HEX[color],
          metalness: color === 'silver' ? 1 : 0.35,
          roughness: color === 'silver' ? 0.18 : 0.3,
        });
        balls.set(color, m);
        all.push(m);
      }
      return m;
    },
    dispose() {
      all.forEach((m) => m.dispose());
    },
  };
}
