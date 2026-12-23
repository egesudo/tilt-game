import type { LevelData } from '../level/schema';
import { decodeGhost, encodeGhost } from '../replay/codec';
import type { Ghost } from '../replay/ghost';
import { levelKey } from '../replay/key';

export interface GhostBackend {
  get(key: string): Promise<Uint8Array | undefined>;
  set(key: string, v: Uint8Array): Promise<void>;
}

const DB = 'tilt';
const STORE = 'ghosts';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, fail) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}

/** A minimal IndexedDB key-value store; null where IndexedDB does not exist. */
export function idbBackend(factory: IDBFactory | undefined = globalThis.indexedDB): GhostBackend | null {
  if (!factory) return null;
  let db: Promise<IDBDatabase> | null = null;
  const open = () => {
    db ??= new Promise<IDBDatabase>((ok, fail) => {
      const r = factory.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => {
        const conn = r.result;
        // iOS can close a live connection when the app is backgrounded: open a fresh one next time.
        conn.onclose = () => (db = null);
        conn.onversionchange = () => {
          conn.close();
          db = null;
        };
        ok(conn);
      };
      r.onerror = () => fail(r.error);
      r.onblocked = () => fail(new Error('IndexedDB blocked'));
    });
    db.catch(() => (db = null));
    return db;
  };
  /** Any failure drops the cached connection, so a dead one is not reused for the rest of the session. */
  const guarded = async <T>(f: (d: IDBDatabase) => Promise<T>): Promise<T> => {
    try {
      return await f(await open());
    } catch (e) {
      db = null;
      throw e;
    }
  };
  return {
    get: (key) =>
      guarded(async (d) => {
        const v: unknown = await req(d.transaction(STORE, 'readonly').objectStore(STORE).get(key));
        return v instanceof Uint8Array ? v : undefined;
      }),
    set: (key, v) =>
      guarded(async (d) => {
        const tx = d.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(v, key);
        await new Promise<void>((ok, fail) => {
          tx.oncomplete = () => ok();
          tx.onerror = () => fail(tx.error);
          tx.onabort = () => fail(tx.error);
        });
      }),
  };
}

/** Personal-best ghosts, one per level. Every failure (no storage, bad data, changed level) means "no ghost". */
export class GhostStore {
  constructor(private readonly backend: GhostBackend | null) {}

  async load(level: LevelData): Promise<Ghost | null> {
    if (!this.backend) return null;
    try {
      const bytes = await this.backend.get(level.id);
      if (!bytes) return null;
      const g = await decodeGhost(bytes);
      if (!g || g.levelId !== level.id || g.levelKey !== levelKey(level)) return null;
      return g;
    } catch {
      return null;
    }
  }

  async offer(level: LevelData, run: Ghost): Promise<boolean> {
    if (!this.backend) return false;
    try {
      const old = await this.load(level);
      if (old && old.durationMs <= run.durationMs) return false;
      await this.backend.set(level.id, await encodeGhost(run));
      return true;
    } catch {
      return false;
    }
  }
}
