import { beforeAll, describe, expect, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import type { Ghost } from '../src/game/replay/ghost';
import { encodeGhost } from '../src/game/replay/codec';
import { GhostStore, idbBackend, type GhostBackend } from '../src/game/store/ghosts';
import { WORLD1 } from '../src/levels';
import { playKeys } from '../solver/solve';

beforeAll(() => initPhysics());

function mapBackend(): GhostBackend & { m: Map<string, Uint8Array> } {
  const m = new Map<string, Uint8Array>();
  return { m, get: async (k) => m.get(k), set: async (k, v) => void m.set(k, v) };
}

const level = WORLD1[0];
let base: Ghost;
const withTime = (ms: number): Ghost => ({ ...base, durationMs: ms });

describe('ghost store', () => {
  beforeAll(() => {
    base = playKeys(level, [[0, 0, 1]]).ghost!;
  });

  test('offer stores the first run and load returns it', async () => {
    const store = new GhostStore(mapBackend());
    expect(await store.load(level)).toBeNull();
    expect(await store.offer(level, withTime(3000))).toBe(true);
    const g = await store.load(level);
    expect(g?.durationMs).toBe(3000);
    expect(g?.samples.length).toBe(base.samples.length);
  });

  test('offer replaces only a faster run', async () => {
    const store = new GhostStore(mapBackend());
    await store.offer(level, withTime(3000));
    expect(await store.offer(level, withTime(3500))).toBe(false);
    expect((await store.load(level))?.durationMs).toBe(3000);
    expect(await store.offer(level, withTime(2500))).toBe(true);
    expect((await store.load(level))?.durationMs).toBe(2500);
  });

  test('load drops a ghost whose level changed', async () => {
    const store = new GhostStore(mapBackend());
    await store.offer(level, withTime(3000));
    const moved = structuredClone(level);
    moved.holes[0].pos = [moved.holes[0].pos[0] + 0.5, moved.holes[0].pos[1]];
    expect(await store.load(moved)).toBeNull();
    expect(await store.offer(moved, { ...withTime(3500), levelKey: 'other' })).toBe(true);
  });

  test('load returns null for corrupt bytes', async () => {
    const b = mapBackend();
    b.m.set(level.id, new Uint8Array(64).map((_, i) => i * 7));
    const store = new GhostStore(b);
    expect(await store.load(level)).toBeNull();
    expect(await store.offer(level, withTime(9000))).toBe(true);
  });

  test('a throwing backend never breaks play', async () => {
    const boom: GhostBackend = {
      get: async () => { throw new Error('blocked'); },
      set: async () => { throw new Error('quota'); },
    };
    const store = new GhostStore(boom);
    expect(await store.load(level)).toBeNull();
    expect(await store.offer(level, withTime(3000))).toBe(false);
  });

  test('null backend', async () => {
    const store = new GhostStore(null);
    expect(await store.load(level)).toBeNull();
    expect(await store.offer(level, withTime(3000))).toBe(false);
  });

  test('a stored ghost for another level id is ignored', async () => {
    const b = mapBackend();
    b.m.set(level.id, await encodeGhost({ ...withTime(1000), levelId: 'w1-02' }));
    expect(await new GhostStore(b).load(level)).toBeNull();
  });

  test('idbBackend returns null without indexedDB', () => {
    expect(idbBackend()).toBeNull();
  });
});

/** Just enough IndexedDB for idbBackend: one store; `drop()` kills live connections like iOS does. */
function fakeIDB() {
  const data = new Map<string, unknown>();
  let opens = 0;
  const conns: { closed: boolean }[] = [];
  const later = (f: () => void) => setTimeout(f, 0);
  const request = (result: unknown) => {
    const r: Record<string, unknown> = { result, error: null };
    later(() => (r.onsuccess as () => void)?.());
    return r;
  };
  const factory = {
    open() {
      opens++;
      const conn = { closed: false };
      conns.push(conn);
      const db = {
        createObjectStore() {},
        transaction() {
          if (conn.closed) throw new DOMException('The database connection is closing.', 'InvalidStateError');
          const tx: Record<string, unknown> = {
            objectStore: () => ({
              get: (k: string) => request(data.get(k)),
              put: (v: unknown, k: string) => {
                data.set(k, v);
                later(() => (tx.oncomplete as () => void)?.());
              },
            }),
          };
          return tx;
        },
      };
      return request(db);
    },
  };
  return {
    factory: factory as unknown as IDBFactory,
    opens: () => opens,
    drop: () => conns.forEach((c) => (c.closed = true)),
  };
}

test('idbBackend reconnects after the browser drops the connection', async () => {
  const idb = fakeIDB();
  const b = idbBackend(idb.factory)!;
  await b.set('w1-01', new Uint8Array([1, 2, 3]));
  expect(await b.get('w1-01')).toEqual(new Uint8Array([1, 2, 3]));
  idb.drop();
  await expect(b.get('w1-01')).rejects.toThrow();
  expect(await b.get('w1-01')).toEqual(new Uint8Array([1, 2, 3]));
  await b.set('w1-02', new Uint8Array([4]));
  expect(idb.opens()).toBe(2);
});
