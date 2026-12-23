import { CONFIG } from '../config';

const ramp = (v: number, lo: number, hi: number) => (v < lo ? 0 : Math.min(1, v / hi));

/** 0–1 loudness of a wall, obstacle or ball hit from its approach speed. */
export const hitStrength = (speed: number): number => ramp(speed, CONFIG.audio.hitMinSpeed, CONFIG.audio.hitFullSpeed);

/** 0–1 loudness of a floor landing. */
export const landStrength = (speed: number): number => ramp(speed, CONFIG.audio.landMinSpeed, CONFIG.audio.landFullSpeed);

/** 0–1 rolling level from ball speed. */
export const rollLevel = (speed: number): number => ramp(Math.max(0, speed), 0, CONFIG.audio.rollFullSpeed);
