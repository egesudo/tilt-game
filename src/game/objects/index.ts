import * as THREE from 'three';
import { createPathView } from './path';
import type { HoleCut } from './board';
import type { LevelObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import type { Vec2, Vec3 } from '../types';
import * as block from './block';
import * as booster from './booster';
import * as bumper from './bumper';
import * as checkpoint from './checkpoint';
import * as mover from './mover';
import * as pillar from './pillar';
import * as ramp from './ramp';
import * as spinner from './spinner';
import type { Materials } from './materials';
import type { ObjectView } from './view';
import * as wall from './wall';
import * as zone from './zone';

export type { Materials } from './materials';
export type { ObjectState, ObjectView } from './view';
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
    case 'pillar':
      return pillar.addPhysics(world, o);
    case 'bumper':
      return bumper.addPhysics(world, o);
    case 'ramp':
      return ramp.addPhysics(world, o);
    case 'mover':
      return mover.addPhysics(world, o);
    case 'spinner':
      return spinner.addPhysics(world, o);
    case 'path':
      return; // the simulation adds all pieces at once as one welded floor (PhysicsWorld.addPathFloor)
    default:
      return; // other types get physics in later tasks of Plan 2
  }
}

/** `index` is the object's place in the level's list: floor patches later in the list draw on top. */
export function createObjectView(
  o: LevelObject,
  mats: Materials,
  boardWallHeight: number,
  index = 0,
  holes: readonly HoleCut[] = [],
  marked?: (x: number, y: number) => boolean,
): ObjectView {
  switch (o.type) {
    case 'wall':
      return wall.createView(o, mats, boardWallHeight);
    case 'block':
      return block.createView(o, mats);
    case 'pillar':
      return pillar.createView(o, mats, boardWallHeight);
    case 'bumper':
      return bumper.createView(o, mats);
    case 'ramp':
      return ramp.createView(o, mats);
    case 'mover':
      return mover.createView(o, mats, boardWallHeight);
    case 'spinner':
      return spinner.createView(o, mats);
    case 'zone':
      return zone.createView(o, mats, index, holes, marked);
    case 'booster':
      return booster.createView(o, mats);
    case 'checkpoint':
      return checkpoint.createView(o, mats);
    case 'path':
      return { root: createPathView(o, holes, mats) };
    default:
      return { root: new THREE.Group() };
  }
}
