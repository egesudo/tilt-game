import * as THREE from 'three';
import { CONFIG } from '../config';
import type { CheckpointObject } from '../level/schema';
import { PALETTE, type Materials } from './materials';
import type { ObjectView } from './view';

const SUCCESS = 0x3e9b6e;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Glossy coral ring on the floor (no collider). Turns green when collected, then fades back. */
export function createView(o: CheckpointObject, mats: Materials): ObjectView {
  const opts = { color: PALETTE.accent, roughness: 0.3, emissive: PALETTE.accent, emissiveIntensity: 0.12, transparent: true };
  const mat = mats.tier === 'high' ? new THREE.MeshPhysicalMaterial({ ...opts, clearcoat: 1, clearcoatRoughness: 0.08 }) : new THREE.MeshStandardMaterial(opts);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(o.radius, 0.08, 16, 64), mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(o.pos[0], 0.08, -o.pos[1]);
  ring.castShadow = true;
  ring.renderOrder = CONFIG.look.layer.ring;
  ring.userData.layer = 'ring';
  const still = reducedMotion();
  let passedAt: number | null = null;
  return {
    root: ring,
    update(state, now) {
      if (state?.passed) {
        if (passedAt === null) {
          passedAt = now;
          mat.color.setHex(SUCCESS);
          mat.emissive.setHex(SUCCESS);
        }
        const k = still ? 1 : Math.min(1, (now - passedAt) / 400);
        mat.opacity = 1 - 0.55 * k;
        ring.scale.setScalar(still ? 1 : 1 + 0.15 * Math.sin(Math.PI * k));
      } else if (passedAt !== null) {
        passedAt = null;
        mat.color.setHex(PALETTE.accent);
        mat.emissive.setHex(PALETTE.accent);
        mat.opacity = 1;
        ring.scale.setScalar(1);
      }
    },
    dispose: () => mat.dispose(),
  };
}
