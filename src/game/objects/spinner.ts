import * as THREE from 'three';
import { CONFIG } from '../config';
import type { SpinnerObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import type { Materials } from './materials';
import { PALETTE } from './materials';
import type { ObjectView } from './view';

const deg2rad = (d: number) => (d * Math.PI) / 180;

export function addPhysics(world: PhysicsWorld, o: SpinnerObject): void {
  const h = o.height ?? CONFIG.spinnerHeight;
  const w = o.width ?? CONFIG.spinnerWidth;
  world.addKinematicBox(o.id, { x: o.pos[0], y: h / 2, z: -o.pos[1] }, { x: o.length / 2, y: h / 2, z: w / 2 }, 0);
}

/** Bar on a small hub; the hub stays put, the bar turns. */
export function createView(o: SpinnerObject, mats: Materials): ObjectView {
  const h = o.height ?? CONFIG.spinnerHeight;
  const w = o.width ?? CONFIG.spinnerWidth;
  const group = new THREE.Group();
  group.position.set(o.pos[0], 0, -o.pos[1]);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(o.length, h, w), mats.block);
  bar.position.y = h / 2;
  bar.castShadow = true;
  bar.receiveShadow = true;
  const hubMat = new THREE.MeshStandardMaterial({ color: PALETTE.accent, roughness: 0.5 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.9, w * 0.9, h + 0.06, 24), hubMat);
  hub.position.y = (h + 0.06) / 2;
  group.add(bar, hub);
  return {
    root: group,
    update(state) {
      if (state?.rotDeg !== undefined) bar.rotation.y = deg2rad(state.rotDeg);
    },
    dispose: () => hubMat.dispose(),
  };
}
