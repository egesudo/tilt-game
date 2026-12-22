import * as THREE from 'three';
import { CONFIG } from '../config';
import type { SpinnerObject } from '../level/schema';
import { contactShadow } from '../look/contact';
import type { PhysicsWorld } from '../physics/world';
import { CONTACT_SPREAD } from './box';
import type { Materials } from './materials';
import { PALETTE } from './materials';
import type { ObjectView } from './view';

const deg2rad = (d: number) => (d * Math.PI) / 180;

export function addPhysics(world: PhysicsWorld, o: SpinnerObject): void {
  const h = o.height ?? CONFIG.spinnerHeight;
  const w = o.width ?? CONFIG.spinnerWidth;
  world.addKinematicBox(o.id, { x: o.pos[0], y: h / 2, z: -o.pos[1] }, { x: o.length / 2, y: h / 2, z: w / 2 }, 0);
}

/**
 * Capsule arm (tip to tip = length, as thick and tall as the physics bar) turning on a glossy coral hub
 * with a metal cap; a faint ring on the felt marks how far the arm reaches.
 */
export function createView(o: SpinnerObject, mats: Materials): ObjectView {
  const h = o.height ?? CONFIG.spinnerHeight;
  const w = o.width ?? CONFIG.spinnerWidth;
  const group = new THREE.Group();
  group.position.set(o.pos[0], 0, -o.pos[1]);

  const bar = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(w / 2, Math.max(0.01, o.length - w), 8, 24), mats.block);
  // Capsule axis (local y) → world x; local x → world y, stretched to the bar's height.
  arm.rotation.z = Math.PI / 2;
  arm.scale.set(h / w, 1, 1);
  arm.position.y = h / 2;
  arm.castShadow = true;
  arm.receiveShadow = true;
  arm.userData.part = 'arm';
  bar.add(contactShadow(o.length, w, CONTACT_SPREAD, mats), arm);

  const hubMat =
    mats.tier === 'high'
      ? new THREE.MeshPhysicalMaterial({ color: PALETTE.accent, roughness: 0.35, clearcoat: 0.8 })
      : new THREE.MeshStandardMaterial({ color: PALETTE.accent, roughness: 0.4 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.75, w * 0.85, h + 0.08, 32), hubMat);
  hub.position.y = (h + 0.08) / 2;
  hub.castShadow = true;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(w * 0.55, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats.metal);
  cap.position.y = h + 0.08;

  const sweepMat = new THREE.MeshBasicMaterial({ color: 0x5c8a6c, transparent: true, opacity: 0.14, depthWrite: false });
  const sweep = new THREE.Mesh(new THREE.RingGeometry(o.length / 2 - 0.05, o.length / 2 + 0.05, 64).rotateX(-Math.PI / 2), sweepMat);
  sweep.position.y = 0.0072;
  sweep.userData.part = 'sweep';
  sweep.userData.layer = 'groove';
  sweep.renderOrder = CONFIG.look.layer.groove;
  group.add(sweep, bar, hub, cap);
  return {
    root: group,
    update(state) {
      if (state?.rotDeg !== undefined) bar.rotation.y = deg2rad(state.rotDeg);
    },
    dispose: () => {
      hubMat.dispose();
      sweepMat.dispose();
    },
  };
}
