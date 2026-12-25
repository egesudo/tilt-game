import type { Tier } from '../engine/quality';
import type { PlaceId } from './places';

/** How a place looks: its panorama (background, light and reflections) and its own light. */
export interface PlaceScene {
  /** Panorama file under the site base, per tier. */
  file(tier: Tier): string;
  /**
   * Turns the panorama about the vertical so its sun sits where the shadow-casting sun is:
   * −360 × (0.919 − u), u = the sun's horizontal position in the image (0.919 is the key light's).
   */
  rotationDeg: number;
  /** Sharp plates (Plan 7a) for the play and far views, under the site base; cut in the panorama's own frame. */
  plates: { play: string; far: string };
  /** High tier only: the backdrop sways ±swayDeg about rotationDeg over swayPeriodSec (clouds passing); 0 for none. */
  swayDeg: number;
  swayPeriodSec: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  envIntensity: number;
  exposure: number;
}

export const PLACE_SCENES: Partial<Record<PlaceId, PlaceScene>> = {
  // Bright midday sun over a cloud sea.
  sky: {
    file: (tier) => `assets/places/sky/sky_${tier === 'high' ? '4k' : '2k'}.webp`,
    plates: { play: 'assets/places/sky/sky_plate_play.webp', far: 'assets/places/sky/sky_plate_far.webp' },
    rotationDeg: -115,
    swayDeg: 4,
    swayPeriodSec: 90,
    sunColor: 0xfff4e0,
    sunIntensity: 3.2,
    hemiSky: 0xdfeaff,
    hemiGround: 0xf2f2f0,
    hemiIntensity: 0.5,
    envIntensity: 1.1,
    exposure: 1.1,
  },
  // Low warm sunset on a mountain summit.
  mountain: {
    file: (tier) => `assets/places/mountain/mountain_${tier === 'high' ? '4k' : '2k'}.webp`,
    plates: { play: 'assets/places/mountain/mountain_plate_play.webp', far: 'assets/places/mountain/mountain_plate_far.webp' },
    rotationDeg: -110,
    swayDeg: 0,
    swayPeriodSec: 90,
    sunColor: 0xffc48a,
    sunIntensity: 3.0,
    hemiSky: 0xb3c0dc,
    hemiGround: 0x8c6c4c,
    hemiIntensity: 0.45,
    envIntensity: 1.0,
    exposure: 1.05,
  },
  // Cold starlight in deep space: dark, with crisp shadows.
  space: {
    file: (tier) => `assets/places/space/space_${tier === 'high' ? '4k' : '2k'}.webp`,
    plates: { play: 'assets/places/space/space_plate_play.webp', far: 'assets/places/space/space_plate_far.webp' },
    rotationDeg: 0,
    swayDeg: 0,
    swayPeriodSec: 90,
    sunColor: 0xd6e2ff,
    sunIntensity: 2.6,
    hemiSky: 0x5a6a90,
    hemiGround: 0x101420,
    hemiIntensity: 0.3,
    envIntensity: 0.6,
    exposure: 1.0,
  },
};
