import { beforeAll, describe, expect, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { Simulation } from '../src/game/sim/simulation';
import { LAB, WORLD1, WORLDS } from '../src/levels';
import { validateLevel } from '../src/game/level/validate';
import type { LevelData } from '../src/game/level/schema';
import solutionsJson from '../src/levels/solutions.json';
import type { Keyframes, Solutions } from '../src/levels/solutions';
import { playKeys } from '../solver/solve';
import { decodeGhost, fromBase64 } from '../src/game/replay/codec';
import { levelKey } from '../src/game/replay/key';

beforeAll(() => initPhysics());

const ALL: LevelData[] = [...WORLDS.flatMap((w) => w.levels), ...LAB];
const SOLUTIONS = solutionsJson as unknown as Solutions;
const keysOf = (id: string) => SOLUTIONS[id].keys;

function play(level: number | LevelData, keys: Keyframes, maxSec: number) {
  return playKeys(typeof level === 'number' ? WORLD1[level] : level, keys, maxSec).result;
}

test('replay checks cover every world level and the lab', () => {
  const ids = new Set(ALL.map((l) => l.id));
  for (const l of [...WORLDS.flatMap((w) => w.levels), ...LAB]) expect(ids.has(l.id), l.id).toBe(true);
});

describe('solutions', () => {
  test('solution ghosts decode without DecompressionStream (older browsers)', async () => {
    const saved = globalThis.DecompressionStream;
    try {
      (globalThis as { DecompressionStream?: unknown }).DecompressionStream = undefined;
      for (const [id, e] of Object.entries(SOLUTIONS)) expect(await decodeGhost(fromBase64(e.ghost)), id).not.toBeNull();
    } finally {
      globalThis.DecompressionStream = saved;
    }
  });

  test.each(ALL.map((l) => [l.id] as const))('every level has a solution entry: %s', (id) => {
    expect(SOLUTIONS[id], `${id} has no solution: run npm run solve`).toBeDefined();
    expect(SOLUTIONS[id].keys.length).toBeGreaterThan(0);
  });

  test.each(ALL.map((l) => [l.id, l] as const))('each solution still wins: %s', (id, l) => {
    const e = SOLUTIONS[id];
    const r = playKeys(l, e.keys, 30);
    expect(r.result).toBe('won');
    expect(r.timeMs).toBe(e.timeMs);
    expect(r.moves).toBe(e.moves);
  });

  test.each(ALL.map((l) => [l.id, l] as const))('each stored ghost matches a fresh recording: %s', async (id, l) => {
    const e = SOLUTIONS[id];
    const stored = await decodeGhost(fromBase64(e.ghost));
    const fresh = playKeys(l, e.keys, 30).ghost!;
    const stale = `${id}: ghost is stale — run npm run solve`;
    expect(stored, stale).not.toBeNull();
    expect(stored!.levelKey, stale).toBe(levelKey(l));
    expect(stored!.durationMs, stale).toBe(fresh.durationMs);
    expect(stored!.ballIds, stale).toEqual(fresh.ballIds);
    expect(stored!.samples.length, stale).toBe(fresh.samples.length);
    let worst = 0;
    stored!.samples.forEach((s, i) =>
      s.balls.forEach((b, j) => {
        const f = fresh.samples[i].balls[j].p;
        worst = Math.max(worst, Math.hypot(b.p[0] - f[0], b.p[1] - f[1], b.p[2] - f[2]));
      }),
    );
    expect(worst, stale).toBeLessThanOrEqual(0.001);
  });
});

describe('world 1', () => {
  test('world 1 has ten levels', () => {
    expect(WORLD1.map((l) => l.id)).toEqual(Array.from({ length: 10 }, (_, i) => `w1-${String(i + 1).padStart(2, '0')}`));
    const names = WORLD1.flatMap((l) => [l.name.tr, l.name.en]);
    expect(new Set(WORLD1.map((l) => l.name.tr)).size).toBe(10);
    expect(new Set(WORLD1.map((l) => l.name.en)).size).toBe(10);
    expect(names.every((n) => n.trim().length > 0)).toBe(true);
    expect(WORLD1.every((l) => l.board.width < l.board.depth)).toBe(true);
  });

  test.each([1, 2, 3])('world %i has ten levels', (n) => {
    const levels = WORLDS[n - 1].levels;
    expect(levels.map((l) => l.id)).toEqual(Array.from({ length: 10 }, (_, i) => `w${n}-${String(i + 1).padStart(2, '0')}`));
    expect(new Set(levels.map((l) => l.name.tr)).size).toBe(10);
    expect(new Set(levels.map((l) => l.name.en)).size).toBe(10);
    expect(levels.every((l) => l.board.width < l.board.depth)).toBe(true);
  });

  test('starts with the three tutorial levels in order', () => {
    expect(WORLD1.slice(0, 3).map((l) => l.id)).toEqual(['w1-01', 'w1-02', 'w1-03']);
  });

  test.each(WORLD1.map((l, i) => [l.id, i] as const))('%s is solvable by its scripted input', (id, i) => {
    expect(play(i, keysOf(id), 30)).toBe('won');
  });

  test('w1-01 is won by simply holding up', () => {
    expect(play(0, [[0, 0, 1]], 20)).toBe('won');
    // Same with the keyboard's 0.25 s ramp: the ball must not get pinned just outside the hole.
    expect(play(0, [[0, 0, 0.25], [62, 0, 0.5], [125, 0, 0.75], [187, 0, 1]], 20)).toBe('won');
  });

  test('w1-02 cannot be won by holding full tilt', () => {
    expect(play(1, [[0, 0, 1]], 20)).not.toBe('won');
  });

  test('w1-03 repeating the level-1 move falls into the trap', () => {
    expect(play(2, [[0, 0, 1]], 20)).toBe('failed');
  });
});

describe('lab', () => {
  const byId = (id: string) => LAB.find((l) => l.id === id)!;

  test('has ten levels, one per mechanic, in order', () => {
    expect(LAB.map((l) => l.id)).toEqual(Array.from({ length: 10 }, (_, i) => `lab-${String(i + 1).padStart(2, '0')}`));
  });

  test('every lab level validates', () => {
    for (const l of LAB) expect(validateLevel(l).ok, l.id).toBe(true);
  });

  test.each(LAB.map((l) => [l.id, l] as const))('%s is solvable by its scripted input', (id, l) => {
    expect(play(l, keysOf(id), 30)).toBe('won');
  });

  test('every lab level has a relaxed par', () => {
    for (const l of LAB) {
      expect(l.par?.timeSec, l.id).toBeGreaterThan(0);
      expect(l.par?.moves, l.id).toBeGreaterThan(0);
    }
  });

  test('lab-09 a ball over the wrong colour hole is not swallowed', () => {
    const sim = new Simulation(byId('lab-09'));
    for (let i = 0; i < 4 * 120; i++) sim.step({ x: 0, y: 1, engaged: true });
    const coral = sim.balls().find((b) => b.id === 'coral')!;
    expect(coral.captured).toBe(false);
    expect(Math.hypot(coral.pos.x + 3, -coral.pos.z - 7.2)).toBeLessThan(0.6); // resting over the blue hole
    sim.dispose();
  });

  test('lab-10 losing two balls fails, losing one does not', () => {
    const sim = new Simulation(byId('lab-10'));
    const onTrap = (id: string) => sim.physics.resetBall(id, { x: -3, y: 0.3, z: -3 });
    const settle = () => {
      for (let i = 0; i < 60; i++) sim.step({ x: 0, y: 0, engaged: false });
    };
    onTrap('b1');
    settle();
    expect(sim.balls().find((b) => b.id === 'b1')!.captured).toBe(true);
    expect(sim.status).not.toBe('failed');
    onTrap('b2');
    settle();
    expect(sim.status).toBe('failed');
    sim.dispose();
  });
});
