import * as THREE from 'three';
import { CONFIG } from '../config';
import type { HoleSpec } from '../level/schema';
import type { Materials } from './materials';
import type { ObjectView } from './view';
import { BALL_HEX } from './materials';
import { BALL_SYMBOL } from '../level/colors';
import { prefersReducedMotion } from '../look/motion';
import { holeSymbolTexture } from './textures';

const LIP_TUBE = 0.05;
const LIP_FLAT = 0.3;

/** Rounded wooden lid profile (radius, y), bottom at 0, 5 cm thick. */
function lidProfile(R: number): THREE.Vector2[] {
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(R - 0.02, 0)];
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / 6;
    pts.push(new THREE.Vector2(R - 0.02 + 0.02 * Math.cos(a), 0.025 + 0.025 * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(0, 0.05));
  return pts;
}

/**
 * A real opening in the felt (the board top is cut, objects/board.ts): dark inner wall, darker bottom,
 * a flat rounded lip in the hole's colour. Capture is still decided by rules/capture.ts.
 */
export function createView(h: HoleSpec, mats: Materials): ObjectView {
  const depth = CONFIG.look.holeDepth;
  const group = new THREE.Group();
  group.position.set(h.pos[0], 0, -h.pos[1]);
  group.userData = { holeId: h.id };

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(h.radius, h.radius, depth, 48, 1, true), mats.holeWall);
  wall.position.y = -depth / 2;
  wall.receiveShadow = true;
  group.add(wall);

  const bottom = new THREE.Mesh(new THREE.CircleGeometry(h.radius, 48), mats.holeBottom);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = -depth + 0.002;
  group.add(bottom);

  // A coloured lip is unique to this level: the view owns it and frees it on dispose.
  const own = h.kind === 'goal' && h.color ? new THREE.MeshStandardMaterial({ color: BALL_HEX[h.color], roughness: 0.45 }) : null;
  const lipMat = own ?? (h.kind === 'goal' ? mats.goalRing : mats.trapRing);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(h.radius + LIP_TUBE, LIP_TUBE, 12, 48), lipMat);
  lip.rotation.x = -Math.PI / 2;
  lip.scale.z = LIP_FLAT; // torus axis is local z: flatten it into a low rounded rim
  lip.position.y = 0.002;
  lip.receiveShadow = true;
  lip.renderOrder = CONFIG.look.layer.hole;
  lip.userData.layer = 'hole';
  group.add(lip);

  // Coloured goal: a thin film in its colour over the mouth. Its own ball sinks through it; others roll
  // across it (physics: they are not taken), so they never seem to float over an open hole. The symbol
  // sits on the film in white, so colour is never the only cue.
  let filmMat: THREE.Material | null = null;
  let symbolTex: THREE.Texture | null = null;
  let symbolMat: THREE.Material | null = null;
  if (h.kind === 'goal' && h.color) {
    filmMat = new THREE.MeshStandardMaterial({ color: BALL_HEX[h.color], transparent: true, opacity: 0.42, roughness: 0.12, depthWrite: false });
    const film = new THREE.Mesh(new THREE.CircleGeometry(h.radius + 0.03, 48), filmMat);
    film.rotation.x = -Math.PI / 2;
    film.position.y = 0.008;
    film.renderOrder = CONFIG.look.layer.hole + 0.4;
    film.userData.layer = 'hole';
    film.userData.part = 'film';
    group.add(film);
    if (typeof document !== 'undefined') {
      symbolTex = holeSymbolTexture(0xffffff, BALL_SYMBOL[h.color]);
      symbolMat = new THREE.MeshBasicMaterial({ map: symbolTex, transparent: true, depthWrite: false, opacity: 0.92 });
      const s = h.radius * 1.3;
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(s, s), symbolMat);
      plate.rotation.x = -Math.PI / 2;
      plate.position.y = 0.0086;
      plate.renderOrder = CONFIG.look.layer.hole + 0.5;
      plate.userData.layer = 'hole';
      group.add(plate);
    }
  }

  // Wooden lid while the goal waits for its checkpoints; it slides aside when they are collected.
  let lid: THREE.Mesh | null = null;
  let openedAt: number | null = null;
  if (h.kind === 'goal') {
    lid = new THREE.Mesh(new THREE.LatheGeometry(lidProfile(h.radius + 0.1), 48), mats.wood);
    lid.position.y = 0.004;
    lid.castShadow = true;
    lid.receiveShadow = true;
    lid.visible = false;
    lid.userData.part = 'lid';
    group.add(lid);
  }
  const still = prefersReducedMotion();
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
      filmMat?.dispose();
      symbolMat?.dispose();
      symbolTex?.dispose();
    },
  };
}
