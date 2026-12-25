import * as THREE from 'three';
import { expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import { createMaterials } from '../src/game/objects';
import { createPathView } from '../src/game/objects/path';
import type { HoleSpec, PathObject } from '../src/game/level/schema';

const piece: PathObject = { id: 'p1', type: 'path', pos: [1, 2], size: [2, 6] };
const holes: HoleSpec[] = [
  { id: 'in', pos: [1, 3], radius: 0.6, kind: 'goal' },
  { id: 'other', pos: [5, 0], radius: 0.6, kind: 'trap' },
];
const part = (g: THREE.Group, name: string) => g.children.find((c) => c.name === name) as THREE.Mesh;

function upArea(geo: THREE.BufferGeometry): number {
  const p = geo.attributes.position!;
  const idx = geo.index;
  const n = idx ? idx.count : p.count;
  const v = (i: number) => new THREE.Vector3().fromBufferAttribute(p, idx ? idx.getX(i) : i);
  let a = 0;
  for (let i = 0; i < n; i += 3) {
    const [x, y, z] = [v(i), v(i + 1), v(i + 2)];
    a += new THREE.Vector3().crossVectors(y.clone().sub(x), z.clone().sub(x)).length() / 2;
  }
  return a;
}

test('a piece is a beam with a felt top cut for its own holes', () => {
  const mats = createMaterials();
  const g = createPathView(piece, holes, mats);
  const felt = part(g, 'felt');
  expect(part(g, 'beam').material).toBe(mats.pathSide);
  expect(felt.material).toBe(mats.pathTop);
  expect((mats.pathTop as THREE.MeshStandardMaterial).map).toBeNull();
  const want = 2 * 6 - Math.PI * 0.6 * 0.6;
  expect(Math.abs(upArea(felt.geometry) - want) / want).toBeLessThan(0.01);
  felt.geometry.computeBoundingBox();
  const b = felt.geometry.boundingBox!;
  expect([b.min.x, b.max.x, b.min.z, b.max.z]).toEqual([0, 2, -5, 1].map((v) => expect.closeTo(v, 5)));
  expect(b.max.y).toBeCloseTo(0, 5);
});

test('the beam top sits at y = 0', () => {
  const beam = part(createPathView(piece, holes, createMaterials()), 'beam');
  beam.geometry.computeBoundingBox();
  const b = beam.geometry.boundingBox!.clone().translate(beam.position);
  expect(b.max.y).toBeCloseTo(0, 5);
  expect(b.min.y).toBeCloseTo(-CONFIG.path.thickness, 5);
  expect(b.max.x - b.min.x).toBeCloseTo(2, 5);
  expect(b.max.z - b.min.z).toBeCloseTo(6, 5);
  // Open on top: the felt is the lid, so a hole's cup shows through its opening.
  const g = beam.geometry.index ? beam.geometry.toNonIndexed() : beam.geometry;
  const n = g.attributes.normal!;
  let lids = 0;
  for (let i = 0; i < n.count; i += 3) if ([0, 1, 2].every((k) => n.getY(i + k) > 0.99)) lids++;
  expect(lids).toBe(0);
  expect(beam.castShadow && beam.receiveShadow).toBe(true);
});
