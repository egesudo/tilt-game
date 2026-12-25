import * as THREE from 'three';
import { equirectDir } from '../plate';
import { registerLife, type LifeLayer } from './layer';
import type { LifeEffect } from './life';
import { across, drawnTex, LIFE_RENDER_ORDER, lifeMaterial, rng, VIEW, viewBasis, viewCardMatrix } from './common';

const m4 = new THREE.Matrix4();
const dot = (): THREE.CanvasTexture | null =>
  drawnTex(32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
  });

/** The brightest stars on the plates twinkle, each at its own rate (0.3–1.2 Hz). */
function twinkle(effect: LifeEffect, seed: number): LifeLayer {
  const r = rng(seed);
  // The farthest life of all: behind the planet and the asteroids, just in front of the plates.
  const D = 139.5;
  const geo = new THREE.BufferGeometry();
  const tex = dot();
  const mat = new THREE.PointsMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, size: across(D, 0.32) });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = LIFE_RENDER_ORDER;
  let stars: { b: number; f: number; ph: number }[] = [];
  let col = new Float32Array(0);
  if (typeof fetch !== 'undefined' && typeof document !== 'undefined') {
    fetch(import.meta.env.BASE_URL + 'assets/places/space/stars.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((list: number[][]) => {
        // The brightest first: the low tier keeps half.
        const keep = [...list].sort((a, b) => b[2]! - a[2]!).slice(0, effect.count ?? list.length);
        const pos = new Float32Array(keep.length * 3);
        keep.forEach(([u, v], i) => {
          const d = equirectDir(u!, v!);
          pos.set([d[0] * D, d[1] * D, d[2] * D], i * 3);
        });
        col = new Float32Array(keep.length * 4);
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
        stars = keep.map(([, , b]) => ({ b: b!, f: 0.3 + 0.9 * r(), ph: r() * Math.PI * 2 }));
      })
      .catch(() => {});
  }
  return {
    id: 'twinkle',
    object: pts,
    update(now, _cam, yawDeg) {
      // Stars sit in the panorama's own frame, which turns by the place's yaw.
      pts.rotation.y = THREE.MathUtils.degToRad(yawDeg);
      if (!stars.length) return;
      stars.forEach((s, i) => {
        const w = 0.5 + 0.5 * Math.sin(now * 0.001 * 2 * Math.PI * s.f + s.ph);
        col.set([0.85, 0.9, 1, s.b * 0.85 * w * w], i * 4);
      });
      geo.attributes.color!.needsUpdate = true;
    },
    active: () => stars.length,
    dispose() {
      geo.dispose();
      tex?.dispose();
      mat.dispose();
    },
  };
}

/** A shooting star: a 0.6–1.0 s streak whose tail thins away. */
function meteor(_effect: LifeEffect, seed: number): LifeLayer {
  const r = rng(seed);
  const tex = drawnTex(256, 16, (g) => {
    // Head at the right, a tapering tail to the left.
    const gr = g.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, 'rgba(180,200,255,0)');
    gr.addColorStop(0.8, 'rgba(220,230,255,0.7)');
    gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, 8);
    g.lineTo(250, 3);
    g.quadraticCurveTo(258, 8, 250, 13);
    g.closePath();
    g.fill();
  });
  const mat = lifeMaterial({ map: tex, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = LIFE_RENDER_ORDER;
  mesh.visible = false;
  const D = 132;
  const lastCam = new THREE.Vector3(0, 20, 20);
  let streak: { start: number; dur: number; basis: ReturnType<typeof viewBasis>; x: number; y: number; dx: number; dy: number; len: number } | null = null;
  return {
    id: 'meteor',
    object: mesh,
    trigger(now) {
      const ang = ((-25 - 30 * r()) * Math.PI) / 180;
      const dir = r() < 0.5 ? 1 : -1;
      // Sized to the view (a phone sees about ±10° across): it crosses a third to a half of it.
      const travel = VIEW.halfW * (0.6 + 0.4 * r());
      streak = {
        start: now,
        dur: 600 + 400 * r(),
        basis: viewBasis(lastCam),
        x: (r() - 0.5) * 1.0 * VIEW.halfW - (dir * VIEW.halfW * 0.3),
        y: VIEW.halfH * (0.3 + 0.55 * r()),
        dx: dir * Math.cos(ang) * travel,
        dy: Math.sin(ang) * travel,
        len: VIEW.halfW * (0.35 + 0.25 * r()),
      };
    },
    update(now, cam) {
      lastCam.copy(cam);
      const p = streak ? (now - streak.start) / streak.dur : 2;
      mesh.visible = !!streak && !!tex && p >= 0 && p <= 1;
      if (!streak || !mesh.visible) {
        if (streak && p > 1) streak = null;
        return;
      }
      // The tail grows, then drains into the head; the head moves on.
      const hx = streak.x + streak.dx * p;
      const hy = streak.y + streak.dy * p;
      const len = streak.len * Math.sin(Math.PI * Math.min(1, p * 1.2));
      const ux = streak.dx / Math.hypot(streak.dx, streak.dy);
      const uy = streak.dy / Math.hypot(streak.dx, streak.dy);
      const roll = (Math.atan2(uy, ux) * 180) / Math.PI;
      const w = across(D, Math.max(0.1, len));
      mesh.matrix.copy(viewCardMatrix(m4, streak.basis, hx - (ux * len) / 2, hy - (uy * len) / 2, D, w, across(D, 0.22), roll));
      mat.opacity = Math.min(1, (1 - p) * 4);
    },
    active: () => (mesh.visible ? 1 : 0),
    dispose() {
      mesh.geometry.dispose();
      tex?.dispose();
      mat.dispose();
    },
  };
}

/** Banded, mottled planet surface (drawn, no file): value noise over latitude bands. */
function planetTexture(seed: number): THREE.CanvasTexture | null {
  const r = rng(seed);
  const W = 256;
  const H = 128;
  const grid = Array.from({ length: 9 * 17 }, () => r());
  const noise = (x: number, y: number) => {
    const gx = (x / W) * 16;
    const gy = (y / H) * 8;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = gx - ix;
    const fy = gy - iy;
    const at = (i: number, j: number) => grid[Math.min(8, j) * 17 + (i % 16)]!;
    const s = (t: number) => t * t * (3 - 2 * t);
    const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * s(fx);
    const b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * s(fx);
    return a + (b - a) * s(fy);
  };
  return drawnTex(W, H, (g) => {
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const band = 0.5 + 0.5 * Math.sin((y / H) * Math.PI * 7 + noise(x, y) * 3);
        const n = noise(x * 2.3, y * 2.3);
        const t = 0.55 * band + 0.45 * n;
        const i = (y * W + x) * 4;
        // Cool slate with warm bands, to sit in a blue star field.
        img.data[i] = 120 + 95 * t;
        img.data[i + 1] = 118 + 70 * t;
        img.data[i + 2] = 128 + 40 * t;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

/** A planet in the view's upper corner, turning once in 240 s, lit from one side (a soft terminator). */
function planet(_effect: LifeEffect, seed: number): LifeLayer {
  const tex = planetTexture(seed);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false });
  // Day and night: a fixed light from the left in the planet's own view (about half lit), with a soft edge.
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vViewN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvViewN = normalize(normalMatrix * normal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vViewN;')
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>\nfloat day = smoothstep(-0.08, 0.3, dot(normalize(vViewN), normalize(vec3(-0.92, 0.3, -0.05))));\ndiffuseColor.rgb *= day;',
      );
  };
  const geo = new THREE.SphereGeometry(0.5, 48, 24);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = LIFE_RENDER_ORDER;
  mesh.visible = !!tex;
  const D = 125;
  return {
    id: 'planet',
    object: mesh,
    update(now, cam) {
      const size = across(D, Math.max(3, VIEW.halfW * 0.36));
      viewCardMatrix(m4, viewBasis(cam), VIEW.halfW * 0.62, VIEW.halfH * 0.74, D, 1, 1).decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.scale.setScalar(size);
      mesh.rotateY((2 * Math.PI * (now / 240000)) % (2 * Math.PI));
    },
    active: () => (mesh.visible ? 1 : 0),
    dispose() {
      geo.dispose();
      tex?.dispose();
      mat.dispose();
    },
  };
}

/** A few low-poly rocks drifting very slowly across the view, tumbling. */
function asteroids(effect: LifeEffect, seed: number): LifeLayer {
  const n = effect.count ?? 0;
  const r = rng(seed);
  const geo = new THREE.DodecahedronGeometry(0.5, 0);
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const k = 0.7 + 0.5 * r();
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a847c, roughness: 1, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
  mesh.count = n;
  mesh.frustumCulled = false;
  mesh.renderOrder = LIFE_RENDER_ORDER;
  const rocks = Array.from({ length: n }, () => ({
    x0: r(),
    y: (r() * 2 - 1) * 0.9,
    size: 0.5 + 0.9 * r(),
    speed: (0.08 + 0.12 * r()) * (r() < 0.5 ? 1 : -1),
    spin: new THREE.Vector3(r(), r(), r()).normalize(),
    rate: 0.05 + 0.15 * r(),
    d: 70 + 60 * r(),
  }));
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const qq = new THREE.Quaternion();
  return {
    id: 'asteroids',
    object: mesh,
    update(now, cam) {
      const b = viewBasis(cam);
      const span = 2 * (VIEW.halfW + 4);
      rocks.forEach((k, i) => {
        const x = (((k.x0 * span + (k.speed * now) / 1000) % span) + span) % span - span / 2;
        viewCardMatrix(m4, b, x, k.y * VIEW.halfH, k.d, 1, 1).decompose(pos, qq, sc);
        q.setFromAxisAngle(k.spin, (now / 1000) * k.rate);
        m4.compose(pos, q, sc.setScalar(across(k.d, k.size)));
        mesh.setMatrixAt(i, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    active: () => mesh.count,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

registerLife('space', 'twinkle', twinkle);
registerLife('space', 'meteor', meteor);
registerLife('space', 'planet', planet);
registerLife('space', 'asteroids', asteroids);
