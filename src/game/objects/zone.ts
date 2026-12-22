import * as THREE from 'three';
import { CONFIG } from '../config';
import type { ZoneObject } from '../level/schema';
import { contactShadow } from '../look/contact';
import { gridWithoutHoles, type HoleCut } from './board';
import { worldUV } from '../look/shapes';
import type { Materials } from './materials';
import type { ObjectView } from './view';

/** Zone tops sit this high; each later object in the level adds ZONE_STEP (spec §8: later on top). */
export const ZONE_TOP = 0.004;
const ZONE_STEP = 0.00005;
const BEVEL = 0.025;
const SAND_FRAME = 0.07;
const SAND_FRAME_H = 0.018;

/**
 * Thin slab, w×d overall, bevelled edges, top at `top`; base sunk into the felt. Local, centred.
 * `openings` are circles in shape coordinates (x, −z) that lie well inside the slab.
 */
export function slabGeometry(w: number, d: number, top: number, radius = 0.06, openings: readonly HoleCut[] = []): THREE.BufferGeometry {
  const iw = Math.max(0.01, w / 2 - BEVEL);
  const id = Math.max(0.01, d / 2 - BEVEL);
  const r = Math.min(radius, iw, id);
  const s = new THREE.Shape();
  s.moveTo(-iw + r, -id);
  s.lineTo(iw - r, -id);
  s.quadraticCurveTo(iw, -id, iw, -id + r);
  s.lineTo(iw, id - r);
  s.quadraticCurveTo(iw, id, iw - r, id);
  s.lineTo(-iw + r, id);
  s.quadraticCurveTo(-iw, id, -iw, id - r);
  s.lineTo(-iw, -id + r);
  s.quadraticCurveTo(-iw, -id, -iw + r, -id);
  for (const o of openings) {
    // The bevel narrows an opening toward the base: open the top by BEVEL so the base meets the hole wall.
    const p = new THREE.Path();
    p.absarc(o.pos[0], o.pos[1], o.radius + BEVEL, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  const bt = 0.0025;
  const depth = 0.003;
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bt, bevelSize: BEVEL, bevelSegments: 3, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2); // extrusion now runs up +y
  geo.translate(0, top - depth - bt, 0);
  geo.computeVertexNormals();
  worldUV(geo, CONFIG.look.tileUnits);
  return geo;
}

/**
 * Floor patch (physics in rules/zones.ts, no collider). Its top stays flush with the felt: the slab's
 * bevel and a soft recess shadow round it give the thickness; sand lies in a thin wooden frame.
 * `index` is the object's place in the level: later zones draw above earlier ones.
 */
export function createView(o: ZoneObject, mats: Materials, index = 0, holes: readonly HoleCut[] = []): ObjectView {
  const [w, d] = o.size;
  const group = new THREE.Group();
  group.position.set(o.pos[0], 0, -o.pos[1]);
  group.rotation.y = (o.rotDeg * Math.PI) / 180;
  const order = CONFIG.look.layer.zone + index * 0.01;
  const top = ZONE_TOP + index * ZONE_STEP;

  const recess = contactShadow(w, d, 0.06, mats);
  recess.position.y = 0.0015;
  recess.renderOrder = order - 0.005;
  group.add(recess);

  const inset = o.material === 'sand' ? SAND_FRAME : 0;
  const sw = w - 2 * inset;
  const sd = d - 2 * inset;
  // Holes in the slab's own shape coordinates (x, −z); only those that reach the slab matter.
  const a = group.rotation.y;
  const local = holes
    .map((h) => {
      const dx = h.pos[0] - o.pos[0];
      const dz = -(h.pos[1] - o.pos[1]);
      const lx = dx * Math.cos(a) - dz * Math.sin(a);
      const lz = dx * Math.sin(a) + dz * Math.cos(a);
      return { pos: [lx, -lz] as [number, number], radius: h.radius };
    })
    .filter((h) => Math.abs(h.pos[0]) < sw / 2 + h.radius && Math.abs(h.pos[1]) < sd / 2 + h.radius);
  const margin = BEVEL * 2 + 0.06;
  const inside = local.every((h) => Math.abs(h.pos[0]) + h.radius + margin < sw / 2 && Math.abs(h.pos[1]) + h.radius + margin < sd / 2);
  let slab: THREE.Mesh;
  if (inside) {
    slab = new THREE.Mesh(slabGeometry(sw, sd, top, 0.06, local), [mats.zone(o.material), mats.zoneEdge(o.material)]);
  } else {
    // A hole crosses the patch edge: a flat grid with the hole's cells dropped; the hole's lip hides the steps.
    const geo = gridWithoutHoles(sw, sd, local);
    geo.translate(0, top, 0);
    slab = new THREE.Mesh(geo, mats.zone(o.material));
  }
  slab.receiveShadow = true;
  slab.renderOrder = order;
  slab.userData.layer = 'zone';
  group.add(slab);

  if (o.material === 'sand') {
    const f = SAND_FRAME;
    for (const [sx, sz, px, pz] of [
      [w, f, 0, (d - f) / 2],
      [w, f, 0, -(d - f) / 2],
      [f, d - 2 * f, (w - f) / 2, 0],
      [f, d - 2 * f, -(w - f) / 2, 0],
    ]) {
      const geo = new THREE.BoxGeometry(sx, SAND_FRAME_H, sz);
      worldUV(geo, CONFIG.look.tileUnits);
      const bar = new THREE.Mesh(geo, mats.frame);
      bar.position.set(px, SAND_FRAME_H / 2, pz);
      bar.castShadow = true;
      bar.receiveShadow = true;
      bar.renderOrder = order;
      group.add(bar);
    }
  }
  return { root: group };
}
