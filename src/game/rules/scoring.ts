/**
 * Stars are decoration only (spec 5.6): ★ finish, ★★ within par time, ★★★ within par time and moves.
 * A missing part of par counts as met.
 */
export function starsFor(r: { timeMs: number; moves: number }, par?: { moves?: number; timeSec?: number }): 1 | 2 | 3 {
  const timeOk = par?.timeSec === undefined || r.timeMs <= par.timeSec * 1000;
  const movesOk = par?.moves === undefined || r.moves <= par.moves;
  if (!timeOk) return 1;
  return movesOk ? 3 : 2;
}
