import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, type PhysicsWorld } from '../src/game/physics/world';
import { Simulation, type SimEvent } from '../src/game/sim/simulation';
import { validateLevel } from '../src/game/level/validate';
import type { LevelData } from '../src/game/level/schema';
import type { TiltInput } from '../src/game/types';
import { react } from '../src/game/feel/reactions';
import { WORLDS } from '../src/levels';
import { pathFixture } from './path-fixture';

beforeAll(() => initPhysics());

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

  it('one fall is allowed when minBalls says so', () => {
    const lenient = new Simulation(twoBalls(1));
    dropOne(lenient);
    expect(ball(lenient, 'b2').fell).toBe(true);
    expect(ball(lenient, 'b1').fell).toBe(false);
    expect(lenient.status).not.toBe('failed');
    const strict = new Simulation(twoBalls());
    const ev = dropOne(strict);
    expect(strict.status).toBe('failed');
    expect(ev.length).toBeGreaterThanOrEqual(0);
  });

  it('a fall outranks a goal in the same step', () => {
    // Fallen balls are judged with traps in the same verdict: with one ball fallen and one in the goal,
    // a level that needs both fails rather than wins.
    const sim = new Simulation(twoBalls());
    const ev = dropOne(sim);
    expect(ev.concat(run(sim, IDLE, 0.1)).some((e) => e.type === 'levelWon')).toBe(false);
    expect(sim.status).toBe('failed');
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
});
