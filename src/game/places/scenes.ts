import type { Tier } from '../engine/quality';
import type { PlaceId } from './places';

/** How a place looks: its panorama (background, light and reflections) and its own light. */
export interface PlaceScene {
  /** Panorama file under the site base, per tier. */
  file(tier: Tier): string;
  /** Turns the panorama about the vertical so its sun sits where the shadow-casting sun is. */
  rotationDeg: number;
  /** Degrees per second the backdrop drifts on the high tier (clouds passing); 0 for none. */
  driftDegPerSec: number;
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
    rotationDeg: 115,
    driftDegPerSec: 0.15,
    sunColor: 0xfff4e0,
    sunIntensity: 3.2,
    hemiSky: 0xdfeaff,
    hemiGround: 0xf2f2f0,
    hemiIntensity: 0.5,
    envIntensity: 1.1,
    exposure: 1.1,
  },
};
