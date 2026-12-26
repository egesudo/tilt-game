import type { LevelData } from '../level/schema';
import { validateLevel } from '../level/validate';
import type { Ref } from './model';

/** One problem with the level, in the player's words: which item (if any) and an i18n key. */
export interface Issue {
  ref: Ref | null;
  field: string;
  key: IssueKey;
}

/** Validator messages, grouped by what the player has to do about them. */
const RULES: [RegExp, IssueKey][] = [
  [/outside the board|leaves the board/, 'editor.err.outside'],
  [/overlap/i, 'editor.err.overlap'],
  [/only at a corner|do not touch/, 'editor.err.pathGap'],
  [/path/i, 'editor.err.offPath'],
  [/at least one goal/, 'editor.err.noGoal'],
  [/at least one ball/, 'editor.err.noBall'],
  [/inside a hole or an obstacle/, 'editor.err.blocked'],
  [/accepts a/, 'editor.err.colour'],
  [/hill|pit|flat floor|lid/i, 'editor.err.hill'],
  [/Spinner sweeps/, 'editor.err.spinner'],
];

export const ISSUE_KEYS = [
  'editor.err.outside',
  'editor.err.overlap',
  'editor.err.pathGap',
  'editor.err.offPath',
  'editor.err.noGoal',
  'editor.err.noBall',
  'editor.err.blocked',
  'editor.err.colour',
  'editor.err.hill',
  'editor.err.spinner',
  'editor.err.other',
] as const;
export type IssueKey = (typeof ISSUE_KEYS)[number];

const LISTS = { balls: 'ball', holes: 'hole', objects: 'object' } as const;

/** The level's validation errors, each pointing at the item it is about (spec §5.1). */
export function issues(l: LevelData): Issue[] {
  const v = validateLevel(l);
  if (v.ok) return [];
  return v.errors.map((e) => {
    const m = /^(balls|holes|objects)\[(\d+)\]\.?(.*)$/.exec(e.path);
    let ref: Ref | null = null;
    let field = e.path;
    if (m) {
      const kind = LISTS[m[1] as keyof typeof LISTS];
      const list = (l as unknown as Record<string, { id: string }[]>)[m[1]!]!;
      const id = list[Number(m[2])]?.id;
      if (id !== undefined) ref = { kind, id };
      field = m[3] ?? '';
    }
    const key = RULES.find(([re]) => re.test(e.message))?.[1] ?? 'editor.err.other';
    return { ref, field, key };
  });
}
