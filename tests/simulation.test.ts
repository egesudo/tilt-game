import { beforeAll, describe, expect, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { Simulation, type SimEvent } from '../src/game/sim/simulation';
import type { LevelData } from '../src/game/level/schema';
import type { TiltInput } from '../src/game/types';

beforeAll(() => initPhysics());

function level(ballPos: [number, number] = [0, -6]): LevelData {
  return {
    schemaVersion: 1,
    id: 'sim',
    name: { tr: 'Sim', en: 'Sim' },
    board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
    balls: [{ id: 'b1', pos: ballPos }],
    holes: [
      // Holes sit against the top wall, where a ball held at full tilt comes to rest.
      { id: 'goal', pos: [0, 7.2], radius: 0.55, kind: 'goal' },
      { id: 'trap', pos: [3, 7.2], radius: 0.5, kind: 'trap' },
    ],
    objects: [],
    goal: { type: 'allBallsInGoals' },
  };
}

const UP: TiltInput = { x: 0, y: 1, engaged: true };
const IDLE: TiltInput = { x: 0, y: 0, engaged: false };

function runUntil(sim: Simulation, input: TiltInput, seconds: number, stop: (e: SimEvent) => boolean): SimEvent | null {
  const steps = Math.round(seconds * 120);
  for (let i = 0; i < steps; i++) {
    for (const e of sim.step(input)) if (stop(e)) return e;
  }
  return null;
}

describe('Simulation', () => {
  test('starts ready and timer waits for first move', () => {
    const sim = new Simulation(level());
    for (let i = 0; i < 60; i++) sim.step(IDLE);
    expect(sim.status).toBe('ready');
    expect(sim.timeMs).toBe(0);
    sim.step(UP);
    expect(sim.status).toBe('playing');
    sim.dispose();
  });

  test('sub-threshold tilt before the first move keeps the board flat', () => {
    const sim = new Simulation(level());
    for (let i = 0; i < 10 * 120; i++) sim.step({ x: 0, y: 0.066, engaged: false });
    expect(sim.status).toBe('ready');
    expect(sim.balls()[0].pos.z).toBeCloseTo(6, 2);
    sim.dispose();
  });

  test('holding up eventually wins', () => {
    const sim = new Simulation(level());
    const e = runUntil(sim, UP, 20, (ev) => ev.type === 'levelWon');
    expect(e?.type).toBe('levelWon');
    expect(sim.moves).toBe(1);
    expect(sim.status).toBe('won');
    expect(sim.balls()[0].captured).toBe(true);
    sim.dispose();
  });

  test('rolling into a trap fails', () => {
    const sim = new Simulation(level([3, -3]));
    const e = runUntil(sim, UP, 10, (ev) => ev.type === 'levelFailed');
    expect(e).toMatchObject({ type: 'levelFailed', reason: 'trap' });
    expect(sim.status).toBe('failed');
    sim.dispose();
  });

  test('no events after won', () => {
    const sim = new Simulation(level());
    runUntil(sim, UP, 20, (ev) => ev.type === 'levelWon');
    const t = sim.timeMs;
    for (let i = 0; i < 120; i++) expect(sim.step(UP)).toEqual([]);
    expect(sim.timeMs).toBe(t);
    sim.dispose();
  });

  test('restart resets ball, timer, moves and status', () => {
    const sim = new Simulation(level());
    runUntil(sim, UP, 1, () => false);
    sim.restart();
    expect(sim.status).toBe('ready');
    expect(sim.timeMs).toBe(0);
    expect(sim.moves).toBe(0);
    expect(sim.tilt).toEqual({ x: 0, y: 0 });
    const b = sim.balls()[0];
    expect(b.captured).toBe(false);
    expect(b.pos.z).toBeCloseTo(6);
    sim.dispose();
  });

  test('restart 50 times keeps body count', () => {
    const sim = new Simulation(level());
    const before = sim.physics.bodyCount;
    for (let i = 0; i < 50; i++) {
      runUntil(sim, UP, 0.1, () => false);
      sim.restart();
    }
    runUntil(sim, UP, 20, (ev) => ev.type === 'levelWon'); // captured ball removed from physics
    sim.restart();
    expect(sim.physics.bodyCount).toBe(before);
    sim.dispose();
  });

  test('fast pass over a goal hole emits one ballSkimmed event', () => {
    const l = level();
    l.holes = [{ id: 'mid', pos: [0, 0], radius: 0.55, kind: 'goal' }];
    const sim = new Simulation(l);
    const skims: SimEvent[] = [];
    for (let i = 0; i < 3 * 120; i++) for (const e of sim.step(UP)) if (e.type === 'ballSkimmed') skims.push(e);
    expect(skims).toEqual([{ type: 'ballSkimmed', ballId: 'b1', holeId: 'mid' }]);
    sim.dispose();
  });

  test('deterministic within one runtime', () => {
    const run = () => {
      const sim = new Simulation(level());
      for (let i = 0; i < 240; i++) sim.step({ x: Math.sin(i / 20), y: 0.6, engaged: true });
      const p = sim.balls()[0].pos;
      sim.dispose();
      return p;
    };
    const a = run();
    const b = run();
    expect(a.x).toBeCloseTo(b.x, 6);
    expect(a.z).toBeCloseTo(b.z, 6);
  });

  test('coloured goal hole ignores a ball of another colour', () => {
    const l = level();
    l.balls = [{ id: 'b1', pos: [0, -6], color: 'coral' }];
    l.holes = [
      { id: 'blue', pos: [0, 0], radius: 0.6, kind: 'goal', color: 'blue' },
      { id: 'coral', pos: [3, 7.2], radius: 0.6, kind: 'goal', color: 'coral' },
    ];
    const sim = new Simulation(l);
    const rejected: SimEvent[] = [];
    // Roll slowly up across the blue hole: it must not swallow (or pull) the coral ball.
    for (let i = 0; i < 4 * 120; i++) for (const e of sim.step({ x: 0, y: 0.25, engaged: true })) if (e.type === 'ballRejected') rejected.push(e);
    expect(sim.balls()[0].captured).toBe(false);
    expect(sim.balls()[0].pos.z).toBeLessThan(-1); // went past the hole
    expect(rejected.length).toBe(1);
    sim.dispose();
  });

  test('coloured goal hole takes its own colour', () => {
    const l = level();
    l.balls = [{ id: 'b1', pos: [0, -6], color: 'blue' }];
    l.holes = [{ id: 'blue', pos: [0, 7.2], radius: 0.55, kind: 'goal', color: 'blue' }];
    const sim = new Simulation(l);
    expect(runUntil(sim, UP, 20, (e) => e.type === 'levelWon')).not.toBeNull();
    sim.dispose();
  });

  test('a ball that somehow leaves the board restarts the level', () => {
    const sim = new Simulation(level());
    sim.step(UP);
    sim.physics.resetBall('b1', { x: 40, y: -5, z: 0 });
    const events = sim.step(IDLE);
    expect(events.some((e) => e.type === 'autoRestart')).toBe(true);
    const b = sim.balls()[0];
    expect(b.pos.x).toBeCloseTo(0, 3);
    expect(b.pos.z).toBeCloseTo(6, 3);
    expect(sim.status).toBe('ready');
    sim.dispose();
  });
});
