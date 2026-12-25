import type { Tier } from '../../engine/quality';
import type { PlaceId } from '../places';

/** Life events that may be heard (on the music bus): a flock, an eagle's cry, a meteor; a rock is too far to hear. */
export type LifeEventKind = 'birds' | 'eagle' | 'meteor' | 'rock';

/** One kind of life in a place: `count` things always moving, or an event every `everySec` (min, max) seconds. */
export interface LifeEffect {
  id: string;
  everySec?: [number, number];
  count?: number;
}

/** The high tier's life per place (spec §4.3); the low tier gets half (lifeFor). */
const LIFE: Record<PlaceId, LifeEffect[]> = {
  sky: [
    { id: 'cloudBanks', count: 18 },
    { id: 'veil', everySec: [25, 45] },
    { id: 'birds', everySec: [20, 40] },
    { id: 'sunGlow', count: 1 },
  ],
  mountain: [
    { id: 'rocks', everySec: [8, 15] },
    { id: 'eagle', everySec: [30, 60] },
    { id: 'sway', count: 1 },
    { id: 'cloudShadows', count: 3 },
  ],
  space: [
    { id: 'twinkle', count: 160 },
    { id: 'meteor', everySec: [10, 25] },
    { id: 'planet', count: 1 },
    { id: 'asteroids', count: 6 },
  ],
};

/** The event each effect makes, if any. */
const KIND: Record<string, LifeEventKind> = { birds: 'birds', eagle: 'eagle', meteor: 'meteor', rocks: 'rock' };

/** What lives in a place on this tier: nothing with reduced effects; half as much on the low tier. */
export function lifeFor(place: PlaceId, tier: Tier, reduced: boolean): LifeEffect[] {
  if (reduced) return [];
  return LIFE[place].map((e) => {
    if (tier === 'high') return { ...e };
    const o: LifeEffect = { id: e.id };
    if (e.count !== undefined) o.count = Math.ceil(e.count / 2);
    if (e.everySec) o.everySec = [e.everySec[0] * 2, e.everySec[1] * 2];
    return o;
  });
}

/** Ticks longer apart than this mean the tab slept or the game paused: the lost time is skipped. */
const GAP_MS = 1000;

/** Schedules a place's events with seeded randomness; after a long gap nothing fires late. */
export class LifeClock {
  private readonly next = new Map<string, number>();
  private last: number | null = null;
  private s: number;

  constructor(private readonly effects: LifeEffect[], seed: number) {
    this.s = seed >>> 0 || 1;
  }

  /** mulberry32 */
  private rand(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private schedule(id: string, [lo, hi]: [number, number], from: number): void {
    this.next.set(id, from + (lo + (hi - lo) * this.rand()) * 1000);
  }

  tick(nowMs: number): { id: string; kind?: LifeEventKind }[] {
    const fresh = this.last === null || nowMs - this.last > GAP_MS || nowMs < this.last;
    this.last = nowMs;
    const out: { id: string; kind?: LifeEventKind }[] = [];
    for (const e of this.effects) {
      if (!e.everySec) continue;
      if (fresh) {
        this.schedule(e.id, e.everySec, nowMs);
        continue;
      }
      if (nowMs >= this.next.get(e.id)!) {
        const k = KIND[e.id];
        out.push(k ? { id: e.id, kind: k } : { id: e.id });
        this.schedule(e.id, e.everySec, nowMs);
      }
    }
    return out;
  }
}
