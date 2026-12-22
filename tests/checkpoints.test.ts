import { beforeAll, expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import type { LevelData, LevelObject } from '../src/game/level/schema';
import { initPhysics } from '../src/game/physics/world';
import { CheckpointSet } from '../src/game/rules/checkpoints';
import { Simulation, type SimEvent } from '../src/game/sim/simulation';

beforeAll(() => initPhysics());

test('collects in any order', () => {
  const c = new CheckpointSet(['a', 'b', 'c']);
  expect(c.collect('c')).toBe(true);
  expect(c.collect('a')).toBe(true);
  expect(c.remaining).toBe(1);
  expect(c.done).toBe(false);
});

test('repeat collect returns false', () => {
  const c = new CheckpointSet(['a']);
  c.collect('a');
  expect(c.collect('a')).toBe(false);
  expect(c.collect('zzz')).toBe(false);
});

test('done after all collected, reset clears', () => {
  const c = new CheckpointSet(['a', 'b']);
  c.collect('b');
  c.collect('a');
  expect(c.done).toBe(true);
  c.reset();
  expect(c.done).toBe(false);
  expect(c.has('a')).toBe(false);
});

function level(objects: LevelObject[], ball: [number, number], checkpoints?: string[]): LevelData {
  return {
    schemaVersion: 1,
    id: 'cp',
    name: { tr: 'C', en: 'C' },
    board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
    balls: [{ id: 'b', pos: ball }],
    holes: [{ id: 'g', pos: [0, 7.2], radius: 0.55, kind: 'goal' }],
    objects,
    goal: checkpoints ? { type: 'allBallsInGoals', checkpoints } : { type: 'allBallsInGoals' },
  };
}

const cp = (id: string, pos: [number, number]): LevelObject => ({ id, type: 'checkpoint', pos, radius: 0.8 });
const UP = { x: 0, y: 1, engaged: true };
const IDLE = { x: 0, y: 0, engaged: false };

test('locked goal hole neither captures nor pulls', () => {
  // Resting inside the pull radius of a capped hole: nothing may move the ball.
  const sim = new Simulation(level([cp('c1', [-4, -6])], [0, 6.6], ['c1']));
  expect(sim.holeLocked('g')).toBe(true);
  const start = sim.balls()[0].pos;
  for (let i = 0; i < 2 * 120; i++) sim.step(IDLE);
  const p = sim.balls()[0].pos;
  expect(Math.hypot(p.x - start.x, p.z - start.z)).toBeLessThan(0.01);
  for (let i = 0; i < 5 * 120; i++) sim.step(UP);
  expect(sim.balls()[0].captured).toBe(false);
  sim.dispose();
});

test('goal unlocks after the last checkpoint and emits goalsUnlocked', () => {
  // Both rings lie on the straight path up to the goal.
  const sim = new Simulation(level([cp('c1', [0, 3]), cp('c2', [0, -2])], [0, -6], ['c1', 'c2']));
  const events: SimEvent[] = [];
  for (let i = 0; i < 20 * 120 && sim.status !== 'won'; i++) events.push(...sim.step(UP));
  const types = events.map((e) => e.type);
  expect(types.filter((t) => t === 'checkpointCollected').length).toBe(2);
  expect(types.indexOf('goalsUnlocked')).toBeGreaterThan(-1);
  expect(types.indexOf('goalsUnlocked')).toBeLessThan(types.indexOf('levelWon'));
  expect(sim.objectStates().get('c1')?.passed).toBe(true);
  sim.dispose();
});

test('restart resets every object state', () => {
  const objects: LevelObject[] = [
    cp('c1', [0, -6]),
    { id: 'bp', type: 'bumper', pos: [0, -5.1], radius: 0.6 },
    { id: 'z', type: 'zone', material: 'ice', pos: [0, -6], size: [3, 3], rotDeg: 0 },
    { id: 'm', type: 'mover', from: [-3, 2], to: [3, 2], size: [1, 0.5], rotDeg: 0, periodSec: 4 },
  ];
  const sim = new Simulation(level(objects, [0, -6], ['c1']));
  for (let i = 0; i < 90; i++) sim.step(IDLE);
  const s = sim.objectStates();
  expect(s.get('c1')?.passed).toBe(true);
  expect(s.get('bp')?.hitAtMs).toBeDefined();
  expect(sim.holeLocked('g')).toBe(false);
  sim.restart();
  const r = sim.objectStates();
  expect(r.get('c1')?.passed ?? false).toBe(false);
  expect(r.get('bp')?.hitAtMs).toBeUndefined();
  expect(r.get('m')?.pos?.[0]).toBeCloseTo(-3, 5);
  expect(sim.holeLocked('g')).toBe(true);
  expect(sim.physics.ballSurface('b')!.friction).toBeCloseTo(CONFIG.ballFriction, 5);
  sim.dispose();
});
