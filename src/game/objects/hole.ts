import * as THREE from 'three';
import { CONFIG } from '../config';
import type { HoleSpec } from '../level/schema';
import type { Materials } from './materials';
import type { ObjectView } from './view';
import { BALL_HEX } from './materials';
import { BALL_SYMBOL } from '../level/colors';
import { holeSymbolTexture } from './textures';

/** Holes are visual only: the floor stays solid and capture is decided by rules/capture.ts. */
export function createView(h: HoleSpec, mats: Materials): ObjectView {
  const group = new THREE.Group();
  group.position.set(h.pos[0], 0, -h.pos[1]);

  const inside = new THREE.Mesh(new THREE.CircleGeometry(h.radius, 48), mats.holeInside);
  inside.rotation.x = -Math.PI / 2;
  inside.position.y = 0.0092;
  inside.renderOrder = CONFIG.look.layer.hole;
  inside.userData.layer = 'hole';
  group.add(inside);

  // A coloured ring is unique to this level: the view owns it and frees it on dispose.
  const own = h.kind === 'goal' && h.color ? new THREE.MeshStandardMaterial({ color: BALL_HEX[h.color], roughness: 0.5 }) : null;
  const ringMat = own ?? (h.kind === 'goal' ? mats.goalRing : mats.trapRing);
  const ring = new THREE.Mesh(new THREE.RingGeometry(h.radius, h.radius + 0.12, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.0094;
  ring.renderOrder = CONFIG.look.layer.hole;
  ring.userData.layer = 'hole';
  group.add(ring);
  group.userData = { holeId: h.id };

  // Coloured goal: its symbol on the hole floor, so colour is never the only cue (spec 6.1).
  let symbolTex: THREE.Texture | null = null;
  let symbolMat: THREE.Material | null = null;
  if (h.kind === 'goal' && h.color && typeof document !== 'undefined') {
    symbolTex = holeSymbolTexture(BALL_HEX[h.color], BALL_SYMBOL[h.color]);
    symbolMat = new THREE.MeshBasicMaterial({ map: symbolTex, transparent: true, depthWrite: false });
    const s = h.radius * 1.3;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(s, s), symbolMat);
    plate.rotation.x = -Math.PI / 2;
    plate.position.y = 0.0096;
    plate.renderOrder = CONFIG.look.layer.hole + 0.5;
    plate.userData.layer = 'hole';
    group.add(plate);
  }

  // Cap shown while the goal waits for its checkpoints; it slides aside when they are collected.
  let lid: THREE.Mesh | null = null;
  let openedAt: number | null = null;
  if (h.kind === 'goal') {
    lid = new THREE.Mesh(new THREE.CylinderGeometry(h.radius + 0.1, h.radius + 0.1, 0.05, 48), mats.wall);
    lid.position.y = 0.03;
    lid.castShadow = true;
    lid.visible = false;
    group.add(lid);
  }
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    root: group,
    update(state, now) {
      if (!lid) return;
      if (state?.locked) {
        openedAt = null;
        lid.visible = true;
        lid.position.x = 0;
        return;
      }
      if (!lid.visible) return;
      openedAt ??= now;
      const k = still ? 1 : Math.min(1, (now - openedAt) / 250);
      lid.position.x = k * (h.radius * 2 + 0.3);
      lid.visible = k < 1;
    },
    dispose: () => {
      own?.dispose();
      symbolMat?.dispose();
      symbolTex?.dispose();
    },
  };
}
