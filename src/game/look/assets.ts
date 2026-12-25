import type { PlaceId } from '../places/places';

/** Every downloaded image the game ships, with where it came from. Only CC0 or public-domain sources. */
export interface AssetFile {
  /** Path under public/ (served under the site's base path). */
  path: string;
  source: string;
  license: 'CC0' | 'public domain';
}
export interface AssetSet {
  files: AssetFile[];
}

const ASH = 'https://polyhaven.com/a/ash_veneer';
const ash = (kind: string): AssetFile[] =>
  ['2k', '1k'].map((res) => ({ path: `assets/wood/ash_${kind}_${res}.webp`, source: ASH, license: 'CC0' as const }));

export const ASSETS: { wood: AssetSet; places: Partial<Record<PlaceId, AssetSet>> } = {
  wood: { files: [...ash('diff'), ...ash('nor'), ...ash('rough')] },
  places: {
    sky: {
      files: ['4k', '2k'].map((res) => ({
        path: `assets/places/sky/sky_${res}.webp`,
        source: 'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky',
        license: 'CC0' as const,
      }))
        .concat({ path: 'assets/places/sky/thumb.webp', source: 'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky', license: 'CC0' })
        // Plan 7a: cloud cards for the sky's life, cut from the same photo.
        .concat({ path: 'assets/places/sky/cloud_atlas.webp', source: 'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky', license: 'CC0' })
        // Plan 7a: sharp plates for the play and far views, cut from the 16k HDR.
        .concat(
          (['play', 'far'] as const).map((k) => ({
            path: `assets/places/sky/sky_plate_${k}.webp`,
            source: 'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky',
            license: 'CC0' as const,
          })),
        ),
    },
    mountain: {
      files: ['4k', '2k'].map((res) => ({
        path: `assets/places/mountain/mountain_${res}.webp`,
        source: 'https://polyhaven.com/a/kiara_8_sunset',
        license: 'CC0' as const,
      }))
        .concat({ path: 'assets/places/mountain/thumb.webp', source: 'https://polyhaven.com/a/kiara_8_sunset', license: 'CC0' })
        // Plan 7a: sharp plates for the play and far views, cut from the 16k HDR.
        .concat(
          (['play', 'far'] as const).map((k) => ({
            path: `assets/places/mountain/mountain_plate_${k}.webp`,
            source: 'https://polyhaven.com/a/kiara_8_sunset',
            license: 'CC0' as const,
          })),
        ),
    },
    space: {
      files: ['4k', '2k'].map((res) => ({
        path: `assets/places/space/space_${res}.webp`,
        source: 'https://polyhaven.com/a/rogland_clear_night',
        license: 'CC0' as const,
      }))
        .concat({ path: 'assets/places/space/thumb.webp', source: 'https://polyhaven.com/a/rogland_clear_night', license: 'CC0' })
        // Plan 7a: the brightest stars on the space plates, for the twinkle.
        .concat({ path: 'assets/places/space/stars.json', source: 'https://polyhaven.com/a/rogland_clear_night', license: 'CC0' })
        // Plan 7a: sharp plates for the play and far views, cut from the 16k HDR.
        .concat(
          (['play', 'far'] as const).map((k) => ({
            path: `assets/places/space/space_plate_${k}.webp`,
            source: 'https://polyhaven.com/a/rogland_clear_night',
            license: 'CC0' as const,
          })),
        ),
    },
  },
};
