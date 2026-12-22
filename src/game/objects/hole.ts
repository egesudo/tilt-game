import * as THREE from 'three';
import type { HoleSpec } from '../level/schema';
import type { Materials } from './materials';
import { BALL_HEX } from './materials';

/** Holes are visual only: the floor stays solid and capture is decided by rules/capture.ts. */
export function createMesh(h: HoleSpec, mats: Materials): THREE.Object3D {
  const group = new THREE.Group();
  group.position.set(h.pos[0], 0, -h.pos[1]);

  const inside = new THREE.Mesh(new THREE.CircleGeometry(h.radius, 48), mats.holeInside);
  inside.rotation.x = -Math.PI / 2;
  inside.position.y = 0.002;
  group.add(inside);

  const ringMat = h.kind === 'goal'
    ? h.color
      ? new THREE.MeshStandardMaterial({ color: BALL_HEX[h.color], roughness: 0.5 })
      : mats.goalRing
    : mats.trapRing;
  const ring = new THREE.Mesh(new THREE.RingGeometry(h.radius, h.radius + 0.12, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.004;
  group.add(ring);
  group.userData = { holeId: h.id };
  return group;
}
