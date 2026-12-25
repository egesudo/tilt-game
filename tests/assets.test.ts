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

  it('every place fits the 6 MB budget (4 MB panorama + 2 MB plates)', () => {
    for (const id of Object.keys(ASSETS.places)) expect(dirBytes(join(PUB, 'assets', 'places', id))).toBeLessThanOrEqual(6 * MB);
  });

  it('each place stays within its plate budget', () => {
    for (const id of Object.keys(ASSETS.places)) {
      const plates = ASSETS.places[id as keyof typeof ASSETS.places]!.files.filter((f) => f.path.includes('_plate_'));
      expect(plates.map((f) => f.path.replace(/.*_plate_/, '')).sort(), id).toEqual(['far.webp', 'play.webp']);
      const bytes = plates.reduce((n, f) => n + (existsSync(join(PUB, f.path)) ? statSync(join(PUB, f.path)).size : Infinity), 0);
      expect(bytes, id).toBeLessThanOrEqual(2 * MB);
    }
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
