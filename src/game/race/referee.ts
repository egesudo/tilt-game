import { CONFIG } from '../config';
import type { SimEvent } from '../sim/simulation';
import type { RivalRun } from './rival';

export type RacePhase = 'intro' | 'countdown' | 'running' | 'won' | 'lost';
export type RaceSignal =
  | { type: 'count'; n: 3 | 2 | 1 | 0 } // 0 = "Başla"
  | { type: 'playerRestart' }
  | { type: 'rivalGoal'; ballId: string }
  | { type: 'raceWon'; youMs: number; rivalMs: number }
  | { type: 'raceLost'; rivalMs: number };

const EPS = 1e-6;

/**
 * The race's rules (spec §5.3, §5.5), pure: the countdown once the rival is ready and the open camera move
 * is done, then the race clock; the player's trap or fall restarts only the player; whoever is in first
 * wins, and a tie in one step goes to the rival (its finish is checked before the player's step).
 */
export class RaceReferee {
  private rival: RivalRun | null = null;
  private state: RacePhase = 'intro';
  private clock = 0;
  private counted = 0;
  private count: 3 | 2 | 1 | 0 | null = null;
  private goals = new Set<number>();

  setRival(run: RivalRun): void {
    this.rival = run;
  }

  get phase(): RacePhase {
    return this.state;
  }

  /** Race clock: 0 until "Başla", then fixed-step time. */
  get clockMs(): number {
    return this.clock;
  }

  get countdown(): 3 | 2 | 1 | 0 | null {
    return this.count;
  }

  /** Before the sim step. The sim may step only when the phase is 'running' afterwards. */
  tick(dtMs: number, introDone: boolean): RaceSignal[] {
    const rival = this.rival;
    if (!rival) return [];
    if (this.state === 'intro') {
      if (!introDone) return [];
      this.state = 'countdown';
      this.count = 3;
      return [{ type: 'count', n: 3 }];
    }
    if (this.state === 'countdown') {
      this.counted += dtMs;
      const step = CONFIG.race.countdownStepMs;
      const out: RaceSignal[] = [];
      for (const n of [2, 1, 0] as const) {
        if (this.count !== null && n < this.count && this.counted + EPS >= (3 - n) * step) {
          this.count = n;
          out.push({ type: 'count', n });
        }
      }
      if (this.count === 0) this.state = 'running';
      return out;
    }
    if (this.state !== 'running') return [];
    this.clock += dtMs;
    const out: RaceSignal[] = [];
    rival.ghost.capturedAtMs.forEach((at, i) => {
      if (at !== null && !this.goals.has(i) && this.clock + EPS >= at) {
        this.goals.add(i);
        out.push({ type: 'rivalGoal', ballId: rival.ghost.ballIds[i]! });
      }
    });
    if (this.clock + EPS >= rival.finishMs) {
      this.state = 'lost';
      out.push({ type: 'raceLost', rivalMs: rival.finishMs });
    }
    return out;
  }

  /** After the sim step, with its events. */
  onSim(events: SimEvent[]): RaceSignal[] {
    if (this.state !== 'running' || !this.rival) return [];
    if (events.some((e) => e.type === 'levelWon')) {
      this.state = 'won';
      return [{ type: 'raceWon', youMs: this.clock, rivalMs: this.rival.finishMs }];
    }
    if (events.some((e) => e.type === 'levelFailed')) return [{ type: 'playerRestart' }];
    return [];
  }
}
