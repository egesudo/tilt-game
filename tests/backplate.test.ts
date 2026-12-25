import { expect, test } from 'vitest';
import * as THREE from 'three';
import { Backplate, PLATE_DISTANCE, placeYawDeg } from '../src/game/engine/backplate';
import { PLACE_SCENES } from '../src/game/places/scenes';

const sky = PLACE_SCENES.sky!;

test('the sky sways at most 4° and never drifts away', () => {
  for (let i = 0; i <= 1000; i++) {
    const now = (i / 1000) * 10 * 3600 * 1000;
    expect(Math.abs(placeYawDeg(sky, 0, now, 'high') - sky.rotationDeg)).toBeLessThanOrEqual(4 + 1e-9);
  }
});

test('the sway counts from when the place was shown', () => {
  expect(placeYawDeg(sky, 123_456, 123_456, 'high')).toBeCloseTo(sky.rotationDeg, 12);
});

test('the low tier holds still', () => {
  for (const now of [1000, 30_000, 77_777]) expect(placeYawDeg(sky, 0, now, 'low')).toBe(sky.rotationDeg);
});

test('a plate spans its field of view at its distance', () => {
  const view = { yawDeg: -90, pitchDeg: -40, hFovDeg: 40, vFovDeg: 50 };
  const p = new Backplate(view, new THREE.Texture());
  const g = (p.mesh.geometry as THREE.PlaneGeometry).parameters;
  expect(g.width).toBeCloseTo(2 * Math.tan((20 * Math.PI) / 180) * PLATE_DISTANCE, 6);
  expect(g.height).toBeCloseTo(2 * Math.tan((25 * Math.PI) / 180) * PLATE_DISTANCE, 6);
  p.dispose();
});

test('a plate stays inside the camera far plane and keeps its angular size', () => {
  const view = { yawDeg: -90, pitchDeg: -40, hFovDeg: 40, vFovDeg: 50 };
  const p = new Backplate(view, new THREE.Texture());
  const cam = new THREE.Vector3(0, 28, 30);
  for (const far of [40, 80.9, 400]) {
    p.update(cam, 0, far);
    p.object.updateMatrixWorld(true);
    const centre = new THREE.Vector3();
    p.mesh.getWorldPosition(centre);
    const pos = p.mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(p.mesh.matrixWorld);
      expect(v.distanceTo(cam)).toBeLessThan(far);
    }
    expect(centre.distanceTo(cam)).toBeGreaterThan(far * 0.5);
  }
  p.dispose();
});

test('a plate cut at a panorama yaw lands where the turned background shows it', () => {
  // Cut at panorama yaw 25°; with the place turned by 115° the background shows it at world yaw 25 − 115.
  const p = new Backplate({ yawDeg: 25, pitchDeg: 0, hFovDeg: 30, vFovDeg: 30 }, new THREE.Texture());
  p.update(new THREE.Vector3(), 115, 100);
  p.object.updateMatrixWorld(true);
  const c = new THREE.Vector3();
  p.mesh.getWorldPosition(c);
  expect((Math.atan2(c.z, c.x) * 180) / Math.PI).toBeCloseTo(-90, 6);
  p.dispose();
});

test('a plate can sway its plants, and stops when asked', () => {
  const p = new Backplate({ yawDeg: 0, pitchDeg: 0, hFovDeg: 30, vFovDeg: 30 }, new THREE.Texture());
  p.setSway(1.5 / 2469, 1234);
  expect(p.sway.amp.value).toBeCloseTo(1.5 / 2469, 12);
  expect(p.sway.time.value).toBeCloseTo(1.234, 9);
  p.setSway(0, 0);
  expect(p.sway.amp.value).toBe(0);
  p.dispose();
});
