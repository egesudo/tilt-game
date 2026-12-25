import { describe, expect, it, test } from 'vitest';
import { equirectDir, equirectUv, fitView, plateFrame, platePixelDir, type Dir, type PlateView, panoYawDeg } from '../src/game/places/plate';

const deg = (r: number) => (r * 180) / Math.PI;
const dot = (a: Dir, b: Dir) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angle = (a: Dir, b: Dir) => deg(Math.acos(Math.min(1, Math.max(-1, dot(a, b)))));
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

test('equirectDir and equirectUv round-trip', () => {
  const r = rng(7);
  for (let i = 0; i < 50; i++) {
    const u = 0.01 + r() * 0.98;
    const v = 0.02 + r() * 0.96;
    const [u2, v2] = equirectUv(equirectDir(u, v));
    expect(Math.abs(u2 - u)).toBeLessThan(1e-9);
    expect(Math.abs(v2 - v)).toBeLessThan(1e-9);
  }
});

test('equirectUv matches three: +x is u 0.5, +z is u 0.75, up is v 1', () => {
  expect(equirectUv([1, 0, 0])[0]).toBeCloseTo(0.5, 12);
  expect(equirectUv([0, 0, 1])[0]).toBeCloseTo(0.75, 12);
  expect(equirectUv([0, 1, 0])[1]).toBeCloseTo(1, 12);
});

const view: PlateView = { yawDeg: 30, pitchDeg: -40, hFovDeg: 70, vFovDeg: 50 };

test('the plate centre pixel looks along forward', () => {
  const f = plateFrame(view).forward;
  expect(angle(platePixelDir(view, 1000, 500, 2000, 1000), f)).toBeLessThan(1e-6);
});

test('the plate corners sit at the field of view', () => {
  const { forward, up } = plateFrame(view);
  const tl = platePixelDir(view, 0, 0, 2000, 1000);
  // Horizontal angle: tl with its up-component removed, against forward.
  const k = dot(tl, up);
  const flat: Dir = [tl[0] - k * up[0], tl[1] - k * up[1], tl[2] - k * up[2]];
  const n = Math.hypot(...flat);
  expect(angle([flat[0] / n, flat[1] / n, flat[2] / n], forward)).toBeCloseTo(35, 6);
});

test('fitView covers every direction with its margin', () => {
  const r = rng(3);
  const dirs: Dir[] = [];
  for (let i = 0; i < 200; i++) dirs.push(equirectDir(0.55 + r() * 0.15, 0.2 + r() * 0.2));
  const v = fitView(dirs, 5);
  const { forward, right, up, halfW, halfH } = plateFrame(v);
  const limX = Math.tan(((v.hFovDeg / 2 - 5) * Math.PI) / 180);
  const limY = Math.tan(((v.vFovDeg / 2 - 5) * Math.PI) / 180);
  expect(limX).toBeLessThan(halfW);
  expect(limY).toBeLessThan(halfH);
  for (const d of dirs) {
    const z = dot(d, forward);
    expect(z).toBeGreaterThan(0);
    expect(Math.abs(Math.atan(dot(d, right) / z))).toBeLessThanOrEqual(Math.atan(limX) + 1e-6);
    expect(Math.abs(Math.atan(dot(d, up) / z))).toBeLessThanOrEqual(Math.atan(limY) + 1e-6);
  }
});

describe('panorama yaw', () => {
  // Measured in three r188: looking at −z (world yaw −90°) with backgroundRotation.y = π/2 shows the
  // panorama's column u = 0.5, which is its yaw 0°.
  it('a turned background shows the panorama at world yaw plus the turn', () => {
    expect(panoYawDeg(-90, 90)).toBe(0);
    expect(panoYawDeg(-90, -115)).toBe(-205);
  });
});
