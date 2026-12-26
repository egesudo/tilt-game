import { CONFIG } from '../config';
import type { LevelData } from '../level/schema';
import { starsFor } from '../rules/scoring';
import type { RollFloor } from '../sim/hits';
import type { SimEvent } from '../sim/simulation';
import { hitStrength, landStrength } from './levels';

export type Cue = (
  | { kind: 'knock'; surface: 'wood' | 'metal' | 'rubber' | 'ball'; strength: number }
  | { kind: 'land'; floor: RollFloor; strength: number }
  | { kind: 'bumper' | 'goal' | 'skim' | 'reject' | 'trap' | 'fall' | 'checkpoint' | 'goalsUnlocked' | 'record' }
  | { kind: 'win'; stars: 1 | 2 | 3 }
  /** Race (Plan 7b): a countdown beat (`go` on "Başla"), the rival's ball in, the rival's win. */
  | { kind: 'count'; go: boolean }
  | { kind: 'rivalGoal' | 'raceLost' }
) & { delayS?: number };

export interface Reaction {
  cues: Cue[];
  /** Vibration pattern (ms); the last one in a batch wins. */
  haptic: number[] | null;
  /** Camera shake strength, 0 = none. */
  shake: number;
  /** Level coordinates of a goal capture's particle ring. */
  burstAt: [number, number] | null;
}

/** What one step's events sound, buzz and look like (spec §7.1). Pure. */
export function react(events: SimEvent[], level: LevelData): Reaction {
  const r: Reaction = { cues: [], haptic: null, shake: 0, burstAt: null };
  const unlocked = events.some((e) => e.type === 'goalsUnlocked');
  for (const e of events) {
    switch (e.type) {
      case 'ballHit': {
        if (e.surface === 'floor') {
          const s = landStrength(e.speed);
          if (s > 0) r.cues.push({ kind: 'land', floor: e.floor, strength: s });
          break;
        }
        const s = hitStrength(e.speed);
        if (s <= 0) break;
        r.cues.push({ kind: 'knock', surface: e.surface, strength: s });
        if (s >= CONFIG.audio.shakeAt) r.shake = Math.max(r.shake, s);
        break;
      }
      case 'bumperHit':
        r.cues.push({ kind: 'bumper' });
        r.haptic = [10];
        break;
      case 'ballCaptured':
        if (e.kind === 'goal') {
          r.cues.push({ kind: 'goal' });
          r.haptic = [20];
          const h = level.holes.find((x) => x.id === e.holeId);
          if (h) r.burstAt = [h.pos[0], h.pos[1]];
        } else {
          r.cues.push({ kind: 'trap' });
          r.haptic = [60, 40, 60];
        }
        break;
      case 'ballFell':
        r.cues.push({ kind: 'fall' });
        r.haptic = [60, 40, 60];
        break;
      case 'ballSkimmed':
        r.cues.push({ kind: 'skim' });
        break;
      case 'ballRejected':
        r.cues.push({ kind: 'reject' });
        break;
      case 'checkpointCollected':
        if (!unlocked) r.cues.push({ kind: 'checkpoint' });
        break;
      case 'goalsUnlocked':
        r.cues.push({ kind: 'goalsUnlocked' });
        break;
      case 'levelWon':
        r.cues.push({ kind: 'win', stars: starsFor(e, level.par), delayS: CONFIG.audio.winDelayS });
        r.haptic = [30, 60, 30, 60, 90];
        break;
      default:
        break;
    }
  }
  return r;
}
