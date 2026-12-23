import * as THREE from 'three';
import { blankImage, toDataTexture } from './image';
import { generateSurface, SURFACE_CHANNELS, SURFACE_TINT, SURFACE_VERSION, type Channel, type SurfaceKey, type SurfaceSet } from './surfaces';

export interface TextureSetHandle {
  map: THREE.DataTexture;
  normal?: THREE.DataTexture;
  rough?: THREE.DataTexture;
}

export interface TextureLibraryOptions {
  /** Texels per side. */
  size: number;
  /** Generate in a Web Worker when available (default true). */
  useWorker?: boolean;
  /** Keep generated pixels in Cache Storage when available (default true). */
  useCache?: boolean;
  /** Surface generator; defaults to generateSurface. */
  generate?: (key: SurfaceKey, size: number) => SurfaceSet;
}

/** Bump when any generator's output changes, so stale cached pixels are never used. */
const CACHE_PREFIX = 'tilt-look-';
const CACHE_NAME = `${CACHE_PREFIX}v${SURFACE_VERSION}`;

interface CacheStorageLike {
  open(name: string): Promise<CacheLike>;
  /** Missing on very old engines: then stale caches are simply left alone. */
  keys?(): Promise<string[]>;
  delete?(name: string): Promise<boolean>;
}

interface CacheLike {
  match(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | undefined>;
  put(key: string, value: Response): Promise<void>;
}

const idle = () =>
  new Promise<void>((resolve) => {
    const ric = (globalThis as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    if (ric) ric(() => resolve(), { timeout: 200 });
    else setTimeout(resolve, 0);
  });

/**
 * Shared procedural textures (spec §6, approach 1). `get` hands out full-size placeholders at once;
 * the pixels are generated off the main thread (or on it, when idle, as a fallback), cached,
 * and copied into the same textures, so materials never need rebuilding.
 */
export class TextureLibrary {
  readonly size: number;
  private readonly sets = new Map<SurfaceKey, TextureSetHandle>();
  private readonly generate: (key: SurfaceKey, size: number) => SurfaceSet;
  private useWorker: boolean;
  private readonly useCache: boolean;
  private pruning: Promise<void> | null = null;
  private worker: Worker | null = null;
  private nextId = 1;
  private readonly waiting = new Map<number, (buffers: ArrayBuffer[] | null) => void>();
  private chain: Promise<void> = Promise.resolve();
  private disposed = false;

  constructor(opts: TextureLibraryOptions) {
    this.size = opts.size;
    this.generate = opts.generate ?? generateSurface;
    this.useWorker = (opts.useWorker ?? true) && typeof Worker !== 'undefined';
    this.useCache = opts.useCache ?? true;
  }

  get(key: SurfaceKey): TextureSetHandle {
    let h = this.sets.get(key);
    if (h) return h;
    const tint = SURFACE_TINT[key];
    const make = (c: Channel) => {
      const img = blankImage(this.size);
      const px = c === 'map' ? tint : c === 'normal' ? [128, 128, 255, 255] : [128, 128, 128, 255];
      for (let i = 0; i < img.data.length; i += 4) img.data.set(px, i);
      return toDataTexture(img, c === 'map');
    };
    const ch = SURFACE_CHANNELS[key];
    h = { map: make('map'), normal: ch.includes('normal') ? make('normal') : undefined, rough: ch.includes('rough') ? make('rough') : undefined };
    this.sets.set(key, h);
    // One surface at a time keeps each idle slice short when generating on the main thread.
    this.chain = this.chain.then(() => this.load(key, h!)).catch(() => undefined);
    return h;
  }

  /** Resolves once every surface requested so far has its real pixels (or failed to get them). */
  ready(): Promise<void> {
    return this.chain;
  }

  dispose(): void {
    this.disposed = true;
    for (const h of this.sets.values()) [h.map, h.normal, h.rough].forEach((t) => t?.dispose());
    this.sets.clear();
    this.worker?.terminate();
    this.worker = null;
    for (const resolve of this.waiting.values()) resolve(null);
    this.waiting.clear();
  }

  private async load(key: SurfaceKey, h: TextureSetHandle): Promise<void> {
    if (this.disposed) return;
    const channels = SURFACE_CHANNELS[key];
    const bytes = this.size * this.size * 4;
    const cacheKey = `${CACHE_NAME}/${key}-${this.size}`;
    const cache = await this.openCache();

    let buffers: ArrayBuffer[] | null = null;
    if (cache) {
      try {
        const hit = await cache.match(cacheKey);
        const all = hit ? await hit.arrayBuffer() : null;
        if (all && all.byteLength === bytes * channels.length) buffers = channels.map((_, i) => all.slice(i * bytes, (i + 1) * bytes));
      } catch {
        buffers = null;
      }
    }
    const fromCache = buffers !== null;
    if (!buffers) buffers = await this.fromWorker(key);
    if (!buffers) {
      await idle();
      if (this.disposed) return;
      const set = this.generate(key, this.size);
      buffers = channels.map((c) => set[c]!.data.buffer as ArrayBuffer);
    }
    if (this.disposed) return;

    channels.forEach((c, i) => {
      const t = h[c]!;
      (t.image.data as Uint8ClampedArray).set(new Uint8ClampedArray(buffers![i]));
      t.needsUpdate = true;
    });
    if (cache && !fromCache) {
      const all = new Uint8Array(bytes * channels.length);
      buffers.forEach((b, i) => all.set(new Uint8Array(b), i * bytes));
      try {
        await cache.put(cacheKey, new Response(all.buffer));
      } catch {
        // Quota or private mode: the textures are in place; the next start just regenerates.
      }
    }
  }

  private async openCache(): Promise<CacheLike | null> {
    if (!this.useCache) return null;
    try {
      const cs = (globalThis as { caches?: CacheStorageLike }).caches;
      if (!cs) return null;
      this.pruning ??= this.pruneStale(cs);
      await this.pruning;
      return await cs.open(CACHE_NAME);
    } catch {
      return null; // private mode, insecure context, quota: just regenerate
    }
  }

  /** Pixels from older generator versions are never read again: free their storage. */
  private async pruneStale(cs: CacheStorageLike): Promise<void> {
    try {
      if (!cs.keys || !cs.delete) return;
      for (const name of await cs.keys()) {
        if (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) await cs.delete(name);
      }
    } catch {
      // Nothing to gain from failing here: the current cache still works.
    }
  }

  private fromWorker(key: SurfaceKey): Promise<ArrayBuffer[] | null> {
    if (!this.useWorker) return Promise.resolve(null);
    try {
      if (!this.worker) {
        this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = (e: MessageEvent<{ id: number; buffers: ArrayBuffer[] }>) => {
          this.waiting.get(e.data.id)?.(e.data.buffers);
          this.waiting.delete(e.data.id);
        };
        this.worker.onerror = () => this.failWorker();
      }
    } catch {
      this.failWorker();
      return Promise.resolve(null);
    }
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.waiting.set(id, resolve);
      this.worker!.postMessage({ id, key, size: this.size });
    });
  }

  /** A broken worker hands every pending and later request to the main-thread path. */
  private failWorker(): void {
    this.useWorker = false;
    this.worker?.terminate();
    this.worker = null;
    for (const resolve of this.waiting.values()) resolve(null);
    this.waiting.clear();
  }
}
