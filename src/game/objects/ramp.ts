import * as THREE from 'three';
import type { RampObject } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import type { Vec3 } from '../types';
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
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat().flatMap((p) => [p.x, p.y, p.z]), 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mats.block);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { root: mesh };
}
