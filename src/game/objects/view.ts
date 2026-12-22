import type * as THREE from 'three';
import type { Vec2 } from '../types';

/** Read-only per-object state the Simulation publishes for the renderer. */
export interface ObjectState {
  pos?: Vec2;
  rotDeg?: number;
  hitAtMs?: number;
  passed?: boolean;
  /** Goal holes: capped until every checkpoint is collected. */
  locked?: boolean;
}

/** A level object's visual: its scene graph plus optional per-frame update and cleanup. */
export interface ObjectView {
  root: THREE.Object3D;
  update?(state: ObjectState | undefined, now: number): void;
  /** Frees resources the view created for itself (shared Materials are freed by their owner). */
  dispose?(): void;
}
