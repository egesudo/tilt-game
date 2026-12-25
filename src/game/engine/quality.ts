import { CONFIG } from '../config';

export type Tier = 'high' | 'low';

export interface QualityState {
  tier: Tier;
  dprCap: number;
}

/** `?quality=low|high` forces a tier (and turns the governor off); anything else → null. */
export function tierFromUrl(search: string): Tier | null {
  const q = new URLSearchParams(search).get('quality');
  return q === 'low' || q === 'high' ? q : null;
}

/** The tier a game starts on: `?quality=` wins, else reduced effects pick the low tier. */
export function startTier(forced: Tier | null, reduced: boolean): Tier {
  return forced ?? (reduced ? 'low' : 'high');
}

/** Downgrade ladder (Plan 7a): small DPR steps on the high tier, then the low tier, then DPR again. */
const LADDER: QualityState[] = [
  { tier: 'high', dprCap: CONFIG.look.tiers.high.maxDpr },
  { tier: 'high', dprCap: 2.5 },
  { tier: 'high', dprCap: 2 },
  { tier: 'high', dprCap: 1.75 },
  { tier: 'high', dprCap: 1.5 },
  { tier: 'low', dprCap: CONFIG.look.tiers.low.maxDpr },
  { tier: 'low', dprCap: 1.25 },
  { tier: 'low', dprCap: 1 },
];

/** Below this a sharp (≥ 2×) screen is not taken: 1× on such a screen is what reads as jagged. */
const SHARP_FLOOR = 1.25;

/** FXAA smooths edges only where MSAA alone is not enough: the low tier under 2×. */
export function needsFxaa(tier: Tier, effectiveDpr: number): boolean {
  return tier === 'low' && effectiveDpr < 2;
}

/**
 * Steps quality down when frames stay slow; never steps up, so it cannot oscillate.
 * Steps that would change nothing on this device (DPR already below the cap) are skipped.
 */
export class QualityGovernor {
  private index: number;
  private slowMs = 0;
  /** The fps that caused the latest step down; null until one happens. */
  lastDropFps: number | null = null;

  constructor(start: Tier, private readonly deviceDpr: number) {
    this.index = LADDER.findIndex((s) => s.tier === start);
  }

  get state(): QualityState {
    return { ...LADDER[this.index] };
  }

  /** One fps measurement covering `dtMs`; returns the new state only when it changes. */
  sample(fps: number, dtMs: number): QualityState | null {
    const g = CONFIG.look.governor;
    if (dtMs > g.maxGapMs || fps >= g.minFps) {
      this.slowMs = 0; // a gap is a hidden tab or a pause, not a slow device
      return null;
    }
    this.slowMs += dtMs;
    if (this.slowMs < g.windowMs) return null;
    this.slowMs = 0;
    const cur = LADDER[this.index];
    const eff = (s: QualityState) => Math.min(this.deviceDpr, s.dprCap);
    for (let i = this.index + 1; i < LADDER.length; i++) {
      const s = LADDER[i];
      if (this.deviceDpr >= 2 && s.dprCap < SHARP_FLOOR) break;
      if (s.tier !== cur.tier || eff(s) !== eff(cur)) {
        this.index = i;
        this.lastDropFps = fps;
        return this.state;
      }
    }
    return null;
  }
}
