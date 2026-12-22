import type { WallObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import { addBoxPhysics, createBoxMesh } from './box';
import type { Materials } from './materials';
import type { ObjectView } from './view';

export function addPhysics(world: PhysicsWorld, o: WallObject): void {
  addBoxPhysics(world, o.pos, o.size, o.rotDeg, o.height ?? world.board.wallHeight, o.material);
}

export function createView(o: WallObject, mats: Materials, boardWallHeight: number): ObjectView {
  return { root: createBoxMesh(o.pos, o.size, o.rotDeg, o.height ?? boardWallHeight, mats.surface(o.material, mats.wall), mats) };
}
