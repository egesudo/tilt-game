import { BALL_SYMBOL } from '../game/level/colors';
import { t, type Key } from '../i18n';
import type { BallColor, LevelData } from '../game/level/schema';

/** m:ss.t — tenths are truncated so the display never shows a time not yet reached. */
export function formatTime(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  const t = tenths % 10;
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}

const COLOUR_KEY: Record<BallColor, Key> = {
  silver: 'colour.silver', coral: 'colour.coral', blue: 'colour.blue', green: 'colour.green', yellow: 'colour.yellow',
};

/** Gentle explanation, in the current language, when a coloured hole lets another ball roll over it. */
export function colourHintText(color: BallColor): string {
  return t('hint.colour', { symbol: BALL_SYMBOL[color], colour: t(COLOUR_KEY[color]) });
}

/** Difference to the personal best, rounded to 10 ms: −0.42 s (U+2212), +1.10 s, 0.00 s. */
export function formatDiff(ms: number): string {
  const cs = Math.round(Math.abs(ms) / 10);
  const text = `${(cs / 100).toFixed(2)} s`;
  if (cs === 0) return text;
  return ms < 0 ? `\u2212${text}` : `+${text}`;
}

/** The level's goal in words (desktop side panel): checkpoints first when it has any. */
export function goalLines(level: LevelData): string[] {
  const n = level.balls.length;
  const k = level.goal.minBalls ?? n;
  const main = n === 1 ? t('goal.one') : k >= n ? t('goal.all', { n }) : t('goal.some', { n, k });
  return level.goal.checkpoints?.length ? [t('goal.checkpoints'), main] : [main];
}

/** The three-star target: par time and/or moves, whichever the level has; null with no par. */
export function parLine(par: LevelData['par']): string | null {
  const parts: string[] = [];
  if (par?.timeSec !== undefined) parts.push(t('panel.parTime', { time: formatTime(par.timeSec * 1000) }));
  if (par?.moves !== undefined) parts.push(t('panel.parMoves', { n: par.moves }));
  return parts.length ? parts.join(' · ') : null;
}
