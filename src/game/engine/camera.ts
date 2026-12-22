import * as THREE from 'three';
import { CONFIG } from '../config';

export interface BoardBox {
  width: number;
  depth: number;
  wallHeight: number;
}

export interface FitOptions {
  pitchDeg: number;
  margin: number;
  /** Visual tilt the board may reach; corners are checked at ± this angle on both axes. */
  tiltDeg?: number;
}

/** The 8 outer corners of the board including wall thickness. */
export function boardCorners(b: BoardBox): THREE.Vector3[] {
  const hw = b.width / 2 + CONFIG.wallThickness;
  const hd = b.depth / 2 + CONFIG.wallThickness;
  const out: THREE.Vector3[] = [];
  for (const x of [-hw, hw]) for (const z of [-hd, hd]) for (const y of [0, b.wallHeight]) out.push(new THREE.Vector3(x, y, z));
  return out;
}

function cornersWithTilt(b: BoardBox, tiltDeg: number): THREE.Vector3[] {
  const base = boardCorners(b);
  if (!tiltDeg) return base;
  const a = (tiltDeg * Math.PI) / 180;
  const out = [...base];
  for (const [axis, angle] of [
    [new THREE.Vector3(1, 0, 0), a],
    [new THREE.Vector3(1, 0, 0), -a],
    [new THREE.Vector3(0, 0, 1), a],
    [new THREE.Vector3(0, 0, 1), -a],
  ] as const) {
    const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
    for (const c of base) out.push(c.clone().applyQuaternion(q));
  }
  return out;
}

/** Places the camera at the smallest distance that keeps the whole board inside the safe area. */
export function fitCamera(camera: THREE.PerspectiveCamera, board: BoardBox, aspect: number, opts: FitOptions): void {
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  const pitch = (opts.pitchDeg * Math.PI) / 180;
  const dir = new THREE.Vector3(0, Math.cos(pitch), Math.sin(pitch));
  const target = new THREE.Vector3(0, 0, 0);
  const corners = cornersWithTilt(board, opts.tiltDeg ?? 0);
  const limit = 1 - opts.margin;
  const v = new THREE.Vector3();

  const fits = (dist: number) => {
    camera.position.copy(dir).multiplyScalar(dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    return corners.every((c) => {
      v.copy(c).applyMatrix4(camera.matrixWorldInverse);
      if (v.z >= 0) return false; // behind the camera
      v.copy(c).project(camera);
      return Math.abs(v.x) <= limit && Math.abs(v.y) <= limit;
    });
  };

  let lo = 1;
  let hi = 400;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  fits(hi);
  const diag = Math.hypot(board.width, board.depth) + 2 * CONFIG.wallThickness;
  camera.near = Math.max(0.1, hi - diag);
  camera.far = hi + diag * 2;
  camera.updateProjectionMatrix();
}
