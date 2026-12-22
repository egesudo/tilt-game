import * as THREE from 'three';
import type { SurfaceMaterial } from '../level/schema';
import type { PhysicsWorld } from '../physics/world';
import type { Vec2 } from '../types';

const deg2rad = (d: number) => (d * Math.PI) / 180;

/** Shared static box for walls and blocks: footprint `size` centred at `pos`, standing on the floor. */
export function addBoxPhysics(
  world: PhysicsWorld,
  pos: Vec2,
  size: Vec2,
  rotDeg: number,
  height: number,
  material?: SurfaceMaterial,
): void {
  world.addStatic(
    {
      kind: 'box',
      center: { x: pos[0], y: height / 2, z: -pos[1] },
      half: { x: size[0] / 2, y: height / 2, z: size[1] / 2 },
      rotY: deg2rad(rotDeg),
    },
    material,
  );
}

export function createBoxMesh(pos: Vec2, size: Vec2, rotDeg: number, height: number, material: THREE.Material): THREE.Mesh {
  const geo = new THREE.BoxGeometry(size[0], height, size[1]);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(pos[0], height / 2, -pos[1]);
  mesh.rotation.y = deg2rad(rotDeg);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
