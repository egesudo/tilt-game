import type { LevelData } from '../level/schema';

/**
 * FNV-1a 32-bit fingerprint of the parts of a level that change play (layout, balls, goal), as
 * 8 hex digits. Name, hint, author and par are left out: retuning them must not wipe stored ghosts.
 */
export function levelKey(level: LevelData): string {
  const { schemaVersion, id, board, balls, holes, objects, goal } = level;
  const s = JSON.stringify({ schemaVersion, id, board, balls, holes, objects, goal });
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
