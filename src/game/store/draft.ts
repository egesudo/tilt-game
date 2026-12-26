import { newDraft } from '../editor/model';
import type { LevelData } from '../level/schema';
import { validateLevel } from '../level/validate';
import { safeStorage } from './safe-storage';

/** The single Sandbox draft of Plan 9a (9b moves levels to IndexedDB). */
export const DRAFT_KEY = 'tilt.sandbox.draft.v1';

const store = (): Storage => safeStorage();

/** The stored draft when it reads back as a valid level, else a fresh one: a bad draft never blocks the editor. */
export function loadDraft(s: Storage = store()): LevelData {
  try {
    const raw = s.getItem(DRAFT_KEY);
    if (raw) {
      const l: unknown = JSON.parse(raw);
      if (l && typeof l === 'object' && (l as LevelData).schemaVersion === 1 && isEditable(l)) return l as LevelData;
    }
  } catch {
    // unreadable storage or junk: start fresh
  }
  return newDraft('board');
}

/** A draft may hold errors the player is fixing; only its shape must be a level. */
function isEditable(l: unknown): boolean {
  const v = validateLevel(l);
  if (v.ok) return true;
  const d = l as LevelData;
  return !!d.board && Array.isArray(d.balls) && Array.isArray(d.holes) && Array.isArray(d.objects) && !!d.goal && !!d.name && typeof d.id === 'string'
    && !v.errors.some((e) => /schemaVersion|must be an object|must be a list|Missing board|Missing id|Name needs/.test(e.message));
}

export function saveDraft(l: LevelData, s: Storage = store()): void {
  try {
    s.setItem(DRAFT_KEY, JSON.stringify(l));
  } catch {
    // quota or blocked storage: the editor keeps working, the draft is just not kept
  }
}
