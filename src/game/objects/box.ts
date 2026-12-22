import * as THREE from 'three';
import { CONFIG } from '../config';
import { contactShadow } from '../look/contact';
import { roundedBox, worldUV } from '../look/shapes';
import type { SurfaceMaterial } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import type { Vec2 } from '../types';
import type { Materials } from './materials';

/** How far contact shadows reach past an object's footprint. */
export const CONTACT_SPREAD = 0.22;

const deg2rad = (d: number) => (d * Math.PI) / 180;

/** Shared static box for walls and blocks: footprint `size` centred at `pos`, standing on the floor. */
export function addBoxPhysics(
  world: PhysicsWorld,
  pos: Vec2,
  size: Vec2,
  rotDeg: number,
  height: number,
  material?: SurfaceMaterial,
): void {
  world.addStatic(
    {
      kind: 'box',
      center: { x: pos[0], y: height / 2, z: -pos[1] },
      half: { x: size[0] / 2, y: height / 2, z: size[1] / 2 },
      rotY: deg2rad(rotDeg),
    },
    material,
  );
}

/** Rounded box on the floor with its contact shadow; the body keeps the physics footprint exactly. */
export function createBoxMesh(pos: Vec2, size: Vec2, rotDeg: number, height: number, material: THREE.Material, mats: Materials): THREE.Object3D {
  const group = new THREE.Group();
  group.position.set(pos[0], 0, -pos[1]);
  group.rotation.y = deg2rad(rotDeg);
  const geo = roundedBox(size[0], height, size[1]);
  worldUV(geo, CONFIG.look.tileUnits);
  const body = new THREE.Mesh(geo, material);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(contactShadow(size[0], size[1], CONTACT_SPREAD, mats), body);
  return group;
}
