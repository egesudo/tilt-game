import { blankImage, normalFromHeight, type PixelImage } from './image';
import { fbm, rng } from './noise';

/**
 * Procedural, tileable surface textures for the diorama look (spec 2026-12-22-diorama-look §2).
 * Pure functions: no DOM, so they run in a Worker and in Node tests.
 * One tile covers CONFIG.look.tileUnits world units.
 */
export const SURFACE_KEYS = ['felt', 'feltNeutral', 'wood', 'brushed', 'sand', 'ice', 'rubber', 'ramp', 'chevron', 'contact'] as const;
export type SurfaceKey = (typeof SURFACE_KEYS)[number];

export interface SurfaceSet {
  map: PixelImage;
  normal?: PixelImage;
  rough?: PixelImage;
}

export const SEEDS: Record<SurfaceKey, number> = {
  felt: 101, feltNeutral: 101, wood: 211, brushed: 307, sand: 401, ice: 503, rubber: 601, ramp: 701, chevron: 809, contact: 907,
};

export const RUBBER_STUDS_PER_TILE = 8;

export type Channel = 'map' | 'normal' | 'rough';

/** Which images each surface has, in storage order. */
export const SURFACE_CHANNELS: Record<SurfaceKey, Channel[]> = {
  felt: ['map', 'normal'],
  feltNeutral: ['map', 'normal'],
  wood: ['map', 'normal'],
  brushed: ['map', 'rough'],
  sand: ['map', 'normal'],
  ice: ['map', 'normal', 'rough'],
  rubber: ['map', 'normal'],
  ramp: ['map', 'normal'],
  chevron: ['map'],
  contact: ['map'],
};

/** Placeholder RGBA (roughly each map's average) shown until a surface is generated. */
export const SURFACE_TINT: Record<SurfaceKey, [number, number, number, number]> = {
  felt: [180, 208, 188, 255],
  feltNeutral: [242, 244, 242, 255],
  wood: [244, 232, 212, 255],
  brushed: [232, 232, 232, 255],
  sand: [234, 217, 181, 255],
  ice: [170, 212, 236, 255],
  rubber: [226, 160, 184, 255],
  ramp: [246, 186, 156, 255],
  chevron: [255, 150, 136, 255],
  contact: [0, 0, 0, 0],
};

type RGB = [number, number, number];
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a: RGB, b: RGB, t: number): RGB => {
  const k = clamp01(t);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};

function paint(size: number, f: (x: number, y: number, i: number) => RGB, alpha?: (x: number, y: number) => number): PixelImage {
  const img = blankImage(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const c = f(x, y, i);
      img.data[i * 4] = c[0];
      img.data[i * 4 + 1] = c[1];
      img.data[i * 4 + 2] = c[2];
      img.data[i * 4 + 3] = alpha ? Math.round(clamp01(alpha(x, y)) * 255) : 255;
    }
  }
  return img;
}

const grey = (size: number, f: (i: number) => number) => paint(size, (_x, _y, i) => {
  const v = f(i);
  return [v, v, v];
});

/** Normal map whose relief looks the same at any texture size. */
const normal = (h: Float32Array, size: number, strength: number) => normalFromHeight(h, size, (strength * size) / 512);

function felt(size: number, neutral: boolean): SurfaceSet {
  const r = rng(SEEDS.felt);
  const fibre = fbm(size, 2, 96, r);
  const tuft = fbm(size, 3, 10, r);
  const speck = new Float32Array(size * size).map(() => r());
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = fibre[i] * 0.7 + tuft[i] * 0.3 + speck[i] * 0.25;
  const lo: RGB = neutral ? [222, 226, 223] : [162, 192, 171];
  const hi: RGB = neutral ? [255, 255, 255] : [196, 223, 204];
  return {
    map: paint(size, (_x, _y, i) => mix(lo, hi, 0.25 + fibre[i] * 0.45 + tuft[i] * 0.3 - (speck[i] > 0.94 ? 0.35 : 0))),
    normal: normal(h, size, 1.2),
  };
}

function wood(size: number): SurfaceSet {
  const r = rng(SEEDS.wood);
  const warp = fbm(size, 4, 3, r);
  const fine = fbm(size, 2, 64, r);
  const h = new Float32Array(size * size);
  const ring = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      // Grain runs along u; 14 bands per tile, bent by noise.
      const g = Math.sin((y / size) * 14 * Math.PI * 2 + warp[i] * 7);
      ring[i] = Math.pow((g + 1) / 2, 6);
      h[i] = ring[i] * 0.4 + fine[i] * 0.2;
    }
  }
  return {
    map: paint(size, (_x, _y, i) => mix([250, 241, 224], [226, 205, 172], ring[i] * 0.55 + fine[i] * 0.2)),
    normal: normal(h, size, 0.8),
  };
}

function brushed(size: number): SurfaceSet {
  const r = rng(SEEDS.brushed);
  // Streaks along u: one random value per row, softened by long-wave noise.
  const rows = new Float32Array(size).map(() => r());
  const wave = fbm(size, 3, 4, r);
  return {
    map: grey(size, (i) => 222 + rows[Math.floor(i / size)] * 22 + wave[i] * 8),
    rough: grey(size, (i) => 70 + rows[Math.floor(i / size)] * 55 + wave[i] * 15),
  };
}

function sand(size: number): SurfaceSet {
  const r = rng(SEEDS.sand);
  const warp = fbm(size, 4, 4, r);
  const grain = fbm(size, 2, 128, r);
  const big = fbm(size, 3, 3, r);
  const h = new Float32Array(size * size);
  const col: RGB[] = new Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      // Wind ripples: 9 bands per tile, bent by noise, with the steep lee side of real ripples.
      const s = Math.sin((y / size) * 9 * Math.PI * 2 + warp[i] * 9 + (x / size) * Math.PI * 2);
      const ripple = s > 0 ? s : s * 0.45;
      h[i] = ripple * 0.55 + grain[i] * 0.9 + big[i] * 0.6;
      let c = mix([222, 204, 164], [246, 230, 198], 0.5 + ripple * 0.35 + (big[i] - 0.5) * 0.6);
      const speck = r();
      if (speck < 0.06) c = mix(c, [150, 118, 80], 0.6);
      else if (speck < 0.1) c = mix(c, [255, 248, 230], 0.7);
      else if (speck < 0.12) c = mix(c, [196, 130, 100], 0.4);
      col[i] = c;
    }
  }
  return { map: paint(size, (_x, _y, i) => col[i]), normal: normal(h, size, 1.6) };
}

function ice(size: number): SurfaceSet {
  const r = rng(SEEDS.ice);
  const k = size / 512;
  const cloud = fbm(size, 5, 3, r);
  const frost = fbm(size, 4, 5, r);
  const fine = fbm(size, 2, 64, r);
  const crack = new Float32Array(size * size);
  const wrap = (v: number) => ((Math.floor(v) % size) + size) % size;
  const stamp = (cx: number, cy: number, rad: number, v: number) => {
    const rr = Math.max(0.5, rad);
    for (let y = Math.floor(cy - rr); y <= cy + rr; y++) {
      for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / (rr + 0.5);
        if (d < 1) {
          const i = wrap(y) * size + wrap(x);
          crack[i] = Math.max(crack[i], v * (1 - d * d * 0.5));
        }
      }
    }
  };
  // Fractures: straight-ish segments with sharp kinks and branches (spike look, approved).
  const fracture = (x: number, y: number, a: number, len: number, width: number, depth: number): void => {
    const v = 0.55 + 0.45 * (1 - depth / 3);
    let run = 0;
    while (run < len) {
      const seg = (12 + r() * 40) * k;
      a += (r() - 0.5) * 0.5;
      const steps = Math.max(1, Math.ceil(seg));
      for (let s = 0; s < steps; s++) {
        x += (Math.cos(a) * seg) / steps;
        y += (Math.sin(a) * seg) / steps;
        stamp(x, y, (width * k) / 2, v);
      }
      run += seg;
      if (depth < 3 && r() < 0.35) fracture(x, y, a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.8), len * 0.4, width * 0.6, depth + 1);
    }
  };
  for (let n = 0; n < 4; n++) fracture(r() * size, r() * size, r() * Math.PI * 2, (220 + r() * 200) * k, 2.2, 0);
  // Trapped air: small bubble clusters.
  const bubble = new Float32Array(size * size);
  for (let c = 0; c < 6; c++) {
    const cx = r() * size;
    const cy = r() * size;
    for (let n = 0; n < 18; n++) {
      const bx = cx + (r() - 0.5) * 60 * k;
      const by = cy + (r() - 0.5) * 60 * k;
      const br = Math.max(0.6, (1 + r() * 2.5) * k);
      for (let y = Math.floor(by - br - 1); y <= by + br + 1; y++) {
        for (let x = Math.floor(bx - br - 1); x <= bx + br + 1; x++) {
          const d = Math.hypot(x - bx, y - by) / br;
          const i = wrap(y) * size + wrap(x);
          if (d < 1) bubble[i] = Math.max(bubble[i], 1 - d * d);
        }
      }
    }
  }
  const frostAt = (i: number) => clamp01((frost[i] - 0.55) * 3.2);
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = fine[i] * 0.12 + cloud[i] * 0.2 - crack[i] * 0.6 + bubble[i] * 0.3;
  return {
    map: paint(size, (_x, _y, i) => {
      // Clear ice shows depth: deep teal where clear, milky where cloudy.
      let c = mix([92, 160, 200], [196, 229, 246], Math.pow(cloud[i], 1.6) * 1.6);
      c = mix(c, [240, 248, 252], Math.min(0.85, frostAt(i)));
      c = mix(c, [255, 255, 255], crack[i] * 0.97);
      return mix(c, [235, 248, 255], bubble[i] * 0.8);
    }),
    normal: normal(h, size, 3),
    rough: grey(size, (i) => 8 + frostAt(i) * 150 + crack[i] * 90),
  };
}

function rubber(size: number): SurfaceSet {
  const r = rng(SEEDS.rubber);
  const speck = fbm(size, 2, 96, r);
  const cell = size / RUBBER_STUDS_PER_TILE;
  const h = new Float32Array(size * size);
  const col: RGB[] = new Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Studs in staggered rows; the nearest centre is searched over the wrapped neighbourhood.
      const row = Math.floor((y + 0.5) / cell);
      let d = Infinity;
      for (const rr of [row - 1, row, row + 1]) {
        const ox = (((rr % RUBBER_STUDS_PER_TILE) + RUBBER_STUDS_PER_TILE) % 2) * (cell / 2);
        const cy = (rr + 0.5) * cell;
        const col0 = Math.floor((x + 0.5 - ox) / cell);
        for (const cc of [col0 - 1, col0, col0 + 1]) {
          const cx = (cc + 0.5) * cell + ox;
          d = Math.min(d, Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / (cell * 0.36));
        }
      }
      const i = y * size + x;
      const stud = d < 1 ? Math.sqrt(1 - d * d) : 0;
      h[i] = stud + speck[i] * 0.08;
      let c = mix([214, 140, 166], [236, 176, 198], speck[i]);
      c = mix(c, [246, 198, 214], stud * 0.5);
      if (d > 0.95 && d < 1.15) c = mix(c, [170, 100, 125], 0.35);
      col[i] = c;
    }
  }
  return { map: paint(size, (_x, _y, i) => col[i]), normal: normal(h, size, 8) };
}

function ramp(size: number): SurfaceSet {
  const r = rng(SEEDS.ramp);
  const fine = fbm(size, 2, 48, r);
  const ribs = 8; // anti-slip ribs per tile, across v
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const p = Math.abs(Math.sin(((y + 0.5) / size) * ribs * Math.PI));
    for (let x = 0; x < size; x++) h[y * size + x] = Math.pow(p, 0.4) + fine[y * size + x] * 0.1;
  }
  return {
    map: paint(size, (_x, _y, i) => mix([232, 160, 128], [255, 206, 178], h[i] * 0.9 + fine[i] * 0.1)),
    normal: normal(h, size, 4),
  };
}

function chevron(size: number): SurfaceSet {
  // Two white arrows per tile pointing to +v on coral; 1.5-pixel soft edges.
  return {
    map: paint(size, (x, y) => {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const phase = (((v - Math.abs(u - 0.5) * 0.9) * 2) % 1 + 1) % 1;
      const edge = 1.5 / size * 2;
      const band = clamp01((phase - 0.15) / edge) * clamp01((0.45 - phase) / edge);
      return mix([255, 107, 91], [255, 250, 244], band);
    }),
  };
}

function contact(size: number): SurfaceSet {
  // Black with soft radial alpha; exactly 0 on the border so stretched decals have no hard edge.
  return {
    map: paint(
      size,
      () => [0, 0, 0],
      (x, y) => {
        const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
        const t = clamp01((0.95 - d) / 0.75);
        return t * t * (3 - 2 * t) * 0.85;
      },
    ),
  };
}

export function generateSurface(key: SurfaceKey, size: number): SurfaceSet {
  switch (key) {
    case 'felt':
      return felt(size, false);
    case 'feltNeutral':
      return felt(size, true);
    case 'wood':
      return wood(size);
    case 'brushed':
      return brushed(size);
    case 'sand':
      return sand(size);
    case 'ice':
      return ice(size);
    case 'rubber':
      return rubber(size);
    case 'ramp':
      return ramp(size);
    case 'chevron':
      return chevron(size);
    case 'contact':
      return contact(size);
  }
}
