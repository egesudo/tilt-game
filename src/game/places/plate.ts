/**
 * Backplate geometry (Plan 7a). Pure math, no imports: the asset script imports this file directly
 * (node --experimental-strip-types), so it may use type syntax only.
 *
 * A plate is a flat (gnomonic) picture of part of a place, cut sharp from the 16k source for the
 * directions the camera actually looks in. Directions are world-space unit vectors.
 */
export type Dir = [number, number, number];

/** A plate's view in world space, before the place's own turn about the vertical. */
export interface PlateView {
  yawDeg: number;
  pitchDeg: number;
  hFovDeg: number;
  vFovDeg: number;
}

const RAD = Math.PI / 180;

/** The panorama coordinate three samples for a direction (its equirectUv): u along the horizon, v up. */
export function equirectUv(d: Dir): [number, number] {
  const y = Math.max(-1, Math.min(1, d[1]));
  return [Math.atan2(d[2], d[0]) / (2 * Math.PI) + 0.5, Math.asin(y) / Math.PI + 0.5];
}

/** The direction a panorama coordinate shows; the inverse of `equirectUv`. */
export function equirectDir(u: number, v: number): Dir {
  const lon = (u - 0.5) * 2 * Math.PI;
  const lat = (v - 0.5) * Math.PI;
  return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
}

function norm(a: Dir): Dir {
  const n = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / n, a[1] / n, a[2] / n];
}

function cross(a: Dir, b: Dir): Dir {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: Dir, b: Dir): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** The plate's axes and its half extents on the unit-distance picture plane. Yaw follows `equirectUv`'s u. */
export function plateFrame(v: PlateView): { forward: Dir; right: Dir; up: Dir; halfW: number; halfH: number } {
  const y = v.yawDeg * RAD;
  const p = v.pitchDeg * RAD;
  const forward: Dir = [Math.cos(p) * Math.cos(y), Math.sin(p), Math.cos(p) * Math.sin(y)];
  // Straight up or down has no horizon: take the yaw's own horizontal as the plate's up instead.
  const ref: Dir = Math.abs(v.pitchDeg) > 89.9 ? [Math.cos(y), 0, Math.sin(y)] : [0, 1, 0];
  const right = norm(cross(forward, ref));
  const up = cross(right, forward);
  return { forward, right, up, halfW: Math.tan((v.hFovDeg / 2) * RAD), halfH: Math.tan((v.vFovDeg / 2) * RAD) };
}

/** The direction seen at pixel (px, py) of a w×h plate (py down; px = w/2, py = h/2 is the centre). */
export function platePixelDir(v: PlateView, px: number, py: number, w: number, h: number): Dir {
  const f = plateFrame(v);
  const sx = ((2 * px) / w - 1) * f.halfW;
  const sy = (1 - (2 * py) / h) * f.halfH;
  return norm([
    f.forward[0] + sx * f.right[0] + sy * f.up[0],
    f.forward[1] + sx * f.right[1] + sy * f.up[1],
    f.forward[2] + sx * f.right[2] + sy * f.up[2],
  ]);
}

/** The smallest plate (centred on the directions' angular extent) that holds every direction `marginDeg` inside. */
export function fitView(dirs: Dir[], marginDeg: number): PlateView {
  const mean = norm(dirs.reduce<Dir>((a, d) => [a[0] + d[0], a[1] + d[1], a[2] + d[2]], [0, 0, 0]));
  let view: PlateView = {
    yawDeg: Math.atan2(mean[2], mean[0]) / RAD,
    pitchDeg: Math.asin(Math.max(-1, Math.min(1, mean[1]))) / RAD,
    hFovDeg: 0,
    vFovDeg: 0,
  };
  const extent = (v: PlateView) => {
    const f = plateFrame({ ...v, hFovDeg: 90, vFovDeg: 90 });
    const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const d of dirs) {
      const z = dot(d, f.forward);
      if (z <= 0) throw new Error('fitView: directions span more than a hemisphere');
      const ax = Math.atan(dot(d, f.right) / z) / RAD;
      const ay = Math.atan(dot(d, f.up) / z) / RAD;
      e.x0 = Math.min(e.x0, ax);
      e.x1 = Math.max(e.x1, ax);
      e.y0 = Math.min(e.y0, ay);
      e.y1 = Math.max(e.y1, ay);
    }
    return e;
  };
  // Recentre a few times: each pass moves the centre towards the middle of the angular extent
  // (right is the way yaw grows; a yaw step is only roughly a plate angle away from the horizon).
  for (let pass = 0; pass < 12; pass++) {
    const e = extent(view);
    const k = Math.max(0.2, Math.cos(view.pitchDeg * RAD));
    view = { ...view, yawDeg: view.yawDeg + (e.x0 + e.x1) / 2 / k, pitchDeg: view.pitchDeg + (e.y0 + e.y1) / 2 };
  }
  const ext = extent(view);
  return {
    ...view,
    hFovDeg: 2 * (Math.max(-ext.x0, ext.x1) + marginDeg),
    vFovDeg: 2 * (Math.max(-ext.y0, ext.y1) + marginDeg),
  };
}

/**
 * The panorama yaw shown at a world yaw when the background is turned by `turnDeg` (three's
 * `backgroundRotation.y`). Measured in three r188: looking at −z (world yaw −90°) with a turn of
 * +90° shows the panorama's yaw 0°.
 */
export function panoYawDeg(worldYawDeg: number, turnDeg: number): number {
  return worldYawDeg + turnDeg;
}
