import { newDraft } from '../editor/model';
import type { LevelData } from '../level/schema';
import { issues } from '../editor/issues';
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

/**
 * A draft may hold the errors the player is fixing in the editor (overlaps, off the board, no goal…), and
 * nothing else: an item with a missing or malformed field would crash the board, so such a draft opens fresh.
 */
function isEditable(l: unknown): boolean {
  const d = l as LevelData;
  if (!d.board || !Array.isArray(d.balls) || !Array.isArray(d.holes) || !Array.isArray(d.objects) || !d.goal || !d.name || typeof d.id !== 'string') return false;
  return issues(d).every((i) => i.key !== 'editor.err.other');
}

export function saveDraft(l: LevelData, s: Storage = store()): void {
  try {
    s.setItem(DRAFT_KEY, JSON.stringify(l));
  } catch {
    // quota or blocked storage: the editor keeps working, the draft is just not kept
  }
}
