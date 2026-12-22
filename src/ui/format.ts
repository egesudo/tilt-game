import { BALL_NAME_TR, BALL_SYMBOL } from '../game/level/colors';
import type { BallColor } from '../game/level/schema';

/** m:ss.t — tenths are truncated so the display never shows a time not yet reached. */
export function formatTime(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  const t = tenths % 10;
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}

/** Gentle explanation when a coloured hole lets another ball roll over it (Plan 4 moves it to i18n). */
export function colourHintText(color: BallColor): string {
  return `Bu delik yalnızca ${BALL_SYMBOL[color]} ${BALL_NAME_TR[color]} topu alır.`;
}
