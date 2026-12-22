import * as THREE from 'three';
import type { ZoneObject } from '../level/schema';
import { zoneTexture } from './textures';
import type { ObjectView } from './view';

/** Flat patterned patch on the floor; physics lives in rules/zones.ts (no collider). */
export function createView(o: ZoneObject): ObjectView {
  const tex = zoneTexture(o.material);
  tex.repeat.set(o.size[0] / 2, o.size[1] / 2);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: o.material === 'ice' ? 0.25 : 0.95 });
  const geo = new THREE.PlaneGeometry(o.size[0], o.size[1]);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.set(-Math.PI / 2, 0, (o.rotDeg * Math.PI) / 180);
  mesh.position.set(o.pos[0], 0.003, -o.pos[1]);
  mesh.receiveShadow = true;
  return { root: mesh, dispose: () => { tex.dispose(); mat.dispose(); } };
}
