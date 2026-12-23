import type { LevelData } from '../level/schema';

/** FNV-1a 32-bit fingerprint of the level data, as 8 hex digits. */
export function levelKey(level: LevelData): string {
  const s = JSON.stringify(level);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
