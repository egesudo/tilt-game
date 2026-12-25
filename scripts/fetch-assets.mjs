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

// ---- Plan 7a: sharp backplates cut from the 16k HDR, toned to match today's panorama ----
const { decodeRGBE } = await import('./lib/rgbe.mjs');
const { fitToneCurve } = await import('./lib/tone.mjs');
const { platePixelDir, equirectUv, panoYawDeg } = await import('../src/game/places/plate.ts');
const { PLACE_SCENES } = await import('../src/game/places/scenes.ts');
const PLATE_VIEWS = JSON.parse(await (await import('node:fs/promises')).readFile(join(import.meta.dirname, '..', 'src/game/places/plate-views.json'), 'utf8'));

/** Pixels per degree a plate is cut at (spec floor 40; a 3× phone shows up to ~65). */
const PLATE_PX_PER_DEG = 60;
const PLATE_BUDGET = 2 * 1024 * 1024;
/** Mean error (of 255) above which the HDR's fitted tone is not trusted and the 8k JPG is the source. */
const TONE_MAX_ERR = 6;

const PLATE_JOBS = [
  ['sky', 'kloofendal_48d_partly_cloudy_puresky', cloudSea, PLATE_PX_PER_DEG],
  ['mountain', 'kiara_8_sunset', asIs, PLATE_PX_PER_DEG],
  // A dense star field does not compress: 45 px/° (still above the 40 floor) keeps it in budget.
  ['space', 'rogland_clear_night', deepSpace, 45],
];

/** The HDR toned like Poly Haven's 8k JPG of the same view, at full 16k; or the JPG itself if the fit is poor. */
async function tonedSource(asset) {
  const jpgUrl = `${PH}/HDRIs/extra/Tonemapped%20JPG/${asset}.jpg`;
  const ref = await sharp(await fetchBytes(jpgUrl)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const hdrBytes = await fetchBytes(`${PH}/HDRIs/hdr/16k%2B/${asset}_16k.hdr`);
  const hdr = decodeRGBE(hdrBytes);
  cache.delete(`${PH}/HDRIs/hdr/16k%2B/${asset}_16k.hdr`); // 400 MB: keep it no longer than needed
  const RW = ref.info.width;
  const RH = ref.info.height;
  const k = hdr.width / RW;
  // Pair a sample of reference pixels with the HDR averaged over the same footprint.
  const n = Math.floor((RW * RH) / 7);
  const sh = new Float32Array(n * 3);
  const sr = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = i * 7;
    const x = p % RW;
    const y = Math.floor(p / RW);
    for (let c = 0; c < 3; c++) {
      let s = 0;
      for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) s += hdr.data[((y * k + dy) * hdr.width + x * k + dx) * 3 + c];
      sh[i * 3 + c] = s / (k * k);
      sr[i * 3 + c] = ref.data[p * 3 + c];
    }
  }
  const curve = fitToneCurve(sh, sr);
  // One lookup table per channel over the HDR's log range keeps toning 134M pixels fast.
  const LUT = 4096;
  const luts = [0, 1, 2].map(() => new Uint8Array(LUT));
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < hdr.data.length; i += 97) {
    const v = hdr.data[i];
    if (v > 0) {
      const l = Math.log2(v);
      if (l < lo) lo = l;
      if (l > hi) hi = l;
    }
  }
  for (let c = 0; c < 3; c++) for (let j = 0; j < LUT; j++) luts[c][j] = Math.round(curve(2 ** (lo + ((hi - lo) * j) / (LUT - 1)), c));
  const tone = (v, c) => luts[c][v > 0 ? Math.max(0, Math.min(LUT - 1, Math.round(((Math.log2(v) - lo) / (hi - lo)) * (LUT - 1)))) : 0];
  // The fit is judged on colour and tone, not grain: both images at 512×256, mean error per channel.
  const toned8 = Buffer.alloc(RW * RH * 3);
  for (let y = 0; y < RH; y++) {
    for (let x = 0; x < RW; x++) {
      for (let c = 0; c < 3; c++) {
        let s = 0;
        for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) s += hdr.data[((y * k + dy) * hdr.width + x * k + dx) * 3 + c];
        toned8[(y * RW + x) * 3 + c] = tone(s / (k * k), c);
      }
    }
  }
  const small = (b) => sharp(b, { raw: { width: RW, height: RH, channels: 3 } }).resize(512, 256).raw().toBuffer();
  const [a, b] = await Promise.all([small(toned8), small(ref.data)]);
  let err = 0;
  for (let i = 0; i < a.length; i++) err += Math.abs(a[i] - b[i]);
  err /= a.length;
  console.log(asset, 'tone fit error', err.toFixed(2), '/ 255 (at 512×256)');
  if (err > TONE_MAX_ERR) {
    console.log(asset, '→ tone fit too poor: plates come from the 8k JPG');
    return { W: RW, raw: ref.data, source: '8k jpg' };
  }
  const raw = Buffer.alloc(hdr.data.length);
  for (let i = 0; i < hdr.data.length; i++) raw[i] = tone(hdr.data[i], i % 3);
  return { W: hdr.width, raw, source: '16k hdr' };
}

/** Cuts one plate (gnomonic) out of an equirect RGB image with bilinear sampling. */
function cutPlate(img, W, view, pxPerDeg) {
  let w = Math.ceil(view.hFovDeg * pxPerDeg);
  let h = Math.ceil(view.vFovDeg * pxPerDeg);
  const s = Math.min(1, 4096 / Math.max(w, h));
  w = Math.round(w * s);
  h = Math.round(h * s);
  const H = W / 2;
  const out = Buffer.alloc(w * h * 3);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const [u, v] = equirectUv(platePixelDir(view, px + 0.5, py + 0.5, w, h));
      const fx = u * W - 0.5;
      const fy = (1 - v) * H - 0.5;
      const x0 = Math.floor(fx);
      const y0 = Math.max(0, Math.min(H - 2, Math.floor(fy)));
      const ax = fx - x0;
      const ay = Math.max(0, Math.min(1, fy - y0));
      const xa = ((x0 % W) + W) % W;
      const xb = (xa + 1) % W;
      for (let c = 0; c < 3; c++) {
        const t = img[(y0 * W + xa) * 3 + c] * (1 - ax) + img[(y0 * W + xb) * 3 + c] * ax;
        const b = img[((y0 + 1) * W + xa) * 3 + c] * (1 - ax) + img[((y0 + 1) * W + xb) * 3 + c] * ax;
        out[(py * w + px) * 3 + c] = Math.round(t * (1 - ay) + b * ay);
      }
    }
  }
  return { w, h, out };
}

for (const [id, asset, build, pxPerDeg] of PLATE_JOBS) {
  if (!only || !(`plate ${id}`.includes(only) || only === 'plate')) continue;
  const { W, raw, source } = await tonedSource(asset);
  const img = build(raw, W);
  const rot = PLACE_SCENES[id].rotationDeg;
  // Plates are cut in the panorama's own frame, at the yaw the turned background shows each view at.
  const cuts = ['play', 'far'].map((k) => [k, cutPlate(img, W, { ...PLATE_VIEWS[k], yawDeg: panoYawDeg(PLATE_VIEWS[k].yawDeg, rot) }, pxPerDeg)]);
  for (let q = 82; ; q = Math.max(60, q - 5)) {
    const bufs = await Promise.all(cuts.map(([, c]) => sharp(c.out, { raw: { width: c.w, height: c.h, channels: 3 } }).webp({ quality: q }).toBuffer()));
    const total = bufs.reduce((n, b) => n + b.length, 0);
    if (total <= PLATE_BUDGET || q <= 60) {
      for (let i = 0; i < cuts.length; i++) {
        const out = `assets/places/${id}/${id}_plate_${cuts[i][0]}.webp`;
        await mkdir(dirname(join(ROOT, out)), { recursive: true });
        await writeFile(join(ROOT, out), bufs[i]);
        console.log(out, `${cuts[i][1].w}×${cuts[i][1].h}`, (bufs[i].length / 1024).toFixed(0), 'KB', `q${q}`, source);
      }
      if (total > PLATE_BUDGET) console.log(id, 'plates over budget even at q60:', (total / 1048576).toFixed(2), 'MB');
      break;
    }
  }
}

// ---- Plan 7a Task 6: cloud cards for the sky's life, cut from the same photo's own clouds ----
if (!only || only === 'clouds') {
  const ref = await sharp(await fetchBytes(`${PH}/HDRIs/extra/Tonemapped%20JPG/kloofendal_48d_partly_cloudy_puresky.jpg`))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const RW = ref.info.width;
  const RH = ref.info.height;
  const CW = Math.round(RW / 8); // a crop 45° wide
  const CH = CW / 2;
  const mask = (i) => {
    const r = ref.data[i], g = ref.data[i + 1], b = ref.data[i + 2];
    const lum = (r + g + b) / 3, sat = Math.max(r, g, b) - Math.min(r, g, b);
    const m0 = clamp((lum - 140) / 90) * clamp(1 - sat / 100);
    return m0 * m0 * (3 - 2 * m0);
  };
  // Score crops between 40° and 80° from the zenith; keep the four cloudiest that do not overlap.
  const cands = [];
  for (let y0 = Math.round(RH * (40 / 180)); y0 + CH <= Math.round(RH * (80 / 180)); y0 += CH / 4) {
    for (let x0 = 0; x0 + CW <= RW; x0 += CW / 4) {
      let s = 0;
      let glare = 0;
      for (let y = y0; y < y0 + CH; y += 8) {
        for (let x = x0; x < x0 + CW; x += 8) {
          const i = (y * RW + x) * 3;
          s += mask(i);
          if (ref.data[i] + ref.data[i + 1] + ref.data[i + 2] >= 3 * 250) glare++;
        }
      }
      // The sun's glare is no cloud: a crop that holds it is left out.
      if (glare < 4) cands.push({ x0, y0, s });
    }
  }
  cands.sort((a, b) => b.s - a.s);
  const picked = [];
  for (const c of cands) {
    if (picked.length === 4) break;
    if (picked.every((p) => Math.abs(p.x0 - c.x0) >= CW || Math.abs(p.y0 - c.y0) >= CH)) picked.push(c);
  }
  const atlas = Buffer.alloc(1024 * 512 * 4);
  picked.forEach((c, k) => {
    const ax = (k % 2) * 512;
    const ay = Math.floor(k / 2) * 256;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 512; x++) {
        const sx = c.x0 + Math.floor((x / 512) * CW);
        const sy = c.y0 + Math.floor((y / 256) * CH);
        const i = (sy * RW + sx) * 3;
        // A soft oval edge, so a card never shows a straight side.
        const ex = (x + 0.5) / 256 - 1, ey = (y + 0.5) / 128 - 1;
        const r = Math.hypot(ex, ey);
        const edge = 1 - clamp((r - 0.55) / 0.42);
        const o = ((ay + y) * 1024 + ax + x) * 4;
        atlas[o] = ref.data[i];
        atlas[o + 1] = ref.data[i + 1];
        atlas[o + 2] = ref.data[i + 2];
        atlas[o + 3] = Math.round(255 * mask(i) * edge * edge * (3 - 2 * edge));
      }
    }
  });
  const out = 'assets/places/sky/cloud_atlas.webp';
  const buf = await sharp(atlas, { raw: { width: 1024, height: 512, channels: 4 } }).webp({ quality: 80, alphaQuality: 80 }).toBuffer();
  await writeFile(join(ROOT, out), buf);
  console.log(out, (buf.length / 1024).toFixed(0), 'KB', 'cloudiness', picked.map((p) => p.s.toFixed(0)).join(' '));
}

// ---- Plan 7a Task 8: the brightest stars on the space plates, as panorama directions [u, v, brightness] ----
if (!only || only === 'stars') {
  const out = [];
  for (const k of ['play', 'far']) {
    const img = await sharp(join(ROOT, `assets/places/space/space_plate_${k}.webp`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: w, height: h } = img.info;
    const lum = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) lum[i] = (img.data[i * 3] * 0.3 + img.data[i * 3 + 1] * 0.59 + img.data[i * 3 + 2] * 0.11) / 255;
    // A star: the brightest pixel within 8 px, standing well above its surroundings 6–10 px out.
    const R = 8;
    const peaks = [];
    for (let y = R + 2; y < h - R - 2; y++) {
      for (let x = R + 2; x < w - R - 2; x++) {
        const c = lum[y * w + x];
        if (c < 0.45) continue;
        let max = true;
        for (let dy = -R; dy <= R && max; dy++) for (let dx = -R; dx <= R; dx++) if (lum[(y + dy) * w + x + dx] > c || (lum[(y + dy) * w + x + dx] === c && (dy < 0 || (dy === 0 && dx < 0)))) { max = false; break; }
        if (!max) continue;
        let ring = 0;
        let n = 0;
        for (let a = 0; a < 16; a++) {
          const rx = Math.round(x + 8 * Math.cos((a / 16) * 2 * Math.PI));
          const ry = Math.round(y + 8 * Math.sin((a / 16) * 2 * Math.PI));
          ring += lum[ry * w + rx];
          n++;
        }
        const contrast = c - ring / n;
        if (contrast > 0.2) peaks.push({ x, y, c, contrast });
      }
    }
    peaks.sort((a, b) => b.contrast - a.contrast);
    const view = { ...PLATE_VIEWS[k], yawDeg: panoYawDeg(PLATE_VIEWS[k].yawDeg, PLACE_SCENES.space.rotationDeg) };
    for (const p of peaks.slice(0, 80)) {
      const [u, v] = equirectUv(platePixelDir(view, p.x + 0.5, p.y + 0.5, w, h));
      out.push([+u.toFixed(6), +v.toFixed(6), +Math.min(1, p.c).toFixed(3)]);
    }
    console.log(k, 'plate:', peaks.length, 'stars found, kept', Math.min(80, peaks.length));
  }
  await writeFile(join(ROOT, 'assets/places/space/stars.json'), JSON.stringify(out));
  console.log('assets/places/space/stars.json', out.length, 'stars');
}
