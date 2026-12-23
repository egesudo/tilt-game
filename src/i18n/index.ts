import { signal } from '@preact/signals';
import type { LocalizedText } from '../game/level/schema';
import type { Lang } from './lang';
import { en, tr, type Key } from './strings';

export type { Key } from './strings';
export type { Lang } from './lang';

/** The UI language. Components that call t() re-render when it changes. */
export const lang = signal<Lang>('tr');

const DICTS: Record<Lang, Record<Key, string>> = { tr, en };

export function setLang(l: Lang): void {
  lang.value = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

/** The text for `key` in the current language, with `{name}` placeholders filled from `vars`. */
export function t(key: Key, vars?: Record<string, string | number>): string {
  const s = DICTS[lang.value][key];
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

export function pick(text: LocalizedText): string {
  return text[lang.value];
}
