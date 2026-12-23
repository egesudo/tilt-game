import { afterEach, expect, test } from 'vitest';
import { pick, setLang, t } from '../src/i18n';
import { defaultLang } from '../src/i18n/lang';
import { en, tr } from '../src/i18n/strings';

afterEach(() => setLang('tr'));

const names = (s: string) => new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));

test('tr and en have the same keys, none empty', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(tr).sort());
  for (const v of [...Object.values(tr), ...Object.values(en)]) expect((v as string).trim()).not.toBe('');
});

test('placeholders match between languages', () => {
  for (const k of Object.keys(tr) as (keyof typeof tr)[]) expect(names(en[k]), k).toEqual(names(tr[k]));
});

test('defaultLang follows the device', () => {
  for (const l of ['tr-TR', 'tr', 'TR']) expect(defaultLang(l)).toBe('tr');
  for (const l of ['en-US', 'de-DE', undefined, '']) expect(defaultLang(l)).toBe('en');
});

test('t fills placeholders and follows the language', () => {
  setLang('en');
  expect(t('world.label', { n: 2 })).toBe('World 2');
  setLang('tr');
  expect(t('world.label', { n: 2 })).toBe('Dünya 2');
});

test('pick returns the text in the current language', () => {
  const text = { tr: 'Eğ', en: 'Tilt' };
  expect(pick(text)).toBe('Eğ');
  setLang('en');
  expect(pick(text)).toBe('Tilt');
});
