import { CONFIG } from '../config';
import type { LevelData } from '../level/schema';

export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];
export type Trophy = 'bronze' | 'silver' | 'gold';

const TROPHY: Record<Difficulty, Trophy> = { easy: 'bronze', medium: 'silver', hard: 'gold' };

/** Easy wins bronze, Medium silver, Hard gold. */
export function trophyOf(d: Difficulty): Trophy {
  return TROPHY[d];
}

/** The rival's aimed finish: the level's star time × the difficulty's pace. */
export function raceTargetMs(level: LevelData, d: Difficulty): number {
  return (level.par?.timeSec ?? 10) * 1000 * CONFIG.race.pace[d];
}
