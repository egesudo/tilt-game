import * as THREE from 'three';
import type { PillarObject } from '../level/schema';
import { contactShadow } from '../look/contact';
import { pillarProfile } from '../look/shapes';
import type { PhysicsWorld } from '../physics/world';
import { CONTACT_SPREAD } from './box';
import type { Materials } from './materials';
import type { ObjectView } from './view';

export function addPhysics(world: PhysicsWorld, o: PillarObject): void {
  const h = o.height ?? world.board.wallHeight;
  world.addStatic({ kind: 'cylinder', center: { x: o.pos[0], y: h / 2, z: -o.pos[1] }, halfHeight: h / 2, radius: o.radius }, o.material);
}

export function createView(o: PillarObject, mats: Materials, boardWallHeight: number): ObjectView {
  const h = o.height ?? boardWallHeight;
  const group = new THREE.Group();
  group.position.set(o.pos[0], 0, -o.pos[1]);
  const body = new THREE.Mesh(new THREE.LatheGeometry(pillarProfile(o.radius, h), 48), mats.surface(o.material, mats.wall));
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(contactShadow(o.radius * 2, o.radius * 2, CONTACT_SPREAD, mats, true), body);
  return { root: group };
}
