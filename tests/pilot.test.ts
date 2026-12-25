import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { validateLevel } from '../src/game/level/validate';
import type { LevelData } from '../src/game/level/schema';
import { STYLES, fly, pickStyles, type RouteStep } from '../solver/pilot';

beforeAll(() => initPhysics());

/** A straight strip crossed at y = 0 by an arm a mover sweeps end to end (8 s there and back). */
function crossing(): LevelData {
  const r = validateLevel({
    schemaVersion: 1,
    id: 'pilot-wait',
    name: { tr: 'Bekle', en: 'Wait' },
    board: { width: 10, depth: 12, wallHeight: 1, maxTiltDeg: 30, floor: 'path' },
    balls: [{ id: 'b1', pos: [0, -5] }],
    holes: [{ id: 'goal', pos: [0, 4.5], radius: 0.6, kind: 'goal' }],
    objects: [
      { id: 'p1', type: 'path', pos: [0, -3.25], size: [2, 5.5] },
      { id: 'p2', type: 'path', pos: [0, 0], size: [9, 1] },
      { id: 'p3', type: 'path', pos: [0, 3.25], size: [2, 5.5] },
      { id: 'm1', type: 'mover', from: [-3.5, 0], to: [3.5, 0], size: [1.2, 0.8], rotDeg: 0, periodSec: 8, phase: 0.875 },
    ],
    goal: { type: 'allBallsInGoals' },
  });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.level;
}

const PLAIN: RouteStep[] = [[0, -5], [0, 5]];
const WAIT: RouteStep[] = [[0, -5], { at: [0, -1.4], until: { object: 'm1', clear: [0, 0], radius: 1.9 } }, [0, 5]];

describe('the Parkur pilot', () => {
  it('the pilot waits for a mover to pass', () => {
    const level = crossing();
    const beaten = STYLES.filter((s) => fly(level, { ...s, route: PLAIN }).result !== 'won' && fly(level, { ...s, route: WAIT }).result === 'won');
    expect(beaten.length).toBeGreaterThan(0);
    const best = pickStyles(level, WAIT, 2);
    expect(best).not.toBeNull();
    expect(fly(level, { ...best!.fast, route: WAIT }).result).toBe('won');
  }, 60_000);
});
