import * as THREE from 'three';
import { CONFIG } from '../config';
import type { RampObject } from '../level/schema';
import { contactShadow } from '../look/contact';
import type { PhysicsWorld } from '../physics/world';
import type { Vec3 } from '../types';
import { CONTACT_SPREAD } from './box';
import type { Materials } from './materials';
import type { ObjectView } from './view';

/**
 * The six wedge corners in world space. Local level axes: x across, y along the slope
 * (height 0 at −y, `height` at +y); rotDeg turns counter-clockwise like walls and blocks.
 */
export function rampCorners(o: RampObject): Vec3[] {
  const a = (o.rotDeg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const hw = o.size[0] / 2;
  const hl = o.size[1] / 2;
  const local: [number, number, number][] = [
    [-hw, -hl, 0], [hw, -hl, 0],          // low edge
    [-hw, hl, 0], [hw, hl, 0],            // high edge, bottom
    [-hw, hl, o.height], [hw, hl, o.height], // high edge, top
  ];
  return local.map(([lx, ly, h]) => {
    const x = o.pos[0] + lx * c - ly * s;
    const y = o.pos[1] + lx * s + ly * c;
    return { x, y: h, z: y === 0 ? 0 : -y };
  });
}

export function addPhysics(world: PhysicsWorld, o: RampObject): void {
  const pts = new Float32Array(rampCorners(o).flatMap((p) => [p.x, p.y, p.z]));
  world.addStatic({ kind: 'hull', points: pts });
}

export function createView(o: RampObject, mats: Materials): ObjectView {
  const [l0, l1, b0, b1, t0, t1] = rampCorners(o);
  // Flat-shaded triangles: slope, back face, two sides, bottom.
  const tris: Vec3[][] = [
    [l0, t1, t0], [l0, l1, t1],
    [b0, t0, t1], [b0, t1, b1],
    [l0, t0, b0], [l1, b1, t1],
    [l0, b0, b1], [l0, b1, l1],
  ];
  const verts = tris.flat();
  // UVs in world units along the ramp's own axes: u across, v up the slope (ribs run across it).
  const a = (o.rotDeg * Math.PI) / 180;
  const tile = CONFIG.look.tileUnits;
  const slope = Math.hypot(o.size[1], o.height) / o.size[1];
  const uv = verts.flatMap((p) => {
    const dx = p.x - o.pos[0];
    const dy = -p.z - o.pos[1];
    const lx = dx * Math.cos(a) + dy * Math.sin(a);
    const ly = -dx * Math.sin(a) + dy * Math.cos(a);
    return [lx / tile, ((ly + o.size[1] / 2) * slope) / tile];
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts.flatMap((p) => [p.x, p.y, p.z]), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  // Slope full colour; sides and back darker so the wedge's profile reads from the camera.
  const nor = geo.attributes.normal;
  const pos = geo.attributes.position;
  const shade = Array.from({ length: nor.count }, (_, i) => {
    // The slope brightens as it rises: reads as climbing even when its sides face away from the camera.
    const k = nor.getY(i) > 0.5 ? 0.86 + 0.14 * (pos.getY(i) / o.height) : nor.getY(i) < -0.5 ? 0.6 : 0.74;
    return [k, k, k];
  }).flat();
  geo.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  const body = new THREE.Mesh(geo, mats.ramp);
  body.castShadow = true;
  body.receiveShadow = true;
  // The contact shadow follows the ramp's footprint and rotation.
  const shadowRoot = new THREE.Group();
  shadowRoot.position.set(o.pos[0], 0, -o.pos[1]);
  shadowRoot.rotation.y = a;
  shadowRoot.add(contactShadow(o.size[0], o.size[1], CONTACT_SPREAD, mats));
  const root = new THREE.Group();
  root.add(shadowRoot, body);
  return { root };
}
