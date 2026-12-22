import * as THREE from 'three';
import { expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import { roundedBox, worldUV } from '../src/game/look/shapes';

const sizeOf = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  return g.boundingBox!.getSize(new THREE.Vector3());
};

test('rounded box keeps exact size', () => {
  for (const [w, h, d] of [[2, 1, 0.5], [0.4, 1, 6], [0.1, 0.07, 3]]) {
    const s = sizeOf(roundedBox(w, h, d));
    expect(s.x).toBeCloseTo(w, 5);
    expect(s.y).toBeCloseTo(h, 5);
    expect(s.z).toBeCloseTo(d, 5);
  }
});

test('rounded box corners are rounded by CONFIG.look.bevel', () => {
  expect(CONFIG.look.bevel).toBeGreaterThan(0);
  const pos = roundedBox(2, 1, 2).attributes.position;
  let far = 0;
  for (let i = 0; i < pos.count; i++) far = Math.max(far, Math.abs(pos.getX(i)) + Math.abs(pos.getY(i)) + Math.abs(pos.getZ(i)));
  // A sharp corner would reach 1 + 0.5 + 1.
  expect(far).toBeLessThan(2.5 - 0.05);
});

test('worldUV maps each face to world units per tile by its facing', () => {
  const g = new THREE.BoxGeometry(6, 0.2, 4);
  worldUV(g, 2);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const [ax, ay, az] = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const want = ay >= ax && ay >= az ? [x / 2, -z / 2] : ax >= az ? [z / 2, y / 2] : [x / 2, y / 2];
    expect(uv.getX(i)).toBeCloseTo(want[0], 5);
    expect(uv.getY(i)).toBeCloseTo(want[1], 5);
  }
});
