import * as THREE from 'three';
import { afterAll, expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import type { LevelObject } from '../src/game/level/schema';
import { TextureLibrary } from '../src/game/look/library';
import { createMaterials, createObjectView, type Materials, type ObjectView } from '../src/game/objects';
import { rampCorners } from '../src/game/objects/ramp';

const lib = new TextureLibrary({ size: 16, useWorker: false, useCache: false });
const mats: Materials = createMaterials('low', lib);
const WALL_H = 1;
afterAll(() => {
  mats.dispose();
  lib.dispose();
});

const shared = new Set(Object.values(mats).filter((v): v is THREE.Material => v instanceof THREE.Material));

function meshes(v: ObjectView): THREE.Mesh[] {
  v.root.updateMatrixWorld(true);
  const out: THREE.Mesh[] = [];
  v.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
}
const isContact = (m: THREE.Mesh) => m.material === mats.contact;

/** Alpha of the contact decal's vertices at a given distance outside the footprint. */
function contactAlphaOutside(v: ObjectView): { inside: number; edge: number } {
  const c = meshes(v).find(isContact)!;
  const col = c.geometry.attributes.color;
  let inside = 0;
  let edge = 1;
  for (let i = 0; i < col.count; i++) {
    inside = Math.max(inside, col.getW(i));
    edge = Math.min(edge, col.getW(i));
  }
  return { inside, edge };
}
const bodies = (v: ObjectView) => meshes(v).filter((m) => !isContact(m));

function bodyBoxOf(ms: THREE.Mesh[]): THREE.Box3 {
  const box = new THREE.Box3();
  ms.forEach((m) => {
    m.updateMatrixWorld(true);
    box.expandByObject(m);
  });
  return box;
}

/** World-space AABB of the body vertices, optionally only those with y ≥ minY. */
function bodyBox(v: ObjectView, minY = -Infinity): THREE.Box3 {
  const box = new THREE.Box3();
  const p = new THREE.Vector3();
  for (const m of bodies(v)) {
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      if (p.y >= minY) box.expandByPoint(p);
    }
  }
  return box;
}

/** AABB of a footprint w×d at pos, rotated by rotDeg (level → world: z = −y). */
function footprintBox(pos: [number, number], size: [number, number], rotDeg: number, h: number): THREE.Box3 {
  const a = (rotDeg * Math.PI) / 180;
  const box = new THREE.Box3();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const lx = (sx * size[0]) / 2;
    const ly = (sy * size[1]) / 2;
    const x = pos[0] + lx * Math.cos(a) - ly * Math.sin(a);
    const y = pos[1] + lx * Math.sin(a) + ly * Math.cos(a);
    box.expandByPoint(new THREE.Vector3(x, 0, -y));
    box.expandByPoint(new THREE.Vector3(x, h, -y));
  }
  return box;
}

function expectBox(actual: THREE.Box3, want: THREE.Box3, tol = 0.01) {
  for (const k of ['x', 'y', 'z'] as const) {
    expect(Math.abs(actual.min[k] - want.min[k])).toBeLessThanOrEqual(tol);
    expect(Math.abs(actual.max[k] - want.max[k])).toBeLessThanOrEqual(tol);
  }
}

const STATIC: LevelObject[] = [
  { id: 'w', type: 'wall', pos: [1, 2], size: [0.4, 3], rotDeg: 30 },
  { id: 'wr', type: 'wall', pos: [-2, 0], size: [3, 0.4], rotDeg: 0, material: 'rubber', height: 0.6 },
  { id: 'b', type: 'block', pos: [0, -3], size: [1.5, 1], rotDeg: 45, height: 0.8, material: 'metal' },
  { id: 'p', type: 'pillar', pos: [2, 3], radius: 0.5 },
  { id: 'r', type: 'ramp', pos: [-1, 4], size: [2, 3], rotDeg: 90, height: 0.6 },
];

test.each(STATIC.map((o) => [o.type + ':' + o.id, o] as const))('view footprint matches physics (%s)', (_n, o) => {
  const v = createObjectView(o, mats, WALL_H);
  switch (o.type) {
    case 'wall':
    case 'block': {
      // Exact size in the object's own frame; rounded corners trim the rotated AABB by ≤ bevel·(√2−1).
      const h = o.type === 'wall' ? (o.height ?? WALL_H) : o.height;
      expect(v.root.position.x).toBeCloseTo(o.pos[0], 6);
      expect(v.root.position.z).toBeCloseTo(-o.pos[1], 6);
      expect(v.root.rotation.y).toBeCloseTo((o.rotDeg * Math.PI) / 180, 6);
      const local = new THREE.Box3();
      for (const m of bodies(v)) {
        m.geometry.computeBoundingBox();
        local.union(m.geometry.boundingBox!.clone().translate(m.position));
      }
      expectBox(local, new THREE.Box3(new THREE.Vector3(-o.size[0] / 2, 0, -o.size[1] / 2), new THREE.Vector3(o.size[0] / 2, h, o.size[1] / 2)));
      const gap = CONFIG.look.bevel * (Math.SQRT2 - 1) + 0.01;
      expectBox(bodyBox(v), footprintBox(o.pos, o.size, o.rotDeg, h), gap);
      break;
    }
    case 'pillar': {
      // Above the base lip the pillar is exactly the physics cylinder.
      const want = new THREE.Box3(new THREE.Vector3(o.pos[0] - o.radius, 0.1, -o.pos[1] - o.radius), new THREE.Vector3(o.pos[0] + o.radius, WALL_H, -o.pos[1] + o.radius));
      expectBox(bodyBox(v, 0.1), want);
      // The lip stays low and narrow.
      const lip = bodyBox(v);
      expect(lip.max.x - o.pos[0]).toBeLessThanOrEqual(o.radius * 1.15 + 1e-6);
      for (const m of bodies(v)) {
        const pos = m.geometry.attributes.position;
        const p = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          if (Math.hypot(p.x - o.pos[0], p.z + o.pos[1]) > o.radius + 0.005) expect(p.y).toBeLessThan(0.1);
        }
      }
      break;
    }
    case 'ramp': {
      const want = new THREE.Box3();
      for (const c of rampCorners(o)) want.expandByPoint(new THREE.Vector3(c.x, c.y, c.z));
      expectBox(bodyBox(v), want);
      break;
    }
  }
  v.dispose?.();
});

test.each(STATIC.map((o) => [o.id, o] as const))('every static view has a contact shadow on the floor (%s)', (_n, o) => {
  const v = createObjectView(o, mats, WALL_H);
  const c = meshes(v).filter(isContact);
  expect(c.length).toBe(1);
  const box = new THREE.Box3().setFromObject(c[0]);
  expect(box.max.y).toBeLessThan(0.02);
  expect(box.min.y).toBeGreaterThan(0);
  expect(c[0].castShadow).toBe(false);
  expect(c[0].renderOrder).toBeGreaterThanOrEqual(1);
  // Dark at the footprint, fading to nothing at the outer edge, whatever the object's size.
  expect(c[0].geometry.attributes.color.itemSize).toBe(4);
  const a = contactAlphaOutside(v);
  expect(a.inside).toBeCloseTo(1, 5);
  expect(a.edge).toBe(0);
  // It reaches past the body on every side.
  const b = bodyBox(v);
  expect(box.min.x).toBeLessThanOrEqual(b.min.x);
  expect(box.max.x).toBeGreaterThanOrEqual(b.max.x);
  expect(box.min.z).toBeLessThanOrEqual(b.min.z);
  expect(box.max.z).toBeGreaterThanOrEqual(b.max.z);
  // Bodies cast and receive shadows.
  for (const m of bodies(v)) expect(m.castShadow && m.receiveShadow).toBe(true);
});

test('static views dispose only what they own', () => {
  for (const o of STATIC) {
    const v = createObjectView(o, mats, WALL_H);
    const own = new Set<THREE.Material>();
    for (const m of meshes(v)) for (const mat of [m.material].flat()) if (!shared.has(mat)) own.add(mat);
    expect([...own]).toEqual([]);
    const freed: THREE.Material[] = [];
    shared.forEach((m) => m.addEventListener('dispose', () => freed.push(m)));
    v.dispose?.();
    expect(freed).toEqual([]);
  }
});

test('rubber and metal surfaces keep their materials', () => {
  expect(bodies(createObjectView(STATIC[1], mats, WALL_H))[0].material).toBe(mats.rubber);
  expect(bodies(createObjectView(STATIC[2], mats, WALL_H))[0].material).toBe(mats.metal);
  expect(bodies(createObjectView(STATIC[4], mats, WALL_H))[0].material).toBe(mats.ramp);
});

test('ramp sides and back are shaded darker than its slope so the profile reads', () => {
  const v = createObjectView(STATIC[4], mats, WALL_H);
  const body = bodies(v)[0];
  const col = body.geometry.attributes.color;
  const nor = body.geometry.attributes.normal;
  expect(col).toBeDefined();
  expect((body.material as THREE.MeshStandardMaterial).vertexColors).toBe(true);
  const pos = body.geometry.attributes.position;
  for (let i = 0; i < col.count; i++) {
    const up = nor.getY(i);
    // Slope: brighter as it rises, from ≤ 0.9 at the low edge to 1 at the top.
    if (up > 0.5) expect(col.getX(i)).toBeCloseTo(0.86 + 0.14 * (pos.getY(i) / 0.6), 5);
    else expect(col.getX(i)).toBeLessThanOrEqual(0.8); // sides, back, bottom
  }
});

// ---- Task 6: bumper, mover, spinner ----

const BUMPER: LevelObject = { id: 'bu', type: 'bumper', pos: [1, 1], radius: 0.45 };
const MOVER: LevelObject = { id: 'mo', type: 'mover', from: [-2, 0], to: [2, 0], size: [1.2, 0.4], rotDeg: 0, periodSec: 3 };
const SPINNER: LevelObject = { id: 'sp', type: 'spinner', pos: [0, 2], length: 3, speedDeg: 90 };

function withReducedMotion<T>(on: boolean, f: () => T): T {
  const g = globalThis as { matchMedia?: unknown };
  const prev = g.matchMedia;
  g.matchMedia = (q: string) => ({ matches: on && q.includes('reduce') });
  try {
    return f();
  } finally {
    if (prev === undefined) delete g.matchMedia;
    else g.matchMedia = prev;
  }
}

const top = (v: ObjectView) => bodyBox(v).max.y;
const emissive = (v: ObjectView) =>
  bodies(v)
    .map((m) => m.material as THREE.MeshStandardMaterial)
    .find((m) => !shared.has(m) && m.emissive !== undefined)!.emissiveIntensity;

test('bumper squashes and recovers after the flash', () => {
  const v = withReducedMotion(false, () => createObjectView(BUMPER, mats, WALL_H));
  v.update?.({}, 0);
  const rest = top(v);
  v.update?.({ hitAtMs: 5 }, 100);
  v.update?.({ hitAtMs: 5 }, 130);
  expect(top(v)).toBeLessThan(rest * 0.95);
  expect(emissive(v)).toBeGreaterThan(0);
  v.update?.({ hitAtMs: 5 }, 100 + CONFIG.bumperFlashMs + 1);
  expect(top(v)).toBeCloseTo(rest, 6);
  expect(emissive(v)).toBe(0);
  v.dispose?.();
});

test('reduced motion keeps scale at 1 but still flashes', () => {
  const v = withReducedMotion(true, () => createObjectView(BUMPER, mats, WALL_H));
  v.update?.({}, 0);
  const rest = top(v);
  v.update?.({ hitAtMs: 5 }, 100);
  v.update?.({ hitAtMs: 5 }, 130);
  expect(top(v)).toBeCloseTo(rest, 6);
  expect(emissive(v)).toBeGreaterThan(0);
  v.dispose?.();
});

test('bumper body matches the physics cylinder and has a round contact shadow', () => {
  if (BUMPER.type !== 'bumper') throw new Error();
  const v = createObjectView(BUMPER, mats, WALL_H);
  const b = bodyBox(v, 0.1);
  const r = BUMPER.radius;
  expect(b.max.x - BUMPER.pos[0]).toBeLessThanOrEqual(r + 0.01);
  expect(BUMPER.pos[0] - b.min.x).toBeLessThanOrEqual(r + 0.01);
  expect(b.max.x - BUMPER.pos[0]).toBeGreaterThanOrEqual(r - 0.01);
  expect(meshes(v).filter(isContact).length).toBe(1);
  v.dispose?.();
});

test('bumper views dispose their own flash material', () => {
  const v = createObjectView(BUMPER, mats, WALL_H);
  const own = new Set<THREE.Material>();
  for (const m of meshes(v)) for (const mat of [m.material].flat()) if (!shared.has(mat)) own.add(mat);
  expect(own.size).toBeGreaterThan(0);
  let freed = 0;
  own.forEach((m) => m.addEventListener('dispose', () => freed++));
  v.dispose?.();
  expect(freed).toBe(own.size);
});

test('mover groove spans from..to', () => {
  if (MOVER.type !== 'mover') throw new Error();
  const v = createObjectView(MOVER, mats, WALL_H);
  const groove = meshes(v).filter((m) => m.material === mats.groove);
  expect(groove.length).toBeGreaterThanOrEqual(1);
  const box = new THREE.Box3();
  groove.forEach((m) => box.expandByObject(m));
  // Covers the whole swept length: centre path plus the body's half-length at each end.
  expect(box.min.x).toBeLessThanOrEqual(-2 - 0.6 + 0.01);
  expect(box.max.x).toBeGreaterThanOrEqual(2 + 0.6 - 0.01);
  expect(box.max.y).toBeLessThan(0.02);
  // Narrower than the body, so it reads as a track.
  expect(box.max.z - box.min.z).toBeLessThan(0.4);
  // It stays put while the body moves.
  const before = box.clone();
  v.update?.({ pos: [1, 0], rotDeg: 0 }, 0);
  const after = new THREE.Box3();
  meshes(v).filter((m) => m.material === mats.groove).forEach((m) => after.expandByObject(m));
  expect(after.equals(before)).toBe(true);
});

test('mover body follows state.pos', () => {
  if (MOVER.type !== 'mover') throw new Error();
  const v = createObjectView(MOVER, mats, WALL_H);
  v.update?.({ pos: [1.5, 0.5], rotDeg: 30 }, 0);
  const b = bodies(v).filter((m) => m.material !== mats.groove);
  const centre = bodyBoxOf(b).getCenter(new THREE.Vector3());
  expect(centre.x).toBeCloseTo(1.5, 2);
  expect(centre.z).toBeCloseTo(-0.5, 2);
  // Its contact shadow moves with it.
  const c = meshes(v).find(isContact)!;
  const cc = new THREE.Box3().setFromObject(c).getCenter(new THREE.Vector3());
  expect(cc.x).toBeCloseTo(1.5, 2);
  expect(cc.z).toBeCloseTo(-0.5, 2);
});

test('mover body keeps the physics size', () => {
  if (MOVER.type !== 'mover') throw new Error();
  const v = createObjectView(MOVER, mats, WALL_H);
  v.update?.({ pos: [0, 0], rotDeg: 0 }, 0);
  const b = bodyBoxOf(bodies(v).filter((m) => m.material !== mats.groove));
  expect(b.max.x - b.min.x).toBeCloseTo(1.2, 2);
  expect(b.max.z - b.min.z).toBeCloseTo(0.4, 2);
  expect(b.max.y).toBeCloseTo(WALL_H, 2);
});

test('spinner arm length and thickness match physics', () => {
  if (SPINNER.type !== 'spinner') throw new Error();
  const v = createObjectView(SPINNER, mats, WALL_H);
  v.update?.({ rotDeg: 0 }, 0);
  const arm = bodies(v).find((m) => m.userData.part === 'arm')!;
  expect(arm).toBeDefined();
  const b = new THREE.Box3().setFromObject(arm);
  expect(b.max.x - b.min.x).toBeCloseTo(SPINNER.length, 2);
  expect(b.max.z - b.min.z).toBeCloseTo(CONFIG.spinnerWidth, 2);
  expect(b.min.y).toBeCloseTo(0, 2);
  expect(b.max.y).toBeCloseTo(CONFIG.spinnerHeight, 2);
  // Turning the bar turns the arm and its contact shadow together.
  v.update?.({ rotDeg: 90 }, 0);
  v.root.updateMatrixWorld(true);
  const r = new THREE.Box3().setFromObject(arm);
  expect(r.max.z - r.min.z).toBeCloseTo(SPINNER.length, 2);
  const c = new THREE.Box3().setFromObject(meshes(v).find(isContact)!);
  expect(c.max.z - c.min.z).toBeGreaterThan(SPINNER.length);
  v.dispose?.();
});

test('spinner shows a faint sweep ring at its reach', () => {
  if (SPINNER.type !== 'spinner') throw new Error();
  const v = createObjectView(SPINNER, mats, WALL_H);
  const ring = meshes(v).find((m) => m.userData.part === 'sweep')!;
  expect(ring).toBeDefined();
  const b = new THREE.Box3().setFromObject(ring);
  expect((b.max.x - b.min.x) / 2).toBeCloseTo(SPINNER.length / 2 + 0.05, 2);
  expect(b.max.y).toBeLessThan(0.02);
  v.dispose?.();
});
