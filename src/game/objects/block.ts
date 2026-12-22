import type { BlockObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import { addBoxPhysics, createBoxMesh } from './box';
import type { Materials } from './materials';
import type { ObjectView } from './view';

export function addPhysics(world: PhysicsWorld, o: BlockObject): void {
  addBoxPhysics(world, o.pos, o.size, o.rotDeg, o.height, o.material);
}

export function createView(o: BlockObject, mats: Materials): ObjectView {
  return { root: createBoxMesh(o.pos, o.size, o.rotDeg, o.height, mats.surface(o.material, mats.block), mats) };
}
