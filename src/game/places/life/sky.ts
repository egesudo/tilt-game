import * as THREE from 'three';
import { CONFIG } from '../../config';
import { PLACE_SCENES } from '../scenes';
import { registerLife, type LifeLayer } from './layer';
import type { LifeEffect } from './life';
import { across, cardMatrix, drawnTex, LIFE_RENDER_ORDER, lifeMaterial, loadTex, rng, VIEW, viewBasis, viewCardMatrix, viewOf, yawDiff } from './common';

const SKY_ROT = PLACE_SCENES.sky!.rotationDeg;
const ATLAS = 'assets/places/sky/cloud_atlas.webp';
/** Where the views look (world yaw): every view faces −z (Task 2 measurement). */
const VIEW_YAW = -90;
/** Cards wrap round within ±SPAN of the view: a portrait phone sees about ±10°, a wide screen more. */
const SPAN = 30;
const m4 = new THREE.Matrix4();

/** Picks one 512×256 card of the 2×2 atlas per instance (`card`: u0, v0, alpha). */
function atlasCards(mat: THREE.MeshBasicMaterial): void {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 card;\nvarying float vCardA;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vMapUv * 0.5 + card.xy;\nvCardA = card.z;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCardA;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vCardA;');
  };
}
const cardUv = (k: number): [number, number] => [(k % 2) * 0.5, 0.5 - Math.floor(k / 2) * 0.5];

/** Soft cloud cards at three depths below and beside the board, drifting slowly and wrapping round. */
function cloudBanks(effect: LifeEffect, seed: number): LifeLayer {
  const n = effect.count ?? 0;
  const r = rng(seed);
  const DEPTHS = [72, 100, 128];
  const SPEED = [0.6, 0.4, 0.25];
  const ALPHA = [0.9, 0.75, 0.55];
  const cards = Array.from({ length: n }, (_, i) => {
    const band = i % 3;
    return {
      band,
      yaw0: VIEW_YAW - SPAN + 2 * SPAN * r(),
      // From well below the board up to just over the horizon, where the far view sees them against blue.
      pitch: 8 - 78 * r(),
      size: 14 + 10 * r(),
      k: Math.floor(r() * 4),
      roll: -6 + 12 * r(),
    };
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  geo.setAttribute('card', attr);
  const mat = lifeMaterial();
  atlasCards(mat);
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
  mesh.count = n;
  mesh.frustumCulled = false;
  mesh.renderOrder = LIFE_RENDER_ORDER;
  mesh.visible = false;
  loadTex(ATLAS, (t) => {
    mat.map = t;
    mat.needsUpdate = true;
    mesh.visible = true;
  });
  let shown = 0;
  return {
    id: 'cloudBanks',
    object: mesh,
    update(now, _cam, yawDeg) {
      // Fixed to the landscape: the cards turn with the backdrop's sway.
      mesh.rotation.y = THREE.MathUtils.degToRad(yawDeg - SKY_ROT);
      shown = 0;
      cards.forEach((c, i) => {
        const travel = ((c.yaw0 - (VIEW_YAW - SPAN) + (SPEED[c.band]! * now) / 1000) % (2 * SPAN) + 2 * SPAN) % (2 * SPAN);
        const yaw = VIEW_YAW - SPAN + travel;
        const edge = Math.min(travel, 2 * SPAN - travel);
        const fade = Math.min(1, edge / 8);
        const a = ALPHA[c.band]! * fade * fade * (3 - 2 * fade);
        if (a > 0.05) shown++;
        const d = DEPTHS[c.band]!;
        const w = across(d, c.size);
        mesh.setMatrixAt(i, cardMatrix(m4, yaw, c.pitch, d, w, w / 2, c.roll));
        const [u0, v0] = cardUv(c.k);
        attr.setXYZ(i, u0, v0, a);
      });
      mesh.instanceMatrix.needsUpdate = true;
      attr.needsUpdate = true;
    },
    active: () => (mesh.visible ? shown : 0),
    dispose() {
      geo.dispose();
      mat.map?.dispose();
      mat.dispose();
    },
  };
}

/** A thin cloud veil drifting across the view, just behind the board, over 6 s. */
function veil(_effect: LifeEffect, seed: number): LifeLayer {
  const r = rng(seed);
  const geo = new THREE.PlaneGeometry(1, 1);
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
  geo.setAttribute('card', attr);
  const mat = lifeMaterial();
  atlasCards(mat);
  const mesh = new THREE.InstancedMesh(geo, mat, 1);
  mesh.frustumCulled = false;
  mesh.renderOrder = LIFE_RENDER_ORDER;
  mesh.visible = false;
  let ready = false;
  loadTex(ATLAS, (t) => {
    mat.map = t;
    mat.needsUpdate = true;
    ready = true;
  });
  const DUR = 6000;
  let start: number | null = null;
  let path = { y: 0, k: 0 };
  return {
    id: 'veil',
    object: mesh,
    trigger(now) {
      start = now;
      path = { y: VIEW.halfH * (0.1 + 0.4 * r()), k: Math.floor(r() * 4) };
    },
    update(now, cam) {
      const p = start === null ? 2 : (now - start) / DUR;
      mesh.visible = ready && p >= 0 && p <= 1;
      if (!mesh.visible) return;
      // Across the whole view, left to right, a card twice the view's width.
      const d = 66;
      const wDeg = 2.2 * VIEW.halfW + 10;
      const w = across(d, wDeg);
      const x = -(VIEW.halfW + wDeg / 2) + 2 * (VIEW.halfW + wDeg / 2) * p;
      mesh.setMatrixAt(0, viewCardMatrix(m4, viewBasis(cam), x, path.y, d, w, w / 2));
      const [u0, v0] = cardUv(path.k);
      attr.setXYZ(0, u0, v0, 0.6 * Math.sin(Math.PI * p));
      mesh.instanceMatrix.needsUpdate = true;
      attr.needsUpdate = true;
    },
    active: () => (mesh.visible ? 1 : 0),
    dispose() {
      geo.dispose();
      mat.map?.dispose();
      mat.dispose();
    },
  };
}

/** A V of 5–9 distant birds crossing the upper view, wings beating (two drawn frames). */
function birds(_effect: LifeEffect, seed: number): LifeLayer {
  const r = rng(seed);
  const MAX = 9;
  const tex = drawnTex(128, 64, (g) => {
    g.strokeStyle = '#2a3140';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // Frame 0: wings up. Frame 1: wings down.
    g.beginPath();
    g.moveTo(8, 18); g.quadraticCurveTo(22, 26, 32, 38); g.quadraticCurveTo(42, 26, 56, 18);
    g.stroke();
    g.beginPath();
    g.moveTo(72, 44); g.quadraticCurveTo(86, 30, 96, 34); g.quadraticCurveTo(106, 30, 120, 44);
    g.stroke();
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  const frame = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);
  geo.setAttribute('frame', frame);
  // A flock flying left is drawn mirrored, so both faces must show.
  const mat = lifeMaterial({ map: tex, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float frame;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2(vMapUv.x * 0.5 + frame * 0.5, vMapUv.y);');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.frustumCulled = false;
  mesh.renderOrder = LIFE_RENDER_ORDER;
  mesh.count = 0;
  const DUR = 16000;
  const lastCam = new THREE.Vector3(0, 20, 20);
  let flight: { start: number; n: number; basis: ReturnType<typeof viewBasis>; halfW: number; y: number; dir: number } | null = null;
  const D = 130;
  return {
    id: 'birds',
    object: mesh,
    trigger(now) {
      // The path is fixed in the world from where the camera looked when they set off.
      flight = { start: now, n: 5 + Math.floor(r() * 5), basis: viewBasis(lastCam), halfW: VIEW.halfW, y: VIEW.halfH * (0.45 + 0.35 * r()), dir: r() < 0.5 ? 1 : -1 };
    },
    update(now, cam) {
      lastCam.copy(cam);
      const p = flight ? (now - flight.start) / DUR : 2;
      if (!flight || p < 0 || p > 1 || !tex) {
        mesh.count = 0;
        return;
      }
      mesh.count = flight.n;
      const reach = flight.halfW + 8;
      const lead = flight.dir * (-reach + 2 * reach * p);
      for (let i = 0; i < flight.n; i++) {
        const rank = Math.ceil(i / 2);
        const side = i % 2 ? 1 : -1;
        const x = lead - flight.dir * rank * 1.3;
        const y = flight.y + side * rank * 0.7 + 0.25 * Math.sin(now / 900 + i);
        const w = across(D, 1.4);
        mesh.setMatrixAt(i, viewCardMatrix(m4, flight.basis, x, y, D, flight.dir * w, w / 2));
        frame.setX(i, Math.floor(now / 160 + i * 0.37) % 2);
      }
      mesh.instanceMatrix.needsUpdate = true;
      frame.needsUpdate = true;
    },
    active: () => mesh.count,
    dispose() {
      geo.dispose();
      tex?.dispose();
      mat.dispose();
    },
  };
}

/** A soft warm glow at the edge of the view nearest the sun (behind the camera), breathing at 0.15 Hz. */
function sunGlow(): LifeLayer {
  const tex = drawnTex(256, 256, (g) => {
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,244,222,1)');
    grad.addColorStop(0.35, 'rgba(255,236,205,0.45)');
    grad.addColorStop(1, 'rgba(255,230,200,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  });
  const mat = lifeMaterial({ map: tex, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = LIFE_RENDER_ORDER;
  mesh.matrixAutoUpdate = false;
  mesh.visible = !!tex;
  const s = CONFIG.look.light.sunPos;
  const sunYaw = (Math.atan2(s[2], s[0]) * 180) / Math.PI;
  return {
    id: 'sunGlow',
    object: mesh,
    update(now, cam) {
      const v = viewOf(cam);
      const side = yawDiff(sunYaw, v.yaw) < 0 ? -1 : 1;
      const d = 135;
      const w = across(d, 2.2 * VIEW.halfW);
      mesh.matrix.copy(viewCardMatrix(m4, viewBasis(cam), side * VIEW.halfW * 0.9, VIEW.halfH * 0.8, d, w, w));
      mat.opacity = 0.22 + 0.1 * Math.sin((2 * Math.PI * 0.15 * now) / 1000);
    },
    active: () => (mesh.visible ? 1 : 0),
    dispose() {
      mesh.geometry.dispose();
      tex?.dispose();
      mat.dispose();
    },
  };
}

registerLife('sky', 'cloudBanks', cloudBanks);
registerLife('sky', 'veil', veil);
registerLife('sky', 'birds', birds);
registerLife('sky', 'sunGlow', sunGlow);
