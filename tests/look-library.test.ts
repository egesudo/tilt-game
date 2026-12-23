import { afterEach, expect, test } from 'vitest';
import { TextureLibrary } from '../src/game/look/library';
import { generateSurface, SURFACE_CHANNELS, SURFACE_KEYS, SURFACE_VERSION, type SurfaceKey } from '../src/game/look/surfaces';

const g = globalThis as { caches?: unknown };
afterEach(() => {
  delete g.caches;
});

/** In-memory stand-in for the Cache Storage API (only what the library uses). */
function fakeCaches() {
  const store = new Map<string, ArrayBuffer>();
  return {
    store,
    api: {
      async open() {
        return {
          async match(k: string) {
            const b = store.get(k);
            return b ? { arrayBuffer: async () => b.slice(0) } : undefined;
          },
          async put(k: string, r: { arrayBuffer(): Promise<ArrayBuffer> }) {
            store.set(k, await r.arrayBuffer());
          },
        };
      },
    },
  };
}

test('surface channels match what each generator returns', () => {
  for (const key of SURFACE_KEYS) {
    const s = generateSurface(key, 16);
    const present = (['map', 'normal', 'rough'] as const).filter((c) => s[c]);
    expect(present).toEqual(SURFACE_CHANNELS[key]);
  }
});

test('get returns placeholders at once and fills them when ready', async () => {
  const lib = new TextureLibrary({ size: 32, useWorker: false, useCache: false });
  const h = lib.get('sand');
  const img = h.map.image as { width: number; data: Uint8ClampedArray };
  expect(img.width).toBe(32);
  // Placeholder: one flat colour, full size.
  expect(new Set(Array.from({ length: 32 * 32 }, (_, i) => img.data[i * 4])).size).toBe(1);
  expect(h.normal).toBeDefined();
  expect(h.rough).toBeUndefined();
  const v = h.map.version;
  await lib.ready();
  expect(Array.from(img.data)).toEqual(Array.from(generateSurface('sand', 32).map.data));
  expect(h.map.version).toBeGreaterThan(v);
  lib.dispose();
});

test('same key returns the same textures', () => {
  const lib = new TextureLibrary({ size: 16, useWorker: false, useCache: false });
  expect(lib.get('ice')).toBe(lib.get('ice'));
  expect(lib.get('ice').map).not.toBe(lib.get('felt').map);
  lib.dispose();
});

test('falls back to main thread without Worker or caches', async () => {
  g.caches = {
    open() {
      throw new Error('SecurityError');
    },
  };
  const lib = new TextureLibrary({ size: 16 }); // defaults: worker + cache, neither usable here
  const h = lib.get('rubber');
  await lib.ready();
  expect(Array.from((h.normal!.image as { data: Uint8ClampedArray }).data)).toEqual(Array.from(generateSurface('rubber', 16).normal!.data));
  lib.dispose();
});

test('cached data is reused without regenerating', async () => {
  const fc = fakeCaches();
  g.caches = fc.api;
  const calls: SurfaceKey[] = [];
  const generate = (k: SurfaceKey, s: number) => {
    calls.push(k);
    return generateSurface(k, s);
  };
  const a = new TextureLibrary({ size: 16, useWorker: false, generate });
  a.get('ice');
  await a.ready();
  expect(calls).toEqual(['ice']);
  expect(fc.store.size).toBe(1);
  a.dispose();

  const b = new TextureLibrary({ size: 16, useWorker: false, generate });
  const h = b.get('ice');
  await b.ready();
  expect(calls).toEqual(['ice']);
  expect(Array.from((h.rough!.image as { data: Uint8ClampedArray }).data)).toEqual(Array.from(generateSurface('ice', 16).rough!.data));
  b.dispose();
});

test('dispose frees every texture', async () => {
  const lib = new TextureLibrary({ size: 16, useWorker: false, useCache: false });
  const handles = [lib.get('ice'), lib.get('felt'), lib.get('chevron')];
  const all = handles.flatMap((h) => [h.map, h.normal, h.rough].filter((t) => t !== undefined));
  let disposed = 0;
  all.forEach((t) => t.addEventListener('dispose', () => disposed++));
  lib.dispose();
  expect(disposed).toBe(all.length);
  await lib.ready(); // pending work after dispose must not throw
});

test('cache name follows SURFACE_VERSION and stale look caches are deleted', async () => {
  const fc = fakeCaches();
  const names = new Set(['tilt-look-v0', 'tilt-look-old', 'other-app', `tilt-look-v${SURFACE_VERSION}`]);
  const opened: string[] = [];
  g.caches = {
    async open(name: string) {
      opened.push(name);
      names.add(name);
      return fc.api.open();
    },
    async keys() {
      return [...names];
    },
    async delete(name: string) {
      return names.delete(name);
    },
  };
  const lib = new TextureLibrary({ size: 16, useWorker: false });
  lib.get('sand');
  lib.get('ice');
  await lib.ready();
  expect(new Set(opened)).toEqual(new Set([`tilt-look-v${SURFACE_VERSION}`]));
  expect([...names].sort()).toEqual(['other-app', `tilt-look-v${SURFACE_VERSION}`].sort());
  lib.dispose();
});

test('a cache without keys or delete still works', async () => {
  const fc = fakeCaches();
  g.caches = fc.api; // no keys()/delete(): old engines
  const lib = new TextureLibrary({ size: 16, useWorker: false });
  lib.get('wood');
  await lib.ready();
  expect(fc.store.size).toBe(1);
  lib.dispose();
});
