import * as THREE from 'three';
import { CONFIG } from '../config';
import type { BumperObject } from '../level/schema';
import { contactShadow } from '../look/contact';
import { prefersReducedMotion } from '../look/motion';
import type { PhysicsWorld } from '../physics/world';
import { CONTACT_SPREAD } from './box';
import type { Materials } from './materials';
import { PALETTE } from './materials';
import type { ObjectView } from './view';

export function addPhysics(world: PhysicsWorld, o: BumperObject): void {
  const h = CONFIG.bumperHeight;
  world.addStatic({ kind: 'cylinder', center: { x: o.pos[0], y: h / 2, z: -o.pos[1] }, halfHeight: h / 2, radius: o.radius }, 'default', 'bumper');
}

/** Lathe profile: straight side at exactly r, softly rounded top edge. */
function bodyProfile(r: number, h: number): THREE.Vector2[] {
  const c = Math.min(0.06, r * 0.2);
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r, 0)];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r - c + c * Math.cos(a), h - c + c * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(0, h));
  return pts;
}

/**
 * Glossy coral post with a rubber band and a white dome. On a hit it glows and briefly squashes
 * (the squash stays off under reduced motion; the glow stays on, it carries the feedback).
 */
export function createView(o: BumperObject, mats: Materials): ObjectView {
  const h = CONFIG.bumperHeight;
  const r = o.radius;
  const group = new THREE.Group();
  group.position.set(o.pos[0], 0, -o.pos[1]);
  const squash = new THREE.Group();

  const body =
    mats.tier === 'high'
      ? new THREE.MeshPhysicalMaterial({ color: PALETTE.accent, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15, emissive: PALETTE.accent, emissiveIntensity: 0 })
      : new THREE.MeshStandardMaterial({ color: PALETTE.accent, roughness: 0.4, emissive: PALETTE.accent, emissiveIntensity: 0 });
  const post = new THREE.Mesh(new THREE.LatheGeometry(bodyProfile(r, h), 48), body);
  // Rubber band sits flush: its outer edge is within 5 mm of the physics radius.
  const band = new THREE.Mesh(new THREE.TorusGeometry(r - 0.045, 0.05, 12, 48), mats.rubber);
  band.rotation.x = Math.PI / 2;
  band.position.y = h * 0.45;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.7, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mats.dome);
  dome.scale.y = 0.45;
  dome.position.y = h - 0.01;
  for (const m of [post, band, dome]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  squash.add(post, band, dome);
  group.add(contactShadow(r * 2, r * 2, CONTACT_SPREAD, mats, true), squash);

  let seenHit: number | undefined;
  let flashStart = -Infinity;
  const still = prefersReducedMotion();
  return {
    root: group,
    update(state, now) {
      if (state?.hitAtMs !== undefined && state.hitAtMs !== seenHit) {
        seenHit = state.hitAtMs;
        flashStart = now;
      }
      const k = (now - flashStart) / CONFIG.bumperFlashMs;
      const f = k >= 0 && k < 1 ? (1 - k) * (1 - k) : 0;
      body.emissiveIntensity = 0.9 * f;
      const s = still ? 0 : f;
      squash.scale.set(1 + 0.08 * s, 1 - 0.12 * s, 1 + 0.08 * s);
    },
    dispose: () => body.dispose(),
  };
}
