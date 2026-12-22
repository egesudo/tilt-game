import { expect, test } from 'vitest';
import * as THREE from 'three';
import { CONFIG } from '../src/game/config';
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

test('default pitch from CONFIG is 46°', () => {
  expect(CONFIG.look.pitchDeg).toBe(46);
  const cam = new THREE.PerspectiveCamera(38, 9 / 19.5, 0.1, 200);
  fitCamera(cam, BOARD, 9 / 19.5, { pitchDeg: CONFIG.look.pitchDeg, margin: 0.04 });
  expect(Math.atan2(cam.position.z, cam.position.y) * (180 / Math.PI)).toBeCloseTo(46, 0);
});

test.each([
  ['portrait phone', 9 / 19.5],
  ['landscape desktop', 16 / 9],
])('board stays inside at full visual tilt in %s', (_n, aspect) => {
  expect(CONFIG.visualTiltFactor).toBe(0.5);
  const tiltDeg = CONFIG.defaultMaxTiltDeg * CONFIG.visualTiltFactor;
  const cam = new THREE.PerspectiveCamera(38, aspect, 0.1, 200);
  fitCamera(cam, BOARD, aspect, { pitchDeg: CONFIG.look.pitchDeg, margin: 0.04, tiltDeg });
  const a = (tiltDeg * Math.PI) / 180;
  for (const axis of [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)]) {
    for (const s of [-1, 1]) {
      const q = new THREE.Quaternion().setFromAxisAngle(axis, s * a);
      cam.updateMatrixWorld();
      for (const c of boardCorners(BOARD)) {
        const p = c.clone().applyQuaternion(q).project(cam);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(0.96 + 1e-6);
        expect(Math.abs(p.y)).toBeLessThanOrEqual(0.96 + 1e-6);
      }
    }
  }
});
