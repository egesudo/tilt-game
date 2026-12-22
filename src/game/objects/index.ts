import * as THREE from 'three';
import type { LevelObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import type { Vec2, Vec3 } from '../types';
import * as block from './block';
import type { Materials } from './materials';
import * as wall from './wall';

export type { Materials } from './materials';
export { createMaterials } from './materials';

/** Level coordinates (x right, y up-screen) → world (x right, y up, z toward the player). */
export function boardToWorld(p: Vec2, h: number): Vec3 {
  return { x: p[0], y: h, z: p[1] === 0 ? 0 : -p[1] };
}

export function addObjectPhysics(world: PhysicsWorld, o: LevelObject): void {
  switch (o.type) {
    case 'wall':
      return wall.addPhysics(world, o);
    case 'block':
      return block.addPhysics(world, o);
    default:
      return; // other types get physics in later tasks of Plan 2
  }
}

export function createObjectMesh(o: LevelObject, mats: Materials, boardWallHeight: number): THREE.Object3D {
  switch (o.type) {
    case 'wall':
      return wall.createMesh(o, mats, boardWallHeight);
    case 'block':
      return block.createMesh(o, mats);
    default:
      return new THREE.Group();
  }
}
