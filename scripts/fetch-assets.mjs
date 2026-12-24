// Downloads the CC0 images the game uses and converts them to WebP under public/assets/.
// Run with `npm run assets`. The list of shipped files and their sources is src/game/look/assets.ts.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

const ROOT = join(import.meta.dirname, '..', 'public');
const PH = 'https://dl.polyhaven.org/file/ph-assets';

/** [output path under public/, source url, width, webp quality, greyscale] */
const JOBS = [];
for (const [res, w] of [['2k', 2048], ['1k', 1024]]) {
  JOBS.push(
    [`assets/wood/ash_diff_${res}.webp`, `${PH}/Textures/jpg/2k/ash_veneer/ash_veneer_diff_2k.jpg`, w, 80, false],
    [`assets/wood/ash_nor_${res}.webp`, `${PH}/Textures/jpg/2k/ash_veneer/ash_veneer_nor_gl_2k.jpg`, w, 85, false],
    [`assets/wood/ash_rough_${res}.webp`, `${PH}/Textures/jpg/1k/ash_veneer/ash_veneer_rough_1k.jpg`, w / 2, 80, true],
  );
}

/**
 * The sky place: a real sky photo (upper half kept) over a cloud sea built from that photo's own clouds,
 * laid as several turned and scaled copies on a flat layer below the board (lower half).
 */
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.max(0, Math.min(1, x));
// Cloud whiteness and brightness of the real sky photo at a direction (azimuth phi, zenith angle zeta).
function sample(data, W, phi, zeta) {
  const H = W / 2;
  const u = (((phi / (2 * Math.PI)) % 1) + 1) % 1;
  const v = Math.min(0.499, zeta / Math.PI);
  const s = (Math.floor(v * H) * W + Math.floor(u * W)) * 3;
  const r = data[s], g = data[s + 1], b = data[s + 2];
  const lum = (r + g + b) / 3, sat = Math.max(r, g, b) - Math.min(r, g, b);
  const m0 = clamp((lum - 140) / 90) * clamp(1 - sat / 100);
  return [m0 * m0 * (3 - 2 * m0), lum];
}
// Several copies of the photo's clouds laid on one flat layer below, turned and scaled, so it is densely covered.
const COPIES = [[1, 0, 0, 0], [0.7, 1.9, 0.6, -0.3], [1.4, 3.7, -0.5, 0.8], [0.55, 5.1, 1.1, 1.3], [1.15, 2.6, -1.2, -0.9]];
function cloudSea(data, W) {
  const H = W / 2;
  const o = Buffer.from(data);
for (let y = H / 2; y < H; y++) {
  const elev = ((y + 0.5) / H - 0.5) * Math.PI; // below the horizon
  const d = (y - H / 2 + 1) / (H / 2);
  const r = 1 / Math.tan(elev);
  for (let x = 0; x < W; x++) {
    const phi = ((x + 0.5) / W) * 2 * Math.PI;
    const px = r * Math.cos(phi), pz = r * Math.sin(phi);
    let m = 0, lum = 200;
    for (const [sc, rot, ox, oz] of COPIES) {
      const qx = (px * Math.cos(rot) - pz * Math.sin(rot)) * sc + ox;
      const qz = (px * Math.sin(rot) + pz * Math.cos(rot)) * sc + oz;
      const [mk, lk] = sample(data, W, Math.atan2(qz, qx), Math.atan(Math.hypot(qx, qz)));
      if (mk > m) { m = mk; lum = lk; }
    }
    const tex = 0.84 + 0.16 * (lum / 255);
    const G = [176, 191, 216], C = [253, 253, 254];
    const haze = Math.pow(1 - d, 5);
    const hz = [230, 237, 246];
    const i = (y * W + x) * 3;
    for (let j = 0; j < 3; j++) o[i + j] = Math.round(mix(mix(G[j], C[j], m) * (m > 0.1 ? tex : 1), hz[j], haze));
  }
}
  // Soften the photo's grey horizon band into the same haze, so sky and sea meet without a seam.
  const band = Math.round(H * 0.05);
  for (let y = H / 2 - band; y < H / 2; y++) {
    const t = Math.pow((y - (H / 2 - band)) / band, 2);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const hz = [230, 237, 246];
      for (let j = 0; j < 3; j++) o[i + j] = Math.round(mix(o[i + j], hz[j], t));
    }
  }
  return o;
}

/** No change: a real mountain-top panorama, ground and all. */
const asIs = (data) => data;

/**
 * Deep space from a real night-sky photo: every direction takes stars from above 20° in the photo (no
 * ground, no glow at the horizon); the lower half is turned half a circle so the Milky Way does not
 * mirror itself, and the two halves cross-fade at the equator. Sky glow is pulled down to near black.
 */
function deepSpace(data, W) {
  const H = W / 2;
  const o = Buffer.alloc(data.length);
  const px = (u, e) => {
    const x = Math.floor((((u % 1) + 1) % 1) * W);
    const y = Math.min(H - 1, Math.max(0, Math.floor((0.5 - e / 180) * H)));
    return (y * W + x) * 3;
  };
  const srcElev = (e) => 20 + (Math.abs(e) / 90) * 70;
  for (let y = 0; y < H; y++) {
    const e = 90 - ((y + 0.5) / H) * 180;
    const fade = Math.min(1, Math.abs(e) / 6);
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      const a = px(e >= 0 ? u : u + 0.5, srcElev(e));
      const b = px(e >= 0 ? u + 0.5 : u, srcElev(e));
      const i = (y * W + x) * 3;
      for (let j = 0; j < 3; j++) {
        const c = data[a + j] * (0.5 + 0.5 * fade) + data[b + j] * (0.5 - 0.5 * fade);
        o[i + j] = Math.round(Math.min(255, Math.max(0, c - 72) * 2.8 * [0.9, 0.95, 1.1][j]));
      }
    }
  }
  return o;
}

/** [place folder, unused, horizontal centre (0..1) of the picker picture] */
const THUMBS = [['places/sky', 0, 0.42], ['places/mountain', 0, 0.42], ['places/space', 0, 0.62]];

const PLACE_JOBS = [
  // [output, source url, width, quality, build]
  ...[['4k', 4096], ['2k', 2048]].map(([res, w]) => [
    `assets/places/sky/sky_${res}.webp`,
    `${PH}/HDRIs/extra/Tonemapped%20JPG/kloofendal_48d_partly_cloudy_puresky.jpg`,
    w,
    80,
    cloudSea,
  ]),
  ...[['4k', 4096], ['2k', 2048]].map(([res, w]) => [
    `assets/places/mountain/mountain_${res}.webp`,
    `${PH}/HDRIs/extra/Tonemapped%20JPG/kiara_8_sunset.jpg`,
    w,
    78,
    asIs,
  ]),
  ...[['4k', 4096], ['2k', 2048]].map(([res, w]) => [
    `assets/places/space/space_${res}.webp`,
    `${PH}/HDRIs/extra/Tonemapped%20JPG/rogland_clear_night.jpg`,
    w,
    72,
    deepSpace,
  ]),
];

const cache = new Map();
async function fetchBytes(url) {
  if (!cache.has(url)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    cache.set(url, Buffer.from(await r.arrayBuffer()));
  }
  return cache.get(url);
}

const only = process.argv[2];
for (const [out, url, width, quality, grey] of JOBS) {
  if (only && !out.includes(only)) continue;
  let img = sharp(await fetchBytes(url)).resize(width, width);
  if (grey) img = img.greyscale();
  const buf = await img.webp({ quality }).toBuffer();
  await mkdir(dirname(join(ROOT, out)), { recursive: true });
  await writeFile(join(ROOT, out), buf);
  console.log(out, (buf.length / 1024).toFixed(0), 'KB');
}
for (const [out, url, width, quality, build] of PLACE_JOBS) {
  if (only && !out.includes(only)) continue;
  const raw = await sharp(await fetchBytes(url)).resize(width, width / 2).removeAlpha().raw().toBuffer();
  const buf = await sharp(build(raw, width), { raw: { width, height: width / 2, channels: 3 } }).webp({ quality }).toBuffer();
  await mkdir(dirname(join(ROOT, out)), { recursive: true });
  await writeFile(join(ROOT, out), buf);
  console.log(out, (buf.length / 1024).toFixed(0), 'KB');
  if (width === 4096) {
    // The picker's picture: a band around the horizon, the view the level intro shows.
    const [, , thumbU] = THUMBS.find(([p]) => out.includes(p));
    const thumb = await sharp(build(raw, width), { raw: { width, height: width / 2, channels: 3 } })
      .extract({ left: Math.round(thumbU * width - 768), top: 640, width: 1536, height: 576 })
      .resize(480, 180)
      .webp({ quality: 78 })
      .toBuffer();
    await writeFile(join(dirname(join(ROOT, out)), 'thumb.webp'), thumb);
    console.log(join(dirname(out), 'thumb.webp'), (thumb.length / 1024).toFixed(0), 'KB');
  }
}
