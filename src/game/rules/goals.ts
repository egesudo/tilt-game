import type { BallColor, HoleSpec } from '../level/schema';

/** Traps take every ball; an uncoloured goal takes every ball; a coloured goal only its own colour. */
export function holeAccepts(hole: Pick<HoleSpec, 'kind' | 'color'>, ball: { color?: BallColor }): boolean {
  if (hole.kind === 'trap' || hole.color === undefined) return true;
  return hole.color === (ball.color ?? 'silver');
}

export interface GoalState {
  minBalls: number;
  ballCount: number;
  inGoal: number;
  inTrap: number;
  checkpointsDone: boolean;
}

/** The only way to lose is losing more balls to traps than the level can spare. */
export function evaluateGoal(s: GoalState): 'playing' | 'won' | 'failed' {
  if (s.inTrap > s.ballCount - s.minBalls) return 'failed';
  if (s.inGoal >= s.minBalls && s.checkpointsDone) return 'won';
  return 'playing';
}
