import * as THREE from 'three';
import type { Tier } from './quality';
import type { PlaceId } from '../places/places';
import { LifeClock, lifeFor, type LifeEventKind } from '../places/life/life';
import { lifeFactory, type LifeLayer } from '../places/life/layer';
import { VIEW } from '../places/life/common';

/** Layers are authored between these distances from the camera (spec §4.3). */
export const LIFE_NEAR = 60;
export const LIFE_FAR = 140;

/** Builds a place's life layers, runs their clock, and keeps them between the board and the plate. */
export class LifeHost {
  /** Follows the camera's position; scaled so LIFE_NEAR lands just behind the board. */
  readonly object = new THREE.Group();
  private layers: LifeLayer[] = [];
  private clock: LifeClock | null = null;
  private frozenAt: number | null = null;

  constructor() {
    this.object.name = 'life';
  }

  setPlace(id: PlaceId | null, tier: Tier, reduced: boolean): void {
    this.clear();
    if (!id) return;
    const effects = lifeFor(id, tier, reduced);
    const seed = (Math.random() * 2 ** 32) >>> 0;
    this.clock = new LifeClock(effects, seed);
    effects.forEach((e, i) => {
      const make = lifeFactory(id, e.id);
      if (!make) return;
      const layer = make(e, seed + i * 7919);
      this.layers.push(layer);
      this.object.add(layer.object);
    });
  }

  /**
   * `behindBoard` is the distance from the camera beyond which nothing can cover the board; the band
   * [LIFE_NEAR, LIFE_FAR] is scaled to start there. Returns the events that may be heard.
   */
  update(nowMs: number, camPos: THREE.Vector3, yawDeg: number, behindBoard: number, view?: { halfW: number; halfH: number }): LifeEventKind[] {
    if (view) Object.assign(VIEW, view);
    this.object.position.copy(camPos);
    this.object.scale.setScalar(behindBoard / LIFE_NEAR);
    const t = this.frozenAt ?? nowMs;
    const heard: LifeEventKind[] = [];
    if (this.frozenAt === null && this.clock) {
      for (const ev of this.clock.tick(nowMs)) {
        this.layers.find((l) => l.id === ev.id)?.trigger?.(nowMs);
        if (ev.kind) heard.push(ev.kind);
      }
    }
    for (const l of this.layers) l.update(t, camPos, yawDeg);
    return heard;
  }

  /** The farthest a layer reaches, for a given `behindBoard`: the plate must sit beyond it. */
  static reach(behindBoard: number): number {
    return (behindBoard * LIFE_FAR) / LIFE_NEAR;
  }

  ids(): string[] {
    return this.layers.map((l) => l.id);
  }

  active(id: string): number {
    return this.layers.find((l) => l.id === id)?.active?.() ?? 0;
  }

  trigger(id: string, nowMs: number): void {
    this.layers.find((l) => l.id === id)?.trigger?.(nowMs);
  }

  /** Debug: hold every layer at time `ms` (null resumes). */
  freeze(ms: number | null): void {
    this.frozenAt = ms;
  }

  private clear(): void {
    for (const l of this.layers) {
      l.object.removeFromParent();
      l.dispose();
    }
    this.layers = [];
    this.clock = null;
  }

  dispose(): void {
    this.clear();
    this.object.removeFromParent();
  }
}
