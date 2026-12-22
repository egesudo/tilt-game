import type * as THREE from 'three';
import type { BlockObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import { addBoxPhysics, createBoxMesh } from './box';
import type { Materials } from './materials';

export function addPhysics(world: PhysicsWorld, o: BlockObject): void {
  addBoxPhysics(world, o.pos, o.size, o.rotDeg, o.height);
}

export function createMesh(o: BlockObject, mats: Materials): THREE.Object3D {
  return createBoxMesh(o.pos, o.size, o.rotDeg, o.height, mats.block);
}
