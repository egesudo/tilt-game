import type * as THREE from 'three';
import type { WallObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import { addBoxPhysics, createBoxMesh } from './box';
import type { Materials } from './materials';

export function addPhysics(world: PhysicsWorld, o: WallObject): void {
  addBoxPhysics(world, o.pos, o.size, o.rotDeg, o.height ?? world.board.wallHeight);
}

export function createMesh(o: WallObject, mats: Materials, boardWallHeight: number): THREE.Object3D {
  return createBoxMesh(o.pos, o.size, o.rotDeg, o.height ?? boardWallHeight, mats.wall);
}
