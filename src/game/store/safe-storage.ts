/** A Storage that lives only in memory: progress and settings last until the tab closes. */
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

/**
 * The page's localStorage, or an in-memory stand-in when merely reading `window.localStorage`
 * throws (site data blocked, sandboxed frames): the game still opens, it just remembers nothing.
 */
export function safeStorage(get: () => Storage = () => window.localStorage): Storage {
  try {
    return get();
  } catch {
    return memoryStorage();
  }
}
