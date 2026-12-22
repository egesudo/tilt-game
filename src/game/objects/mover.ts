import * as THREE from 'three';
import type { MoverObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import { moverPose } from '../sim/kinematics';
import type { Materials } from './materials';
import type { ObjectView } from './view';

const deg2rad = (d: number) => (d * Math.PI) / 180;

export const moverHeight = (o: MoverObject, boardWallHeight: number) => o.height ?? boardWallHeight;

export function addPhysics(world: PhysicsWorld, o: MoverObject): void {
  const h = moverHeight(o, world.board.wallHeight);
  const p = moverPose(o, 0);
  world.addKinematicBox(o.id, { x: p.pos[0], y: h / 2, z: -p.pos[1] }, { x: o.size[0] / 2, y: h / 2, z: o.size[1] / 2 }, deg2rad(o.rotDeg), o.material);
}

export function createView(o: MoverObject, mats: Materials, boardWallHeight: number): ObjectView {
  const h = moverHeight(o, boardWallHeight);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.size[0], h, o.size[1]), mats.surface(o.material, mats.block));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const place = (pos: [number, number], rotDeg: number) => {
    mesh.position.set(pos[0], h / 2, -pos[1]);
    mesh.rotation.y = deg2rad(rotDeg);
  };
  const start = moverPose(o, 0);
  place(start.pos, start.rotDeg);
  return {
    root: mesh,
    update(state) {
      if (state?.pos) place(state.pos, state.rotDeg ?? o.rotDeg);
    },
  };
}
