import * as THREE from 'three';

/** Life meshes draw after the plates (−10) and before anything on the board (0). */
export const LIFE_RENDER_ORDER = -5;

/** mulberry32: a small seeded random source for a layer's own variety. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const D2R = Math.PI / 180;

/** The camera always looks at the board's centre (the origin): its view yaw and pitch, in degrees. */
export function viewOf(camPos: THREE.Vector3): { yaw: number; pitch: number } {
  const l = camPos.length() || 1;
  return { yaw: Math.atan2(-camPos.z, -camPos.x) / D2R, pitch: Math.asin(-camPos.y / l) / D2R };
}

/** A unit direction at yaw (atan2(z, x)) and pitch, in degrees. */
export function dirAt(yawDeg: number, pitchDeg: number, out = new THREE.Vector3()): THREE.Vector3 {
  const y = yawDeg * D2R;
  const p = pitchDeg * D2R;
  return out.set(Math.cos(p) * Math.cos(y), Math.sin(p), Math.cos(p) * Math.sin(y));
}

/** Width of something `angleDeg` wide seen at `dist`. */
export const across = (dist: number, angleDeg: number): number => 2 * dist * Math.tan((angleDeg * D2R) / 2);

const dummy = new THREE.Object3D();
/** A card at a direction and distance from the frame's origin (the camera), facing it, `w` × `h`. */
export function cardMatrix(out: THREE.Matrix4, yawDeg: number, pitchDeg: number, dist: number, w: number, h: number, rollDeg = 0): THREE.Matrix4 {
  dirAt(yawDeg, pitchDeg, dummy.position).multiplyScalar(dist);
  dummy.up.set(0, 1, 0);
  dummy.lookAt(0, 0, 0);
  dummy.rotateZ(rollDeg * D2R);
  dummy.scale.set(w, h, 1);
  dummy.updateMatrix();
  return out.copy(dummy.matrix);
}

/** Shortest signed difference a − b in degrees, in (−180, 180]. */
export function yawDiff(a: number, b: number): number {
  return ((((a - b) % 360) + 540) % 360) - 180;
}

/** A see-through, unlit material that keeps the background's colours and never hides what is behind it in depth. */
export function lifeMaterial(opts: THREE.MeshBasicMaterialParameters = {}): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: true, toneMapped: false, fog: false, ...opts });
}

/** Loads a texture from under the site base; a failure leaves the layer without it (and quiet). */
export function loadTex(path: string, onLoad: (t: THREE.Texture) => void): void {
  if (typeof document === 'undefined') return;
  new THREE.TextureLoader().load(
    import.meta.env.BASE_URL + path,
    (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      onLoad(t);
    },
    undefined,
    () => {},
  );
}

/** A small drawn texture (no file), or null outside a browser. */
export function drawnTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * The camera's half field of view (degrees), set by the host every frame. On a portrait phone the
 * view is only about ±10° wide, so view-bound life places itself by these rather than by fixed angles.
 */
export const VIEW = { halfW: 10, halfH: 19 };

/** The camera's frame (it looks at the origin): forward, right and up. */
export function viewBasis(camPos: THREE.Vector3): { f: THREE.Vector3; r: THREE.Vector3; u: THREE.Vector3 } {
  const f = camPos.clone().negate().normalize();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(r, f).normalize();
  return { f, r, u };
}

const vd = new THREE.Vector3();
/** A card `xDeg` right of and `yDeg` above the view's centre (screen angles), at `dist`, facing the camera. */
export function viewCardMatrix(
  out: THREE.Matrix4,
  b: { f: THREE.Vector3; r: THREE.Vector3; u: THREE.Vector3 },
  xDeg: number,
  yDeg: number,
  dist: number,
  w: number,
  h: number,
  rollDeg = 0,
): THREE.Matrix4 {
  vd.copy(b.f)
    .addScaledVector(b.r, Math.tan((xDeg * Math.PI) / 180))
    .addScaledVector(b.u, Math.tan((yDeg * Math.PI) / 180))
    .normalize();
  const yaw = (Math.atan2(vd.z, vd.x) * 180) / Math.PI;
  const pitch = (Math.asin(vd.y) * 180) / Math.PI;
  return cardMatrix(out, yaw, pitch, dist, w, h, rollDeg);
}

/**
 * The far plate on screen, for life that works on the photo itself (the mountain's swaying plants).
 * The renderer sets it when plates arrive and clears it when they go.
 */
export const PLATE_HOOK: { far: { setSway(amp: number, nowMs: number): void; width: number } | null } = { far: null };
