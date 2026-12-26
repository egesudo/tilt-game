import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import type { LevelData } from '../src/game/level/schema';
import { GhostView } from '../src/game/engine/ghostView';
import type { Ghost } from '../src/game/replay/ghost';
import type { GhostPose } from '../src/game/replay/pose';
import { BALL_HEX } from '../src/game/objects/materials';
import { WORLD1 } from '../src/levels';

const level: LevelData = {
  ...structuredClone(WORLD1[0]),
  balls: [
    { id: 'a', pos: [0, -2] },
    { id: 'b', pos: [1, -2], color: 'coral' },
  ],
};
const geo = new THREE.SphereGeometry(CONFIG.ballRadius, 8, 6);

const ghost: Ghost = {
  levelId: level.id,
  levelKey: 'x',
  durationMs: 1000,
  ballIds: ['a', 'b'],
  capturedAtMs: [null, null],
  samples: [{ tilt: [0, 0], balls: [{ p: [0, 0.3, 2], q: [0, 0, 0, 1] }, { p: [1, 0.3, 2], q: [0, 0, 0, 1] }] }],
};

const pose = (sinkA = 0, x = 0): GhostPose => ({
  tilt: { x: 0, y: 0 },
  balls: [
    { pos: { x, y: 0.3, z: 2 }, rot: { x: 0, y: 0, z: 0, w: 1 }, sink: sinkA },
    { pos: { x: 1, y: 0.3, z: 2 }, rot: { x: 0, y: 0, z: 0, w: 1 }, sink: 0 },
  ],
});

const meshesOf = (v: GhostView) => v.balls();
const trailMeshes = (v: GhostView) => {
  const out: THREE.Object3D[] = [];
  v.root.traverse((o) => {
    if (o.userData.part === 'trail' && o.visible) out.push(o);
  });
  return out;
};

describe('ghost view', () => {
  test('ghost balls are see-through, cast no shadow and are coloured by kind', () => {
    const v = new GhostView(level, geo);
    for (const [kind, silver] of [['record', CONFIG.ghost.record], ['solution', CONFIG.ghost.solution]] as const) {
      v.set(ghost, kind);
      const [a, b] = meshesOf(v);
      for (const m of [a, b]) {
        const mat = m.material as THREE.MeshStandardMaterial;
        expect(mat.transparent).toBe(true);
        expect(mat.opacity).toBeCloseTo(CONFIG.ghost.opacity, 5);
        expect(mat.depthWrite).toBe(false);
        expect(m.castShadow).toBe(false);
      }
      expect((a.material as THREE.MeshStandardMaterial).color.getHex()).toBe(silver);
      expect((b.material as THREE.MeshStandardMaterial).color.getHex()).toBe(BALL_HEX.coral);
    }
    v.dispose();
  });

  test('a sunk ghost ball is hidden', () => {
    const v = new GhostView(level, geo);
    v.set(ghost, 'record');
    v.update(pose(1), 0);
    expect(meshesOf(v)[0].visible).toBe(false);
    v.update(pose(0.5), 16);
    expect(meshesOf(v)[0].visible).toBe(true);
    expect(meshesOf(v)[0].scale.x).toBeLessThan(1);
    v.dispose();
  });

  test('the record ghost has no trail; the solution ghost has one', () => {
    const v = new GhostView(level, geo);
    v.set(ghost, 'record');
    for (let i = 0; i < 20; i++) v.update(pose(0, i * 0.1), i * 30);
    expect(trailMeshes(v).length).toBe(0);
    v.set(ghost, 'solution');
    for (let i = 0; i < 20; i++) v.update(pose(0, i * 0.1), 1000 + i * 30);
    expect(trailMeshes(v).length).toBeGreaterThan(0);
    v.dispose();
  });

  test('the solution trail takes the solution colour', () => {
    const v = new GhostView(level, geo);
    v.set(ghost, 'record');
    v.set(ghost, 'solution');
    for (let i = 0; i < 20; i++) v.update(pose(0, i * 0.1), i * 30);
    const dots: THREE.Mesh[] = [];
    v.root.traverse((o) => {
      if (o.userData.part === 'trail') dots.push(o as THREE.Mesh);
    });
    const silverDots = dots.slice(0, dots.length / 2);
    for (const d of silverDots) expect((d.material as THREE.MeshBasicMaterial).color.getHex()).toBe(CONFIG.ghost.solution);
    v.dispose();
  });

  test('set(null) hides everything', () => {
    const v = new GhostView(level, geo);
    v.set(ghost, 'solution');
    v.update(pose(), 0);
    v.set(null, 'record');
    expect(v.root.visible).toBe(false);
    v.dispose();
  });

  test('dispose releases owned materials', () => {
    const v = new GhostView(level, geo);
    v.set(ghost, 'solution');
    for (let i = 0; i < 10; i++) v.update(pose(0, i * 0.1), i * 30);
    const mats = new Set<THREE.Material>();
    v.root.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m) mats.add(m as THREE.Material);
    });
    expect(mats.size).toBeGreaterThan(2);
    let released = 0;
    for (const m of mats) m.addEventListener('dispose', () => released++);
    let geoReleased = false;
    geo.addEventListener('dispose', () => (geoReleased = true));
    v.dispose();
    expect(released).toBe(mats.size);
    expect(geoReleased).toBe(false);
  });
});

test('the race ghost: silver takes the rival colour, coloured balls keep theirs, no trail', () => {
  const v = new GhostView(level, geo);
  v.set(ghost, 'race');
  const mats = v.balls().map((m) => m.material as THREE.MeshStandardMaterial);
  expect(mats.map((m) => m.color.getHex())).toEqual([CONFIG.race.rivalColor, BALL_HEX.coral]);
  for (const m of mats) expect(m.opacity).toBe(CONFIG.race.rivalOpacity);
  v.set(ghost, 'record');
  expect(mats[0]!.color.getHex()).toBe(CONFIG.ghost.record);
  expect(mats[0]!.opacity).toBe(CONFIG.ghost.opacity);
});
