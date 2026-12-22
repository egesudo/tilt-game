import { expect, test } from 'vitest';
import * as THREE from 'three';
import { boardCorners, fitCamera } from '../src/game/engine/camera';

const BOARD = { width: 10, depth: 16, wallHeight: 1 };
const OPTS = { pitchDeg: 30, margin: 0.08 };

function allInside(cam: THREE.PerspectiveCamera, limit: number): boolean {
  cam.updateMatrixWorld();
  return boardCorners(BOARD).every((c) => {
    const p = c.clone().project(cam);
    return Math.abs(p.x) <= limit + 1e-6 && Math.abs(p.y) <= limit + 1e-6;
  });
}

test.each([
  ['portrait phone', 9 / 19.5],
  ['landscape desktop', 16 / 9],
  ['square', 1],
])('fits board in %s', (_n, aspect) => {
  const cam = new THREE.PerspectiveCamera(40, aspect, 0.1, 200);
  fitCamera(cam, BOARD, aspect, OPTS);
  expect(allInside(cam, 1 - OPTS.margin)).toBe(true);

  // Tight fit: 10 % closer pushes at least one corner off the safe area.
  const target = new THREE.Vector3(0, 0, 0);
  const closer = cam.position.clone().lerp(target, 0.1);
  cam.position.copy(closer);
  cam.lookAt(target);
  expect(allInside(cam, 1 - OPTS.margin)).toBe(false);
});

test('camera leans toward the player at the given pitch', () => {
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  fitCamera(cam, BOARD, 1, OPTS);
  const angleFromVertical = Math.atan2(cam.position.z, cam.position.y) * (180 / Math.PI);
  expect(angleFromVertical).toBeCloseTo(30, 0);
});
