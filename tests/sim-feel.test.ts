import { beforeAll, expect, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { Simulation, type SimEvent } from '../src/game/sim/simulation';
import type { LevelData, LevelObject } from '../src/game/level/schema';
import type { TiltInput } from '../src/game/types';
import { playKeys } from '../solver/solve';
import { LAB, WORLD1 } from '../src/levels';
import solutions from '../src/levels/solutions.json';
import type { Solutions } from '../src/levels/solutions';

beforeAll(() => initPhysics());

function level(objects: LevelObject[] = [], ballPos: [number, number] = [0, 0]): LevelData {
  return {
    schemaVersion: 1, id: 'feel', name: { tr: 'F', en: 'F' },
    board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
    balls: [{ id: 'b1', pos: ballPos }],
    holes: [{ id: 'goal', pos: [-4, -7], radius: 0.5, kind: 'goal' }],
    objects, goal: { type: 'allBallsInGoals' },
  };
}
const RIGHT: TiltInput = { x: 1, y: 0, engaged: true };
const IDLE: TiltInput = { x: 0, y: 0, engaged: false };
type Hit = Extract<SimEvent, { type: 'ballHit' }>;
function hits(sim: Simulation, input: TiltInput, seconds: number): Hit[] {
  const out: Hit[] = [];
  for (let i = 0; i < seconds * 120; i++) for (const e of sim.step(input)) if (e.type === 'ballHit') out.push(e);
  return out;
}

test('rolling into the frame emits a wood ballHit', () => {
  const h = hits(new Simulation(level()), RIGHT, 3);
  expect(h.some((e) => e.surface === 'wood' && e.speed > 1)).toBe(true);
});

test('a ball pressed against a wall for 2 s makes at most one hit', () => {
  const sim = new Simulation(level());
  hits(sim, RIGHT, 4);
  expect(hits(sim, RIGHT, 2).filter((e) => e.surface !== 'floor').length).toBeLessThanOrEqual(1);
});

test('a ball resting on the floor makes no hits', () => {
  const sim = new Simulation(level());
  hits(sim, IDLE, 0.5);
  expect(hits(sim, IDLE, 2)).toEqual([]);
});

test('a metal pillar hit says metal', () => {
  const sim = new Simulation(level([{ id: 'p', type: 'pillar', pos: [3, 0], radius: 0.5, material: 'metal' }]));
  expect(hits(sim, RIGHT, 2).some((e) => e.surface === 'metal')).toBe(true);
});

test('feel reports speed, ground and floor', () => {
  const sim = new Simulation(level([{ id: 'z', type: 'zone', material: 'ice', pos: [0, 0], size: [4, 4], rotDeg: 0 }]));
  hits(sim, IDLE, 0.5);
  const [b] = sim.feel();
  expect(b).toMatchObject({ id: 'b1', grounded: true, floor: 'ice' });
  expect(b.speed).toBeLessThan(0.05);
});

test('every stored solution still ends with its stored time and moves', () => {
  const sols = solutions as unknown as Solutions;
  for (const lv of [...WORLD1, ...LAB]) {
    const s = sols[lv.id];
    if (!s) continue;
    const r = playKeys(lv, s.keys);
    expect([lv.id, r.timeMs, r.moves]).toEqual([lv.id, s.timeMs, s.moves]);
  }
}, 60_000);
