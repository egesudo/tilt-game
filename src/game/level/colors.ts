import type { BallColor } from './schema';

/** Colour-blind friendly symbols (spec 6.1). */
export const BALL_SYMBOL: Record<BallColor, string> = { silver: '●', coral: '▲', blue: '■', green: '◆', yellow: '✚' };

export const BALL_NAME_TR: Record<BallColor, string> = { silver: 'gümüş', coral: 'mercan', blue: 'mavi', green: 'yeşil', yellow: 'sarı' };
