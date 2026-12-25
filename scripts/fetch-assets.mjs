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
