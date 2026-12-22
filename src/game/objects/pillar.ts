import * as THREE from 'three';
import type { PillarObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import type { Materials } from './materials';
import type { ObjectView } from './view';

export function addPhysics(world: PhysicsWorld, o: PillarObject): void {
  const h = o.height ?? world.board.wallHeight;
  world.addStatic({ kind: 'cylinder', center: { x: o.pos[0], y: h / 2, z: -o.pos[1] }, halfHeight: h / 2, radius: o.radius }, o.material);
}

export function createView(o: PillarObject, mats: Materials, boardWallHeight: number): ObjectView {
  const h = o.height ?? boardWallHeight;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(o.radius, o.radius, h, 40), mats.surface(o.material, mats.wall));
  mesh.position.set(o.pos[0], h / 2, -o.pos[1]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { root: mesh };
}
