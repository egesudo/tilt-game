import type { LevelData } from '../level/schema';
import type { Simulation } from '../sim/simulation';
import { GHOST_HZ, type Ghost, type GhostSample } from './ghost';
import { levelKey } from './key';

const PERIOD = 1000 / GHOST_HZ;
/** Sample times fall on physics steps (4 steps per sample); this absorbs float drift in sim.timeMs. */
const EPS = 1e-6;

/** Samples a run at GHOST_HZ on the `sim.timeMs` axis. Call `sample` after every fixed step. */
export class GhostRecorder {
  private samples: GhostSample[] = [];
  private startClock: number | undefined;
  private readonly key: string;

  constructor(private readonly level: LevelData) {
    this.key = levelKey(level);
  }

  /** `boardClockMs`: ms since the level (re)started, the clock movers run on; recorded as `startClockMs`. */
  sample(sim: Simulation, boardClockMs?: number): void {
    const st = sim.status;
    if (st === 'failed') return;
    const t = sim.timeMs;
    // The sim started over on its own (autoRestart) or before the first tilt: begin again.
    if (st === 'ready' || t + EPS < (this.samples.length - 1) * PERIOD) {
      this.samples.length = 0;
      this.startClock = undefined;
    }
    if (st === 'ready') {
      this.samples.push(snapshot(sim));
      return;
    }
    if (this.samples.length === 0) this.samples.push(snapshot(sim));
    if (this.startClock === undefined && boardClockMs !== undefined) this.startClock = Math.max(0, boardClockMs - t);
    while (t + EPS >= this.samples.length * PERIOD) this.samples.push(snapshot(sim));
  }

  finish(sim: Simulation): Ghost | null {
    if (sim.status !== 'won' || this.samples.length === 0) return null;
    const duration = sim.timeMs;
    const last = (this.samples.length - 1) * PERIOD;
    // The winning state closes the recording, on the next sample slot.
    if (last + EPS < duration) this.samples.push(snapshot(sim));
    const balls = sim.balls();
    const order = this.level.balls.map((b) => b.id);
    return {
      levelId: this.level.id,
      levelKey: this.key,
      durationMs: duration,
      ballIds: order,
      capturedAtMs: order.map((id) => balls.find((b) => b.id === id)?.capturedAtMs ?? null),
      ...(this.startClock !== undefined ? { startClockMs: this.startClock } : {}),
      samples: this.samples.slice(),
    };
  }

  reset(): void {
    this.samples.length = 0;
    this.startClock = undefined;
  }
}

/** The sim's balls and tilt now, as one ghost sample. */
export function snapshot(sim: Simulation): GhostSample {
  const byId = new Map(sim.balls().map((b) => [b.id, b]));
  return {
    tilt: [sim.tilt.x, sim.tilt.y],
    balls: sim.level.balls.map((lb) => {
      const b = byId.get(lb.id)!;
      return { p: [b.pos.x, b.pos.y, b.pos.z], q: [b.rot.x, b.rot.y, b.rot.z, b.rot.w] };
    }),
  };
}
