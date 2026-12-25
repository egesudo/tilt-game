import type * as THREE from 'three';
import type { PlaceId } from '../places';
import type { LifeEffect } from './life';

/**
 * One kind of life drawn in a place. Its object hangs in a frame that follows the camera's position
 * (like the plates), authored at 60–140 units from the camera; the host scales that frame so the whole
 * band stays behind the board and in front of the plate.
 */
export interface LifeLayer {
  readonly id: string;
  object: THREE.Object3D;
  /** `yawDeg` is the place's current turn: layers fixed to the landscape turn with it. */
  update(nowMs: number, camPos: THREE.Vector3, yawDeg: number): void;
  /** An event effect starts one occurrence. */
  trigger?(nowMs: number): void;
  /** How many of its things are moving now (debug). */
  active?(): number;
  dispose(): void;
}

export type LifeFactory = (effect: LifeEffect, seed: number) => LifeLayer;

const REGISTRY = new Map<string, LifeFactory>();

/** Tasks 6–8 add each place's layers here, one factory per effect id. */
export function registerLife(place: PlaceId, effectId: string, factory: LifeFactory): void {
  REGISTRY.set(`${place}/${effectId}`, factory);
}

export function lifeFactory(place: PlaceId, effectId: string): LifeFactory | undefined {
  return REGISTRY.get(`${place}/${effectId}`);
}
