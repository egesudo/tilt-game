import * as THREE from 'three';
import { CONFIG } from '../config';
import type { BoosterObject } from '../level/schema';
import { prefersReducedMotion } from '../look/motion';
import type { Materials } from './materials';
import type { ObjectView } from './view';
import { slabGeometry } from './zone';

/** Pad top: above every zone top, still flush with the felt. */
const PAD_TOP = 0.0085;

/**
 * Glossy coral pad whose chevrons stream toward its push direction (local +y). Each pad has its own
 * copy of the shared chevron texture (same pixels) so it can flow independently.
 */
export function createView(o: BoosterObject, mats: Materials): ObjectView {
  const [w, l] = o.size;
  const group = new THREE.Group();
  group.position.set(o.pos[0], 0, -o.pos[1]);
  group.rotation.y = (o.rotDeg * Math.PI) / 180;

  const base = mats.chevronMap;
  const tex = base.clone();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  let seen = base.version;
  const mat =
    mats.tier === 'high'
      ? new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, emissive: 0xff6b5b, emissiveIntensity: 0.08 })
      : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, emissive: 0xff6b5b, emissiveIntensity: 0.08 });
  const geo = slabGeometry(w, l, PAD_TOP, 0.12);
  // One arrow column across the pad; arrows keep their shape along it.
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, -pos.getZ(i) / w);
  uv.needsUpdate = true;
  const pad = new THREE.Mesh(geo, mat);
  pad.receiveShadow = true;
  pad.renderOrder = CONFIG.look.layer.pad;
  pad.userData.layer = 'pad';
  group.add(pad);

  const still = prefersReducedMotion();
  return {
    root: group,
    update(_state, now) {
      if (base.version !== seen) {
        // The library filled the shared pixels: re-upload through this copy too.
        seen = base.version;
        tex.needsUpdate = true;
      }
      if (!still) tex.offset.y = -((now / 900) % 1);
    },
    dispose: () => {
      tex.dispose();
      mat.dispose();
    },
  };
}
