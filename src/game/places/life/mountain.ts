import * as THREE from 'three';
import { panoYawDeg, platePixelDir, type PlateView } from '../plate';
import PLATE_VIEWS from '../plate-views.json';
import { PLACE_SCENES } from '../scenes';
import PATHS from './mountain-paths.json';
import { registerLife, type LifeLayer } from './layer';
import type { LifeEffect } from './life';
import { across, cardMatrix, drawnTex, LIFE_RENDER_ORDER, lifeMaterial, PLATE_HOOK, rng, VIEW, viewBasis, viewCardMatrix } from './common';

const ROT = PLACE_SCENES.mountain!.rotationDeg;
/** The far view in the panorama's own frame: rock paths are pixels of the far plate. */
const FAR: PlateView = { ...(PLATE_VIEWS.far as PlateView), yawDeg: panoYawDeg(PLATE_VIEWS.far.yawDeg, ROT) };
const DEG_PER_PX = FAR.hFovDeg / PATHS.plate.w;
const m4 = new THREE.Matrix4();

/** A far-plate pixel as a point `dist` from the camera, in the panorama's frame. */
function pixelAt(px: number, py: number, dist: number, out: THREE.Vector3): THREE.Vector3 {
  const d = platePixelDir(FAR, px, py, PATHS.plate.w, PATHS.plate.h);
  return out.set(d[0], d[1], d[2]).multiplyScalar(dist);
}

/** A rock bouncing down one of the hand-placed paths, a puff of dust at every landing. */
function rocks(_effect: LifeEffect, seed: number): LifeLayer {
  const r = rng(seed);
  const D = 125;
  const group = new THREE.Group();
  group.renderOrder = LIFE_RENDER_ORDER;
  // An irregular stone: a low icosahedron with its corners pushed in and out.
  const rockGeo = new THREE.IcosahedronGeometry(0.5, 0);
  const rp = rockGeo.attributes.position!;
  for (let i = 0; i < rp.count; i++) {
    const k = 0.75 + 0.45 * rng(seed + i * 31)();
    rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k * 0.8, rp.getZ(i) * k);
  }
  rockGeo.computeVertexNormals();
  // Weathered sandstone in evening light, muted like the cliffs in the photo.
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7e6a54, roughness: 1, flatShading: true });
  const rock = new THREE.Mesh(rockGeo, rockMat);
  rock.renderOrder = LIFE_RENDER_ORDER;
  rock.visible = false;
  const MAXD = 60;
  const dustGeo = new THREE.BufferGeometry();
  const dPos = new Float32Array(MAXD * 3);
  const dCol = new Float32Array(MAXD * 4);
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dCol, 4));
  const dot = drawnTex(32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
  });
  const dustMat = new THREE.PointsMaterial({ map: dot, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, size: 1 });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  dust.renderOrder = LIFE_RENDER_ORDER;
  group.add(rock, dust);
  type Puff = { x: number; y: number; vx: number; vy: number; born: number };
  const puffs: Puff[] = [];
  let fall: { start: number; path: (typeof PATHS.paths)[number]; seg: number[]; landed: number } | null = null;
  const v = new THREE.Vector3();
  const segMs = (a: number[], b: number[]) => 260 + Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) * 3;
  return {
    id: 'rocks',
    object: group,
    trigger(now) {
      if (fall) return;
      const path = PATHS.paths[Math.floor(r() * PATHS.paths.length)]!;
      const seg = path.points.slice(1).map((b, i) => segMs(path.points[i]!, b));
      fall = { start: now, path, seg, landed: 0 };
      const w = across(D, path.size * DEG_PER_PX);
      rock.scale.setScalar(w);
      dustMat.size = w * 2.2;
    },
    update(now, _cam, yawDeg) {
      group.rotation.y = THREE.MathUtils.degToRad(yawDeg);
      if (fall) {
        let t = now - fall.start;
        let i = 0;
        while (i < fall.seg.length && t > fall.seg[i]!) t -= fall.seg[i++]!;
        // Each segment ending is a landing: a puff of 6–10 grains.
        while (fall.landed < i) {
          const [lx, ly] = fall.path.points[++fall.landed]!;
          const n = 6 + Math.floor(r() * 5);
          for (let k = 0; k < n && puffs.length < MAXD; k++) {
            puffs.push({ x: lx!, y: ly!, vx: (r() - 0.5) * fall.path.size * 4, vy: -r() * fall.path.size * 2.5, born: now });
          }
        }
        if (i >= fall.seg.length) {
          fall = null;
          rock.visible = false;
        } else {
          const a = fall.path.points[i]!;
          const b = fall.path.points[i + 1]!;
          const s = t / fall.seg[i]!;
          const hop = 0.16 * Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) * 4 * s * (1 - s);
          pixelAt(a[0]! + (b[0]! - a[0]!) * s, a[1]! + (b[1]! - a[1]!) * s - hop, D, rock.position);
          rock.rotation.set(now / 140, now / 190, 0);
          rock.visible = true;
        }
      }
      // Dust: drifts out and up a little, then fades within 0.8 s.
      for (let k = puffs.length - 1; k >= 0; k--) if (now - puffs[k]!.born > 800) puffs.splice(k, 1);
      puffs.forEach((p, k) => {
        const age = (now - p.born) / 800;
        pixelAt(p.x + p.vx * age, p.y + p.vy * age, D + 0.5, v);
        dPos.set([v.x, v.y, v.z], k * 3);
        dCol.set([0.85, 0.78, 0.66, 0.45 * (1 - age)], k * 4);
      });
      dustGeo.setDrawRange(0, puffs.length);
      dustGeo.attributes.position!.needsUpdate = true;
      dustGeo.attributes.color!.needsUpdate = true;
    },
    active: () => (fall ? 1 : 0) + puffs.length,
    dispose() {
      rockGeo.dispose();
      rockMat.dispose();
      dustGeo.dispose();
      dot?.dispose();
      dustMat.dispose();
    },
  };
}

/** An eagle gliding one wide circle (12–20 s) high in the view, banking as it turns. */
function eagle(_effect: LifeEffect, seed: number): LifeLayer {
  const r = rng(seed);
  const tex = drawnTex(128, 48, (g) => {
    g.fillStyle = '#2b241f';
    g.beginPath();
    g.moveTo(64, 20);
    g.quadraticCurveTo(40, 8, 4, 16);
    g.quadraticCurveTo(30, 18, 52, 28);
    g.lineTo(58, 40);
    g.lineTo(70, 40);
    g.lineTo(76, 28);
    g.quadraticCurveTo(98, 18, 124, 16);
    g.quadraticCurveTo(88, 8, 64, 20);
    g.fill();
  });
  const mat = lifeMaterial({ map: tex, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = LIFE_RENDER_ORDER;
  mesh.visible = false;
  const D = 120;
  const lastCam = new THREE.Vector3(0, 20, 20);
  let flight: { start: number; dur: number; basis: ReturnType<typeof viewBasis>; cx: number; cy: number; rx: number; ry: number; turns: number; a0: number; dir: number } | null = null;
  return {
    id: 'eagle',
    object: mesh,
    trigger(now) {
      flight = {
        start: now,
        dur: 12000 + 8000 * r(),
        basis: viewBasis(lastCam),
        cx: (r() - 0.5) * 0.6 * VIEW.halfW,
        cy: VIEW.halfH * (0.35 + 0.25 * r()),
        rx: VIEW.halfW * 0.75,
        ry: VIEW.halfH * 0.2,
        turns: 1 + 0.4 * r(),
        a0: r() * Math.PI * 2,
        dir: r() < 0.5 ? 1 : -1,
      };
    },
    update(now, cam) {
      lastCam.copy(cam);
      const p = flight ? (now - flight.start) / flight.dur : 2;
      mesh.visible = !!flight && !!tex && p >= 0 && p <= 1;
      if (!flight || !mesh.visible) {
        if (flight && p > 1) flight = null;
        return;
      }
      const a = flight.a0 + flight.dir * 2 * Math.PI * flight.turns * p;
      const x = flight.cx + flight.rx * Math.cos(a);
      const y = flight.cy + flight.ry * Math.sin(a);
      // Nearer (larger) on the lower half of the circle; facing where it flies; banking into the turn.
      const near = 0.5 - 0.5 * Math.sin(a);
      const w = across(D, 2 + 1.2 * near);
      const heading = -Math.sin(a) * flight.dir;
      mesh.matrix.copy(viewCardMatrix(m4, flight.basis, x, y, D, (heading < 0 ? -1 : 1) * w, (w * 48) / 128, 14 * Math.cos(a) * flight.dir));
      mat.opacity = Math.min(1, p * 8, (1 - p) * 8);
    },
    active: () => (mesh.visible ? 1 : 0),
    dispose() {
      mesh.geometry.dispose();
      tex?.dispose();
      mat.dispose();
    },
  };
}

/** Plants in the far photo sway in the wind: at most 1.5 px, 0.4 Hz, on green-dominant pixels. */
function sway(): LifeLayer {
  const object = new THREE.Group();
  return {
    id: 'sway',
    object,
    update(now) {
      const f = PLATE_HOOK.far;
      if (f) f.setSway(1.5 / f.width, now);
    },
    active: () => (PLATE_HOOK.far ? 1 : 0),
    dispose() {
      PLATE_HOOK.far?.setSway(0, 0);
    },
  };
}

/** Soft cloud shadows sliding slowly over the slopes (multiplied over the photo). */
function cloudShadows(effect: LifeEffect, seed: number): LifeLayer {
  const n = effect.count ?? 0;
  const r = rng(seed);
  const SPAN = 30;
  const tex = drawnTex(128, 64, (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 128, 64);
    const gr = g.createRadialGradient(64, 32, 0, 64, 32, 32);
    gr.addColorStop(0, 'rgb(150,152,160)');
    gr.addColorStop(0.55, 'rgb(196,198,204)');
    gr.addColorStop(1, 'rgb(255,255,255)');
    g.setTransform(2, 0, 0, 1, -64, 0);
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 64);
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  const strength = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geo.setAttribute('strength', strength);
  // three multiplies only with premultiplied alpha (dst × src); otherwise it falls back to normal blending.
  const mat = lifeMaterial({ map: tex, blending: THREE.MultiplyBlending, premultipliedAlpha: true });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float strength;\nvarying float vStrength;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvStrength = strength;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vStrength;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(vec3(1.0), diffuseColor.rgb, vStrength);\ndiffuseColor.a = 1.0;');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
  mesh.count = tex ? n : 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = LIFE_RENDER_ORDER;
  const blobs = Array.from({ length: n }, () => ({ yaw0: -90 - SPAN + 2 * SPAN * r(), pitch: -4 - 52 * r(), size: 18 + 10 * r(), speed: 0.2 + 0.1 * r() }));
  return {
    id: 'cloudShadows',
    object: mesh,
    update(now, _cam, yawDeg) {
      mesh.rotation.y = THREE.MathUtils.degToRad(yawDeg - ROT);
      blobs.forEach((b, i) => {
        const travel = (((b.yaw0 + 90 + SPAN + (b.speed * now) / 1000) % (2 * SPAN)) + 2 * SPAN) % (2 * SPAN);
        const edge = Math.min(travel, 2 * SPAN - travel);
        const fade = Math.min(1, edge / 8);
        const d = 130;
        const w = across(d, b.size);
        mesh.setMatrixAt(i, cardMatrix(m4, -90 - SPAN + travel, b.pitch, d, w, w * 0.45));
        strength.setX(i, 0.75 * fade * fade * (3 - 2 * fade));
      });
      mesh.instanceMatrix.needsUpdate = true;
      strength.needsUpdate = true;
    },
    active: () => mesh.count,
    dispose() {
      geo.dispose();
      tex?.dispose();
      mat.dispose();
    },
  };
}

registerLife('mountain', 'rocks', rocks);
registerLife('mountain', 'eagle', eagle);
registerLife('mountain', 'sway', sway);
registerLife('mountain', 'cloudShadows', cloudShadows);
