import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tr } from '../src/i18n/strings';
import { clearLegacyPlace } from '../src/game/store/legacy';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

class FakeStorage {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.get(k) ?? null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, v); }
}

describe('the places are gone', () => {
  it('no place code or assets remain', () => {
    expect(existsSync('src/game/places')).toBe(false);
    expect(existsSync('public/assets/places')).toBe(false);
    for (const f of files('src')) {
      const s = readFileSync(f, 'utf8');
      expect(s, f).not.toMatch(/from '[./]*\/?places|ambience/i);
    }
    expect(Object.keys(tr).filter((k) => k.startsWith('place.'))).toEqual([]);
  });

  it('an old saved place is removed', () => {
    for (const v of ['"mountain"', '"plain"', 'not json']) {
      const s = new FakeStorage();
      s.setItem('tilt.place.v1', v);
      s.setItem('tilt.progress.v1', '{}');
      clearLegacyPlace(s as unknown as Storage);
      expect(s.getItem('tilt.place.v1')).toBeNull();
      expect(s.getItem('tilt.progress.v1')).toBe('{}');
    }
  });
});
