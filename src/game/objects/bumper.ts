import * as THREE from 'three';
import { CONFIG } from '../config';
import type { BumperObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import type { Materials } from './materials';
import { PALETTE } from './materials';
import type { ObjectView } from './view';

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function addPhysics(world: PhysicsWorld, o: BumperObject): void {
  const h = CONFIG.bumperHeight;
  world.addStatic({ kind: 'cylinder', center: { x: o.pos[0], y: h / 2, z: -o.pos[1] }, halfHeight: h / 2, radius: o.radius });
}

/** Coral post with a white cap that glows briefly when hit. */
export function createView(o: BumperObject, mats: Materials): ObjectView {
  const h = CONFIG.bumperHeight;
  const group = new THREE.Group();
  group.position.set(o.pos[0], 0, -o.pos[1]);
  const body = new THREE.MeshStandardMaterial({ color: PALETTE.accent, roughness: 0.45, emissive: PALETTE.accent, emissiveIntensity: 0 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(o.radius, o.radius * 1.05, h, 40), body);
  post.position.y = h / 2;
  post.castShadow = true;
  post.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(o.radius * 0.6, o.radius * 0.6, 0.06, 32), mats.wall);
  cap.position.y = h + 0.03;
  group.add(post, cap);

  let seenHit: number | undefined;
  let flashStart = -Infinity;
  const still = reducedMotion();
  return {
    root: group,
    update(state, now) {
      if (state?.hitAtMs !== undefined && state.hitAtMs !== seenHit) {
        seenHit = state.hitAtMs;
        flashStart = now;
      }
      const k = (now - flashStart) / CONFIG.bumperFlashMs;
      body.emissiveIntensity = still || k >= 1 || k < 0 ? 0 : 0.9 * (1 - k);
    },
    dispose: () => body.dispose(),
  };
}
