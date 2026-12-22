import * as THREE from 'three';
import type { BoosterObject } from '../level/schema';
import { chevronTexture } from './textures';
import type { ObjectView } from './view';

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Coral pad whose chevrons stream in the push direction. */
export function createView(o: BoosterObject): ObjectView {
  const tex = chevronTexture();
  tex.repeat.set(1, Math.max(1, Math.round(o.size[1] / o.size[0])));
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(o.size[0], o.size[1]), mat);
  mesh.rotation.set(-Math.PI / 2, 0, (o.rotDeg * Math.PI) / 180);
  mesh.position.set(o.pos[0], 0.004, -o.pos[1]);
  mesh.receiveShadow = true;
  const still = reducedMotion();
  return {
    root: mesh,
    update(_state, now) {
      if (!still) tex.offset.y = -((now / 900) % 1);
    },
    dispose: () => { tex.dispose(); mat.dispose(); },
  };
}
