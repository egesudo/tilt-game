import type { SimStatus } from '../sim/simulation';

const KEY = 'tilt.fails.v1';

function read(storage: Storage): Record<string, number> {
  try {
    const raw: unknown = JSON.parse(storage.getItem(KEY) ?? '{}');
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw)) if (typeof v === 'number' && Number.isInteger(v) && v > 0) out[k] = v;
    return out;
  } catch {
    return {};
  }
}

function write(storage: Storage, all: Record<string, number>): void {
  try {
    storage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Blocked or full storage: the count simply does not persist.
  }
}

export function loadFailures(storage: Storage, levelId: string): number {
  return read(storage)[levelId] ?? 0;
}

/** Returns the new count. */
export function addFailure(storage: Storage, levelId: string): number {
  const all = read(storage);
  const n = (all[levelId] ?? 0) + 1;
  all[levelId] = n;
  write(storage, all);
  return n;
}

export function clearFailures(storage: Storage, levelId: string): void {
  const all = read(storage);
  if (!(levelId in all)) return;
  delete all[levelId];
  write(storage, all);
}

/**
 * A trap always counts. A restart counts only mid-run: not before the first tilt, and not from the
 * result card (a trap there was already counted).
 */
export function countsAsFailure(cause: 'trap' | 'restart', status: SimStatus): boolean {
  return cause === 'trap' || status === 'playing';
}
