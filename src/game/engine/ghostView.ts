import * as THREE from 'three';
import { CONFIG } from '../config';
import type { LevelData } from '../level/schema';
import { prefersReducedMotion } from '../look/motion';
import { BALL_HEX } from '../objects/materials';
import type { Ghost } from '../replay/ghost';
import type { GhostPose } from '../replay/pose';

export type GhostKind = 'record' | 'solution' | 'race';

/** Dots behind each solution-ghost ball; one every DOT_MS of wall time. */
const DOT_MS = 50;
const DOTS = Math.ceil(CONFIG.ghost.trailMs / DOT_MS);
/** A jump this long in one frame is a restart, not motion: the trail starts over. */
const JUMP = 1.5;

interface Dot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  at: number;
}

interface BallGhost {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  silver: boolean;
  dots: Dot[];
  next: number;
  lastDot: number;
  last: THREE.Vector3 | null;
}

/**
 * See-through balls replaying a recorded run. They sit in the board group, so they tilt with it,
 * never touch physics and cast no shadow. Owns its materials and the trail dot geometry, not `ballGeo`.
 */
export class GhostView {
  readonly root = new THREE.Group();
  private readonly dotGeo = new THREE.SphereGeometry(CONFIG.ballRadius * 0.28, 8, 6);
  private readonly ballsById = new Map<string, BallGhost>();
  private order: BallGhost[] = [];
  private kind: GhostKind = 'record';
  private readonly reduced = prefersReducedMotion();

  constructor(level: LevelData, ballGeo: THREE.BufferGeometry) {
    this.root.visible = false;
    for (const b of level.balls) {
      const color = b.color ?? 'silver';
      const mat = new THREE.MeshStandardMaterial({
        color: color === 'silver' ? CONFIG.ghost.record : BALL_HEX[color],
        transparent: true,
        opacity: CONFIG.ghost.opacity,
        depthWrite: false,
        metalness: 0.1,
        roughness: 0.4,
      });
      const mesh = new THREE.Mesh(ballGeo, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.renderOrder = CONFIG.look.layer.ghost;
      mesh.userData.part = 'ghost';
      this.root.add(mesh);
      const dots: Dot[] = [];
      for (let i = 0; i < DOTS; i++) {
        const dm = new THREE.MeshBasicMaterial({ color: mat.color, transparent: true, opacity: 0, depthWrite: false });
        const d = new THREE.Mesh(this.dotGeo, dm);
        d.visible = false;
        d.renderOrder = CONFIG.look.layer.ghost - 1;
        d.userData.part = 'trail';
        this.root.add(d);
        dots.push({ mesh: d, mat: dm, at: -Infinity });
      }
      this.ballsById.set(b.id, { mesh, mat, silver: color === 'silver', dots, next: 0, lastDot: -Infinity, last: null });
    }
  }

  /** Ghost ball meshes in `ballIds` order of the current ghost (level order without one). */
  balls(): THREE.Mesh[] {
    return (this.order.length ? this.order : [...this.ballsById.values()]).map((b) => b.mesh);
  }

  set(ghost: Ghost | null, kind: GhostKind): void {
    this.kind = kind;
    this.clearTrail();
    if (!ghost) {
      this.order = [];
      this.root.visible = false;
      return;
    }
    this.order = ghost.ballIds.map((id) => this.ballsById.get(id)).filter((b): b is BallGhost => !!b);
    for (const b of this.ballsById.values()) {
      if (b.silver) b.mat.color.setHex(kind === 'race' ? CONFIG.race.rivalColor : kind === 'solution' ? CONFIG.ghost.solution : CONFIG.ghost.record);
      b.mat.opacity = kind === 'race' ? CONFIG.race.rivalOpacity : CONFIG.ghost.opacity;
      for (const d of b.dots) d.mat.color.copy(b.mat.color);
      b.mesh.visible = this.order.includes(b);
    }
    this.root.visible = this.order.length > 0;
  }

  update(pose: GhostPose | null, now: number): void {
    if (!this.root.visible || !pose) return;
    const trail = this.kind === 'solution' && !this.reduced;
    this.order.forEach((b, i) => {
      const s = pose.balls[i];
      if (!s) return;
      const { mesh } = b;
      if (s.sink > 0) {
        mesh.position.set(s.pos.x, CONFIG.ballRadius - s.sink * 0.7, s.pos.z);
        mesh.scale.setScalar(1 - 0.35 * s.sink);
      } else {
        mesh.position.set(s.pos.x, s.pos.y, s.pos.z);
        mesh.scale.setScalar(1);
      }
      mesh.quaternion.set(s.rot.x, s.rot.y, s.rot.z, s.rot.w);
      mesh.visible = s.sink < 1;
      if (trail) this.trail(b, now, s.sink === 0);
    });
  }

  private trail(b: BallGhost, now: number, onSurface: boolean): void {
    const p = b.mesh.position;
    if (b.last && b.last.distanceTo(p) > JUMP) this.clearBall(b);
    b.last = (b.last ?? new THREE.Vector3()).copy(p);
    if (onSurface && now - b.lastDot >= DOT_MS) {
      const d = b.dots[b.next];
      b.next = (b.next + 1) % b.dots.length;
      d.mesh.position.copy(p);
      d.at = now;
      b.lastDot = now;
    }
    for (const d of b.dots) {
      const age = (now - d.at) / CONFIG.ghost.trailMs;
      d.mesh.visible = age >= 0 && age < 1;
      d.mat.opacity = d.mesh.visible ? CONFIG.ghost.opacity * (1 - age) : 0;
    }
  }

  private clearBall(b: BallGhost): void {
    for (const d of b.dots) {
      d.at = -Infinity;
      d.mesh.visible = false;
    }
    b.lastDot = -Infinity;
    b.last = null;
  }

  private clearTrail(): void {
    for (const b of this.ballsById.values()) this.clearBall(b);
  }

  dispose(): void {
    for (const b of this.ballsById.values()) {
      b.mat.dispose();
      for (const d of b.dots) d.mat.dispose();
    }
    this.dotGeo.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}
