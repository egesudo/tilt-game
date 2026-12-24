import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ASSETS } from '../src/game/look/assets';

const PUB = join(__dirname, '..', 'public');
const MB = 1024 * 1024;
const dirBytes = (d: string) => (existsSync(d) ? readdirSync(d).reduce((n, f) => n + statSync(join(d, f)).size, 0) : 0);

describe('downloaded assets', () => {
  it('wood assets fit the 3 MB budget', () => {
    expect(dirBytes(join(PUB, 'assets', 'wood'))).toBeGreaterThan(0);
    expect(dirBytes(join(PUB, 'assets', 'wood'))).toBeLessThanOrEqual(3 * MB);
  });

  it('every place fits the 4 MB budget', () => {
    for (const id of Object.keys(ASSETS.places)) expect(dirBytes(join(PUB, 'assets', 'places', id))).toBeLessThanOrEqual(4 * MB);
  });

  it('every asset file exists and names a CC0 or public-domain source', () => {
    const sets = [ASSETS.wood, ...Object.values(ASSETS.places)];
    for (const s of sets) {
      for (const f of s.files) {
        expect(existsSync(join(PUB, f.path)), f.path).toBe(true);
        expect(['CC0', 'public domain']).toContain(f.license);
        expect(f.source).toMatch(/^https:\/\//);
      }
    }
  });
});
