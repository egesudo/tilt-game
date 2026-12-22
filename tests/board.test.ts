import * as THREE from 'three';
import { expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import { boardTopGeometry, cutHoles } from '../src/game/objects/board';
import { createTerrainMesh, terrainHeight } from '../src/game/objects/terrain';
import type { HillObject } from '../src/game/level/schema';

const HOLES = [
  { pos: [2, 3] as [number, number], radius: 0.45 },
  { pos: [-3, -5] as [number, number], radius: 0.6 },
];

/** Triangles of a (possibly indexed) geometry as world-space vertex triples. */
function triangles(g: THREE.BufferGeometry): THREE.Vector3[][] {
  const pos = g.attributes.position;
  const idx = g.index;
  const n = idx ? idx.count : pos.count;
  const out: THREE.Vector3[][] = [];
  for (let i = 0; i < n; i += 3) {
    out.push([0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k)));
  }
  return out;
}
const area = (t: THREE.Vector3[]) => new THREE.Vector3().crossVectors(t[1].clone().sub(t[0]), t[2].clone().sub(t[0])).length() / 2;
const centroid = (t: THREE.Vector3[]) => t[0].clone().add(t[1]).add(t[2]).divideScalar(3);
const insideHole = (c: THREE.Vector3, shrink = 0.99) => HOLES.some((h) => Math.hypot(c.x - h.pos[0], c.z + h.pos[1]) < h.radius * shrink);

test('board top has no triangle inside any hole', () => {
  const g = boardTopGeometry(10, 16, HOLES);
  const tris = triangles(g);
  expect(tris.length).toBeGreaterThan(50);
  for (const t of tris) {
    expect(insideHole(centroid(t))).toBe(false);
    for (const p of t) expect(p.y).toBeCloseTo(0, 6);
  }
  // Faces up, UVs in world units.
  const nor = g.attributes.normal;
  for (let i = 0; i < nor.count; i++) expect(nor.getY(i)).toBeCloseTo(1, 5);
  const uv = g.attributes.uv;
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) expect(uv.getX(i)).toBeCloseTo(pos.getX(i) / CONFIG.look.tileUnits, 5);
});

test('board top area equals board minus holes within 2%', () => {
  const total = triangles(boardTopGeometry(10, 16, HOLES)).reduce((s, t) => s + area(t), 0);
  const want = 10 * 16 - HOLES.reduce((s, h) => s + Math.PI * h.radius ** 2, 0);
  expect(Math.abs(total - want) / want).toBeLessThan(0.02);
});

test('terrain cut removes only triangles inside holes', () => {
  const hills: HillObject[] = [{ id: 'k', type: 'hill', pos: [0, -1], radius: 2, height: 0.5 }];
  const cells = CONFIG.terrainCellsPerUnit;
  const mesh = createTerrainMesh(10, 16, hills, cells, new THREE.MeshBasicMaterial());
  const before = triangles(mesh.geometry);
  const cut = cutHoles(mesh.geometry, HOLES, 10, 16, cells, hills);
  const after = triangles(cut);
  // No surface inside a hole, and nothing lost elsewhere: the flat area outside the holes is all still covered.
  for (const t of after) expect(insideHole(centroid(t))).toBe(false);
  const flatArea = (ts: THREE.Vector3[][]) => ts.filter((t) => t.every((p) => Math.abs(p.y) < 1e-6)).reduce((s, t) => s + area(t), 0);
  const holesArea = HOLES.reduce((s, h) => s + Math.PI * h.radius ** 2, 0);
  expect(Math.abs(flatArea(after) - (flatArea(before) - holesArea)) / flatArea(before)).toBeLessThan(0.01);
  // Hill triangles are untouched.
  const hillCount = (ts: THREE.Vector3[][]) => ts.filter((t) => t.some((p) => p.y > 1e-6)).length;
  expect(hillCount(after)).toBe(hillCount(before));
  // Keeps the colour attribute the terrain material needs.
  expect(cut.attributes.color.count).toBe(cut.attributes.position.count);
});

test('terrain cut leaves no crack next to a pit that touches a hole', () => {
  // The validator allows a pit whose circle just touches the hole's circle.
  const holes = [{ pos: [0.101, 0.101] as [number, number], radius: 0.4 }];
  const pit: HillObject = { id: 'p', type: 'hill', pos: [0.101 + 0.4 + 1.5, 0.101], radius: 1.5, height: -1 };
  const cells = CONFIG.terrainCellsPerUnit;
  const mesh = createTerrainMesh(10, 10, [pit], cells, new THREE.MeshBasicMaterial());
  const cut = cutHoles(mesh.geometry, holes, 10, 10, cells, [pit]);
  // Watertight: every edge is shared by two triangles, except on the board outline and the hole's rim.
  const q = (v: THREE.Vector3) => `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`;
  const edges = new Map<string, { a: THREE.Vector3; b: THREE.Vector3; n: number }>();
  for (const t of triangles(cut)) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [t[k], t[(k + 1) % 3]];
      const key = [q(a), q(b)].sort().join('|');
      const e = edges.get(key) ?? { a, b, n: 0 };
      e.n++;
      edges.set(key, e);
    }
  }
  const onOutline = (v: THREE.Vector3) => Math.abs(Math.abs(v.x) - 5) < 1e-4 || Math.abs(Math.abs(v.z) - 5) < 1e-4;
  const onRim = (v: THREE.Vector3) => Math.abs(Math.hypot(v.x - 0.101, v.z + 0.101) - 0.4) < 1e-3;
  const open = [...edges.values()].filter((e) => e.n === 1 && !(onOutline(e.a) && onOutline(e.b)) && !(onRim(e.a) && onRim(e.b)));
  expect(open.map((e) => `${q(e.a)} – ${q(e.b)}`)).toEqual([]);
  // The pit keeps its depth right up to the collar: no vertex is flattened.
  const pos = cut.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    expect(pos.getY(i)).toBeCloseTo(terrainHeight([pit], pos.getX(i), -pos.getZ(i)), 4);
  }
  // Collar colours follow the height like the rest of the terrain (no single tint).
  const col = cut.attributes.color;
  const flat = new THREE.Color();
  const shades = new Set<string>();
  for (let i = 0; i < col.count; i++) shades.add(flat.fromBufferAttribute(col, i).getHexString());
  expect(shades.size).toBeGreaterThan(3);
});

test('terrain felt texture is mapped in world units like the flat board', () => {
  const hills: HillObject[] = [{ id: 'k', type: 'hill', pos: [0, 0], radius: 2, height: 0.5 }];
  const mesh = createTerrainMesh(10, 16, hills, CONFIG.terrainCellsPerUnit, new THREE.MeshBasicMaterial());
  const pos = mesh.geometry.attributes.position;
  const uv = mesh.geometry.attributes.uv;
  for (const i of [0, 7, 40, pos.count - 1]) {
    expect(uv.getX(i)).toBeCloseTo(pos.getX(i) / CONFIG.look.tileUnits, 5);
    expect(uv.getY(i)).toBeCloseTo(-pos.getZ(i) / CONFIG.look.tileUnits, 5);
  }
});
