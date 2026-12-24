import * as THREE from 'three';
import { CONFIG } from '../config';
import type { MoverObject } from '../level/schema';
import { contactShadow } from '../look/contact';
import { roundedBox } from '../look/shapes';
import { grainUV } from '../look/wood';
import type { PhysicsWorld } from '../physics/world';
import { moverPose } from '../sim/kinematics';
import { CONTACT_SPREAD } from './box';
import type { Materials } from './materials';
import type { ObjectView } from './view';

const deg2rad = (d: number) => (d * Math.PI) / 180;

export const moverHeight = (o: MoverObject, boardWallHeight: number) => o.height ?? boardWallHeight;

/** Track width as a share of the body's width across the path, capped so it reads as a groove. */
const GROOVE_WIDTH = 0.14;
const GROOVE_Y = 0.0072;

export function addPhysics(world: PhysicsWorld, o: MoverObject): void {
  const h = moverHeight(o, world.board.wallHeight);
  const p = moverPose(o, 0);
  world.addKinematicBox(o.id, { x: p.pos[0], y: h / 2, z: -p.pos[1] }, { x: o.size[0] / 2, y: h / 2, z: o.size[1] / 2 }, deg2rad(o.rotDeg), o.material);
}

/**
 * Rounded block sliding along a groove in the felt; the groove spans everything the block sweeps and
 * ends in two stop marks, so the path is readable before the block moves.
 */
export function createView(o: MoverObject, mats: Materials, boardWallHeight: number): ObjectView {
  const h = moverHeight(o, boardWallHeight);
  const root = new THREE.Group();

  // Groove: path direction in world xz (level y → −z).
  const dx = o.to[0] - o.from[0];
  const dz = -(o.to[1] - o.from[1]);
  const len = Math.hypot(dx, dz);
  const dir = len > 1e-6 ? Math.atan2(-dz, dx) : 0;
  const a = deg2rad(o.rotDeg);
  // Half the body's extent along the path.
  const along = (Math.abs(Math.cos(a - dir)) * o.size[0] + Math.abs(Math.sin(a - dir)) * o.size[1]) / 2;
  const track = new THREE.Group();
  track.position.set((o.from[0] + o.to[0]) / 2, GROOVE_Y, -(o.from[1] + o.to[1]) / 2);
  track.rotation.y = dir;
  const grooveLen = len + 2 * along;
  const groove = new THREE.Mesh(new THREE.PlaneGeometry(grooveLen, GROOVE_WIDTH).rotateX(-Math.PI / 2), mats.groove);
  groove.renderOrder = CONFIG.look.layer.groove;
  groove.userData.layer = 'groove';
  track.add(groove);
  for (const s of [-1, 1]) {
    const stop = new THREE.Mesh(new THREE.PlaneGeometry(0.06, GROOVE_WIDTH * 2.2).rotateX(-Math.PI / 2), mats.groove);
    stop.position.set((s * grooveLen) / 2, 0.0002, 0);
    stop.renderOrder = CONFIG.look.layer.groove + 0.1;
    stop.userData.layer = 'groove';
    track.add(stop);
  }
  for (const m of track.children as THREE.Mesh[]) m.receiveShadow = true;

  // Moving body with its contact shadow.
  const mover = new THREE.Group();
  const geo = roundedBox(o.size[0], h, o.size[1]);
  grainUV(geo);
  const body = new THREE.Mesh(geo, mats.surface(o.material, mats.block));
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  mover.add(contactShadow(o.size[0], o.size[1], CONTACT_SPREAD, mats), body);
  const place = (pos: [number, number], rotDeg: number) => {
    mover.position.set(pos[0], 0, -pos[1]);
    mover.rotation.y = deg2rad(rotDeg);
  };
  const start = moverPose(o, 0);
  place(start.pos, start.rotDeg);
  root.add(track, mover);
  return {
    root,
    update(state) {
      if (state?.pos) place(state.pos, state.rotDeg ?? o.rotDeg);
    },
  };
}
