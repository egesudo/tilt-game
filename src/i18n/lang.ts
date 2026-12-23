export type Lang = 'tr' | 'en';
export const LANGS: readonly Lang[] = ['tr', 'en'];

/** Turkish for a Turkish device, English for everyone else. */
export function defaultLang(navLang: string | undefined): Lang {
  return (navLang ?? '').toLowerCase().startsWith('tr') ? 'tr' : 'en';
}
