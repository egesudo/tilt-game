/** Two touching pieces (a straight strip split at y = 0), the ball at the bottom, the goal at the top. */
export function pathFixture(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    id: 'path-test',
    name: { tr: 'Yol', en: 'Path' },
    board: { width: 8, depth: 12, wallHeight: 1, maxTiltDeg: 30, floor: 'path' },
    balls: [{ id: 'b1', pos: [0, -5] }],
    holes: [{ id: 'goal', pos: [0, 4.5], radius: 0.6, kind: 'goal' }],
    objects: [
      { id: 'p1', type: 'path', pos: [0, -3], size: [2, 6] },
      { id: 'p2', type: 'path', pos: [0, 3], size: [2, 6] },
    ],
    goal: { type: 'allBallsInGoals' },
  };
}
