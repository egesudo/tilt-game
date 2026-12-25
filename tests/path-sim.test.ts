import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, type PhysicsWorld } from '../src/game/physics/world';
import { Simulation, type SimEvent } from '../src/game/sim/simulation';
import { validateLevel } from '../src/game/level/validate';
import type { LevelData } from '../src/game/level/schema';
import type { TiltInput } from '../src/game/types';
import { react } from '../src/game/feel/reactions';
import { WORLDS } from '../src/levels';
import { evaluateGoal } from '../src/game/rules/goals';
import { pathFixture } from './path-fixture';

beforeAll(() => initPhysics());

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));
const IDLE: TiltInput = { x: 0, y: 0, engaged: false };
const tilt = (x: number, y: number): TiltInput => ({ x, y, engaged: true });
function lvl(edit?: (d: Record<string, unknown>) => void): LevelData {
  const d = pathFixture();
  edit?.(d);
  const r = validateLevel(d);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.level;
}
/** Steps for `seconds`, collecting events; stops early once `until` matches. */
function run(sim: Simulation, input: TiltInput, seconds: number, until?: (e: SimEvent) => boolean): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds * 120); i++) {
    const ev = sim.step(input);
    out.push(...ev);
    if (until && ev.some(until)) break;
  }
  return out;
}
const physics = (sim: Simulation): PhysicsWorld => sim.physics;
const ball = (sim: Simulation, id: string) => sim.balls().find((b) => b.id === id)!;

describe('a floating path', () => {
  it('a path board has no tray: a ball pushed off the side falls', () => {
    const sim = new Simulation(lvl());
    const ev = run(sim, tilt(1, 0), 3);
    const fell = ev.findIndex((e) => e.type === 'ballFell');
    const failed = ev.findIndex((e) => e.type === 'levelFailed');
    expect(fell).toBeGreaterThanOrEqual(0);
    expect(failed).toBeGreaterThan(fell);
    expect(ev[failed]).toMatchObject({ type: 'levelFailed', reason: 'fall' });
    expect(sim.status).toBe('failed');
  });

  it('a ball on the path does not fall', () => {
    const sim = new Simulation(lvl());
    run(sim, IDLE, 3);
    expect(sim.status).not.toBe('failed');
    expect(ball(sim, 'b1').pos.y).toBeGreaterThan(0);
  });

  it('rolling across a seam does not hop', () => {
    // A long strip with no hole: the ball crosses the seam at y = 0 near full speed.
    const sim = new Simulation(lvl((d) => ((d.holes as { pos: number[] }[])[0]!.pos = [0, 5.2])));
    let maxVy = 0;
    let before = 0;
    let after = 0;
    for (let i = 0; i < 600; i++) {
      sim.step(tilt(0, 0.8));
      const b = physics(sim).getBall('b1');
      if (!b) break;
      const z = -b.pos.z; // level y
      if (z > -1.5 && z < 1.5) maxVy = Math.max(maxVy, Math.abs(b.vel.y));
      if (z < -0.3 && z > -0.6) before = Math.hypot(b.vel.x, b.vel.z);
      if (z > 0.3 && z < 0.6 && !after) after = Math.hypot(b.vel.x, b.vel.z);
      if (z > 1) break;
    }
    expect(before).toBeGreaterThan(1);
    expect(maxVy).toBeLessThan(0.3);
    expect(after).toBeGreaterThanOrEqual(0.9 * before);
  });

  it('fall, retry, then win', () => {
    const sim = new Simulation(lvl((d) => ((d.balls as { pos: number[] }[])[0]!.pos = [0, 3])));
    run(sim, tilt(1, 0), 3, (e) => e.type === 'levelFailed');
    expect(sim.status).toBe('failed');
    sim.restart();
    expect(physics(sim).getBall('b1')).toBeDefined();
    const ev = run(sim, tilt(0, 0.15), 8, (e) => e.type === 'levelWon');
    expect(ev.some((e) => e.type === 'ballFell')).toBe(false);
    expect(ev.find((e) => e.type === 'levelWon')).toMatchObject({ moves: 1 });
    expect(sim.status).toBe('won');
  });

  /** A second ball on its own short island, which tipping up drops off first. */
  const twoBalls = (minBalls?: number) =>
    lvl((d) => {
      (d.objects as unknown[]).push({ id: 'p3', type: 'path', pos: [3, -4], size: [2, 2] });
      (d.balls as unknown[]).push({ id: 'b2', pos: [3, -4] });
      if (minBalls) d.goal = { type: 'allBallsInGoals', minBalls };
    });
  const dropOne = (sim: Simulation) => {
    run(sim, tilt(0, 1), 3, (e) => e.type === 'ballFell');
    return run(sim, IDLE, 1);
  };

  it('one fall is allowed when minBalls says so: the other ball still wins', () => {
    // b1 starts near the goal; a gentle tilt down drops b2 off the bottom of its island, then b1 climbs in.
    const sim = new Simulation(
      lvl((d) => {
        (d.balls as { pos: number[] }[])[0]!.pos = [0, 3];
        (d.objects as unknown[]).push({ id: 'p3', type: 'path', pos: [3, -4], size: [2, 2] });
        (d.balls as unknown[]).push({ id: 'b2', pos: [3, -4] });
        d.goal = { type: 'allBallsInGoals', minBalls: 1 };
      }),
    );
    run(sim, tilt(0, -0.5), 4, (e) => e.type === 'ballFell');
    expect(ball(sim, 'b2').fell).toBe(true);
    expect(ball(sim, 'b1').fell).toBe(false);
    expect(sim.status).not.toBe('failed');
    // Steer b1 to the goal (y = 4.5): ease toward it, braking on its speed.
    let won = false;
    for (let i = 0; i < 12 * 120 && !won && sim.status !== 'failed'; i++) {
      const b = sim.physics.getBall('b1')!;
      const y = clamp1((4.5 + b.pos.z) * 0.6 - -b.vel.z * 0.9);
      won = sim.step(tilt(clamp1(-b.pos.x - b.vel.x), y)).some((e) => e.type === 'levelWon');
    }
    expect(won).toBe(true);
  });

  it('losing more balls than minBalls allows fails the level', () => {
    const sim = new Simulation(twoBalls(1));
    dropOne(sim);
    const ev = run(sim, tilt(1, 0), 3, (e) => e.type === 'levelFailed');
    expect(ball(sim, 'b1').fell).toBe(true);
    expect(ev.find((e) => e.type === 'levelFailed')).toMatchObject({ reason: 'fall' });
    expect(sim.status).toBe('failed');
  });

  it('a fall outranks a ball already in the goal', () => {
    // b1 sinks first; then b2 rolls off its island. A level that needs both fails, it never wins.
    const sim = new Simulation(
      lvl((d) => {
        (d.balls as { pos: number[] }[])[0]!.pos = [0, 3.6];
        (d.objects as unknown[]).push({ id: 'p3', type: 'path', pos: [3, -4], size: [2, 2] });
        (d.balls as unknown[]).push({ id: 'b2', pos: [3, -4] });
      }),
    );
    const ev = run(sim, tilt(0, 1), 4, (e) => e.type === 'levelFailed' || e.type === 'levelWon');
    const sunk = ev.findIndex((e) => e.type === 'ballCaptured' && e.ballId === 'b1');
    const fell = ev.findIndex((e) => e.type === 'ballFell' && e.ballId === 'b2');
    expect(sunk).toBeGreaterThanOrEqual(0);
    expect(fell).toBeGreaterThan(sunk);
    expect(ev.some((e) => e.type === 'levelWon')).toBe(false);
    expect(sim.status).toBe('failed');
  });

  it('the verdict counts a fall with the traps, before any goal', () => {
    // Falls are added to inTrap in the one verdict (simulation.ts), so a fall in the same step as a goal fails.
    expect(evaluateGoal({ minBalls: 2, ballCount: 2, inGoal: 1, inTrap: 1, checkpointsDone: true })).toBe('failed');
    expect(evaluateGoal({ minBalls: 1, ballCount: 2, inGoal: 1, inTrap: 1, checkpointsDone: true })).toBe('won');
  });

  it('old boards keep their walls', () => {
    const sim = new Simulation(WORLDS[0]!.levels[0]!);
    const ev = run(sim, tilt(1, 0), 5);
    expect(ev.some((e) => e.type === 'autoRestart' || e.type === 'levelFailed' || e.type === 'ballFell')).toBe(false);
  });

  it('a fall plays its own cue and buzz', () => {
    const r = react([{ type: 'ballFell', ballId: 'b1' }], lvl());
    expect(r.cues).toEqual([{ kind: 'fall' }]);
    expect(r.haptic).toEqual([60, 40, 60]);
  });
  it('a fast ball dropping into a gap does not pass through the next beam', () => {
    for (const speed of [3, 4, 5, 6]) {
      const sim = new Simulation(
        lvl((d) => {
          const o = d.objects as Record<string, unknown>[];
          o[1] = { id: 'p2', type: 'path', pos: [0, 3.5], size: [2, 5] };
          d.balls = [{ id: 'b1', pos: [0, -0.5] }];
        }),
      );
      physics(sim).setBallVelocity('b1', { x: 0, y: 0, z: -speed });
      for (let i = 0; i < 240; i++) {
        sim.step(IDLE);
        const t = physics(sim).getBall('b1')?.pos;
        if (!t) break;
        const ly = -t.z;
        // Over the far piece the ball is on top of it, never inside its wood.
        // (Below the beam, under -0.6 - r, it has simply fallen.)
        if (ly > 1.05 && ly < 6) expect(t.y > -0.6 - 0.25 && t.y < 0.2, `speed ${speed} step ${i}: y ${t.y}`).toBe(false);
      }
    }
  });
});
