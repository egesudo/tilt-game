import { CONFIG } from '../config';
import type { ZoneMaterial } from '../level/schema';
import type { Vec3 } from '../types';

/** What a ball hit, for its sound: a wall material, another ball, or the floor (a landing). */
export type HitSurface = 'wood' | 'metal' | 'rubber' | 'ball' | 'floor';
/** Physics collider label. The lid and bumpers never make a hit sound (bumpers have their own event). */
export type ColliderTag = HitSurface | 'ramp' | 'lid' | 'bumper';
/** Rolling tone under a ball (spec §7.1). */
export type RollFloor = 'felt' | 'wood' | 'ice' | 'sand' | 'rubber';

export interface RawContact {
  /** Identifies the other collider. */
  key: string;
  tag: ColliderTag;
  /** Unit normal pointing from the other collider into the ball. */
  normal: Vec3;
  /** Ball–ball: own velocity minus the other ball's, both from before the step. */
  relVel?: Vec3;
  /** Set when the other collider is a ball. */
  otherBall?: string;
}

export function rollFloorOf(tag: ColliderTag, zone: ZoneMaterial | 'none'): RollFloor {
  switch (tag) {
    case 'floor':
      return zone === 'none' ? 'felt' : zone;
    case 'wood':
    case 'metal':
      return 'wood';
    case 'rubber':
      return 'rubber';
    default:
      return 'felt';
  }
}

/** Turns per-step contacts into hits: only a contact that is new this step, fast enough, outside the cooldown. */
export class HitTracker {
  private readonly touching = new Map<string, Set<string>>();
  private readonly lastHit = new Map<string, number>();

  update(ballId: string, contacts: RawContact[], velBefore: Vec3, clockMs: number): { surface: HitSurface; speed: number }[] {
    const prev = this.touching.get(ballId);
    const now = new Set<string>();
    const out: { surface: HitSurface; speed: number }[] = [];
    const v = CONFIG.feel.verticalNormal;
    for (const c of contacts) {
      now.add(c.key);
      if (prev?.has(c.key)) continue;
      if (c.tag === 'lid' || c.tag === 'bumper' || c.normal.y < -v) continue;
      const surface: HitSurface = c.tag === 'floor' || c.normal.y > v ? 'floor' : c.tag === 'ramp' ? 'wood' : c.tag;
      const rv = c.relVel ?? velBefore;
      const speed = Math.max(0, -(rv.x * c.normal.x + rv.y * c.normal.y + rv.z * c.normal.z));
      if (speed < CONFIG.feel.minSpeed) continue;
      const k = `${ballId}:${surface}`;
      const last = this.lastHit.get(k);
      if (last !== undefined && clockMs - last < CONFIG.feel.cooldownMs) continue;
      this.lastHit.set(k, clockMs);
      out.push({ surface, speed });
    }
    this.touching.set(ballId, now);
    return out;
  }

  forget(ballId: string): void {
    this.touching.delete(ballId);
    for (const k of [...this.lastHit.keys()]) if (k.startsWith(`${ballId}:`)) this.lastHit.delete(k);
  }

  clear(): void {
    this.touching.clear();
    this.lastHit.clear();
  }
}
