import RAPIER from '@dimforge/rapier3d-compat';
import { CONFIG } from '../config';
import type { SurfaceMaterial } from '../level/schema';
import { surfaceProps } from '../objects/surface';
import type { FloorField } from '../objects/terrain';
import type { ColliderTag, RawContact } from '../sim/hits';
import type { Quat, Vec3 } from '../types';

let ready: Promise<void> | null = null;

/** Loads the Rapier WASM module once. */
export function initPhysics(): Promise<void> {
  ready ??= RAPIER.init();
  return ready;
}

export interface BoardSize {
  width: number;
  depth: number;
  wallHeight: number;
  /** 'path': no tray and no walls; the level adds its path pieces (Parkur). */
  floor?: 'board' | 'path';
}

export type StaticShape =
  | { kind: 'box'; center: Vec3; half: Vec3; rotY: number }
  | { kind: 'cylinder'; center: Vec3; halfHeight: number; radius: number }
  | { kind: 'hull'; points: Float32Array };

const yRotation = (rotY: number) => ({ x: 0, y: Math.sin(rotY / 2), z: 0, w: Math.cos(rotY / 2) });

export interface BallSurface {
  friction: number;
  restitution: number;
  linearDamping: number;
  angularDamping: number;
}

export const DEFAULT_BALL_SURFACE: BallSurface = {
  friction: CONFIG.ballFriction,
  restitution: CONFIG.ballRestitution,
  linearDamping: CONFIG.ballLinearDamping,
  angularDamping: CONFIG.ballAngularDamping,
};

export interface BallState {
  pos: Vec3;
  vel: Vec3;
  rot: Quat;
}

/** Static board world: the board never moves; tilt is applied through gravity. */
export class PhysicsWorld {
  private readonly world: RAPIER.World;
  private readonly balls = new Map<string, RAPIER.RigidBody>();
  private readonly kinematic = new Map<string, RAPIER.RigidBody>();
  /** Sound label of every collider, by handle. Read-only observation: it never changes the physics. */
  private readonly tags = new Map<number, ColliderTag>();
  /** Ball id by collider handle. */
  private readonly ballOf = new Map<number, string>();

  readonly hasTerrain: boolean;

  constructor(readonly board: BoardSize, floor?: FloorField) {
    this.world = new RAPIER.World({ x: 0, y: -CONFIG.gravity, z: 0 });
    this.world.timestep = CONFIG.physicsDt;
    this.hasTerrain = floor !== undefined;
    this.buildBoard(floor);
  }

  private buildBoard(floor?: FloorField): void {
    const { width: w, depth: d, wallHeight: h } = this.board;
    const t = CONFIG.wallThickness;
    const lidY = h + CONFIG.lidGap;
    if (this.board.floor === 'path') {
      // A floating path: the pieces are added with the level's objects; only the glass lid stays.
      this.addStaticBox({ x: 0, y: lidY + t / 2, z: 0 }, { x: w / 2 + t, y: t / 2, z: d / 2 + t }, 0, 0.1, 'lid');
      return;
    }
    if (floor) {
      // Heightfield over the playing area, with a solid safety slab under its deepest point.
      this.tag(
        this.world.createCollider(
          RAPIER.ColliderDesc.heightfield(floor.nz, floor.nx, floor.heights, { x: w, y: 1, z: d }, RAPIER.HeightFieldFlags.FIX_INTERNAL_EDGES)
            .setRestitution(0.1),
        ),
        'floor',
      );
      const slabTop = floor.min - 0.05;
      this.addStaticBox({ x: 0, y: slabTop - t / 2, z: 0 }, { x: w / 2 + t, y: t / 2, z: d / 2 + t }, 0, 0.1, 'floor');
    } else {
      // Floor: top surface at y = 0.
      this.addStaticBox({ x: 0, y: -t / 2, z: 0 }, { x: w / 2 + t, y: t / 2, z: d / 2 + t }, 0, 0.1, 'floor');
    }
    // Walls: inner faces exactly on the board edge, reaching below any pit.
    const foot = CONFIG.wallFootY;
    const wallHalfH = (lidY + t - foot) / 2;
    const wallY = foot + wallHalfH;
    this.addStaticBox({ x: w / 2 + t / 2, y: wallY, z: 0 }, { x: t / 2, y: wallHalfH, z: d / 2 + t }, 0);
    this.addStaticBox({ x: -w / 2 - t / 2, y: wallY, z: 0 }, { x: t / 2, y: wallHalfH, z: d / 2 + t }, 0);
    this.addStaticBox({ x: 0, y: wallY, z: d / 2 + t / 2 }, { x: w / 2 + t, y: wallHalfH, z: t / 2 }, 0);
    this.addStaticBox({ x: 0, y: wallY, z: -d / 2 - t / 2 }, { x: w / 2 + t, y: wallHalfH, z: t / 2 }, 0);
    // Invisible glass lid so balls never fly out at steep tilts.
    this.addStaticBox({ x: 0, y: lidY + t / 2, z: 0 }, { x: w / 2 + t, y: t / 2, z: d / 2 + t }, 0, 0.1, 'lid');
  }

  private tag(c: RAPIER.Collider, t: ColliderTag): RAPIER.Collider {
    this.tags.set(c.handle, t);
    return c;
  }

  addStaticBox(center: Vec3, halfExtents: Vec3, rotY: number, restitution: number = CONFIG.wallRestitution, tag: ColliderTag = 'wood'): void {
    const desc = RAPIER.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z)
      .setTranslation(center.x, center.y, center.z)
      .setRotation(yRotation(rotY))
      .setRestitution(restitution);
    this.tag(this.world.createCollider(desc), tag);
  }

  /**
   * The floating path's walking surface (top at y = 0), from its axis-aligned pieces (level pos/size).
   * One welded mesh, not a box per piece: separate boxes made a ball hop where two pieces touch.
   * The pieces' edges cut the plane into a grid; every cell inside a piece becomes two triangles
   * sharing the grid's vertices, so the mesh has no T-junctions and internal edges are smoothed.
   */
  addPathFloor(pieces: readonly { pos: readonly [number, number]; size: readonly [number, number] }[]): void {
    if (!pieces.length) return;
    const uniq = (v: number[]) => [...new Set(v.map((x) => Math.round(x * 1e6) / 1e6))].sort((a, b) => a - b);
    const xs = uniq(pieces.flatMap((p) => [p.pos[0] - p.size[0] / 2, p.pos[0] + p.size[0] / 2]));
    const ys = uniq(pieces.flatMap((p) => [p.pos[1] - p.size[1] / 2, p.pos[1] + p.size[1] / 2]));
    const inside = (x: number, y: number) =>
      pieces.some((p) => Math.abs(x - p.pos[0]) < p.size[0] / 2 && Math.abs(y - p.pos[1]) < p.size[1] / 2);
    const index = new Map<number, number>();
    const verts: number[] = [];
    const tris: number[] = [];
    const vert = (i: number, j: number) => {
      const key = j * xs.length + i;
      let v = index.get(key);
      if (v === undefined) {
        v = verts.length / 3;
        index.set(key, v);
        verts.push(xs[i]!, 0, ys[j] === 0 ? 0 : -ys[j]!);
      }
      return v;
    };
    for (let j = 0; j + 1 < ys.length; j++) {
      for (let i = 0; i + 1 < xs.length; i++) {
        if (!inside((xs[i]! + xs[i + 1]!) / 2, (ys[j]! + ys[j + 1]!) / 2)) continue;
        const a = vert(i, j);
        const b = vert(i + 1, j);
        const c = vert(i + 1, j + 1);
        const d = vert(i, j + 1);
        tris.push(a, b, c, a, c, d); // wound so the normal points up
      }
    }
    const desc = RAPIER.ColliderDesc.trimesh(new Float32Array(verts), new Uint32Array(tris), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setRestitution(0.1);
    this.tag(this.world.createCollider(desc), 'floor');
    // The beams' outer sides (Plan 8): a ball falling into a gap meets wood, not the inside of the next
    // beam. They stop just under the top, so a ball rolling over an edge or a seam never touches them.
    const T = 0.025;
    const top = -0.02;
    const bottom = -CONFIG.path.thickness;
    const hy = (top - bottom) / 2;
    const cy = (top + bottom) / 2;
    const cell = (i: number, j: number) =>
      i >= 0 && j >= 0 && i + 1 < xs.length && j + 1 < ys.length && inside((xs[i]! + xs[i + 1]!) / 2, (ys[j]! + ys[j + 1]!) / 2);
    const side = (x: number, y: number, hx: number, hz: number) => this.addStaticBox({ x, y: cy, z: y === 0 ? 0 : -y }, { x: hx, y: hy, z: hz }, 0);
    for (let j = 0; j + 1 < ys.length; j++) {
      for (let i = 0; i + 1 < xs.length; i++) {
        if (!cell(i, j)) continue;
        const [x0, x1, y0, y1] = [xs[i]!, xs[i + 1]!, ys[j]!, ys[j + 1]!];
        const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
        if (!cell(i - 1, j)) side(x0, my, T, (y1 - y0) / 2);
        if (!cell(i + 1, j)) side(x1, my, T, (y1 - y0) / 2);
        if (!cell(i, j - 1)) side(mx, y0, (x1 - x0) / 2, T);
        if (!cell(i, j + 1)) side(mx, y1, (x1 - x0) / 2, T);
      }
    }
  }

  /** Static obstacle with a surface material (walls, blocks, pillars, ramps…). */
  addStatic(shape: StaticShape, material: SurfaceMaterial = 'default', tag?: ColliderTag): RAPIER.Collider {
    let desc: RAPIER.ColliderDesc | null;
    switch (shape.kind) {
      case 'box':
        desc = RAPIER.ColliderDesc.cuboid(shape.half.x, shape.half.y, shape.half.z)
          .setTranslation(shape.center.x, shape.center.y, shape.center.z)
          .setRotation(yRotation(shape.rotY));
        break;
      case 'cylinder':
        desc = RAPIER.ColliderDesc.cylinder(shape.halfHeight, shape.radius).setTranslation(
          shape.center.x,
          shape.center.y,
          shape.center.z,
        );
        break;
      case 'hull':
        desc = RAPIER.ColliderDesc.convexHull(shape.points);
        break;
    }
    if (!desc) throw new Error('Degenerate collider shape');
    const s = surfaceProps(material);
    desc
      .setFriction(s.friction)
      .setRestitution(s.restitution)
      .setFrictionCombineRule(s.frictionRule)
      .setRestitutionCombineRule(s.restitutionRule);
    return this.tag(this.world.createCollider(desc), tag ?? (shape.kind === 'hull' ? 'ramp' : materialTag(material)));
  }

  /** Box driven by the simulation clock (movers, spinners). */
  addKinematicBox(id: string, center: Vec3, half: Vec3, rotY: number, material: SurfaceMaterial = 'default'): void {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(center.x, center.y, center.z).setRotation(yRotation(rotY)),
    );
    const s = surfaceProps(material);
    const c = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
        .setFriction(s.friction)
        .setRestitution(s.restitution)
        .setFrictionCombineRule(s.frictionRule)
        .setRestitutionCombineRule(s.restitutionRule),
      body,
    );
    this.tag(c, materialTag(material));
    this.kinematic.set(id, body);
  }

  /** Pose the body reaches at the end of the next step (moves smoothly, pushes balls). */
  setKinematicPose(id: string, center: Vec3, rotY: number): void {
    const body = this.kinematic.get(id);
    if (!body) return;
    body.setNextKinematicTranslation(center);
    body.setNextKinematicRotation(yRotation(rotY));
  }

  /** Teleports a kinematic body (restart). */
  resetKinematicPose(id: string, center: Vec3, rotY: number): void {
    const body = this.kinematic.get(id);
    if (!body) return;
    body.setTranslation(center, true);
    body.setRotation(yRotation(rotY), true);
    body.setNextKinematicTranslation(center);
    body.setNextKinematicRotation(yRotation(rotY));
  }

  setGravity(g: Vec3): void {
    this.world.gravity = { x: g.x, y: g.y, z: g.z };
  }

  step(): void {
    this.world.step();
  }

  addBall(id: string, pos: Vec3): void {
    if (this.balls.has(id)) this.removeBall(id);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setCcdEnabled(true)
        // Tilt only changes gravity, which never wakes a sleeping body: balls must stay awake.
        .setCanSleep(false)
        .setLinearDamping(CONFIG.ballLinearDamping)
        .setAngularDamping(CONFIG.ballAngularDamping),
    );
    const c = this.world.createCollider(
      RAPIER.ColliderDesc.ball(CONFIG.ballRadius)
        .setDensity(CONFIG.ballDensity)
        .setFriction(CONFIG.ballFriction)
        .setRestitution(CONFIG.ballRestitution),
      body,
    );
    this.tag(c, 'ball');
    this.ballOf.set(c.handle, id);
    this.balls.set(id, body);
  }

  /**
   * Changes how the ball meets the floor (zones). Low friction uses Min and high bounce uses Max,
   * so the zone value is the one that actually applies against the floor.
   */
  setBallSurface(id: string, s: BallSurface): void {
    const body = this.balls.get(id);
    if (!body) return;
    const c = body.collider(0);
    const Rule = RAPIER.CoefficientCombineRule;
    c.setFriction(s.friction);
    c.setFrictionCombineRule(s.friction < CONFIG.ballFriction ? Rule.Min : Rule.Average);
    c.setRestitution(s.restitution);
    c.setRestitutionCombineRule(s.restitution > CONFIG.ballRestitution ? Rule.Max : Rule.Average);
    body.setLinearDamping(s.linearDamping);
    body.setAngularDamping(s.angularDamping);
  }

  ballSurface(id: string): BallSurface | undefined {
    const body = this.balls.get(id);
    if (!body) return undefined;
    const c = body.collider(0);
    return { friction: c.friction(), restitution: c.restitution(), linearDamping: body.linearDamping(), angularDamping: body.angularDamping() };
  }

  ballMass(id: string): number {
    return this.balls.get(id)?.mass() ?? 0;
  }

  removeBall(id: string): void {
    const body = this.balls.get(id);
    if (!body) return;
    const h = body.collider(0).handle;
    this.tags.delete(h);
    this.ballOf.delete(h);
    this.world.removeRigidBody(body);
    this.balls.delete(id);
  }

  /** Colliders the ball touches after the last step, with the normal pointing into the ball. Reads only. */
  ballContacts(id: string): RawContact[] {
    const body = this.balls.get(id);
    if (!body) return [];
    const c = body.collider(0);
    const out: RawContact[] = [];
    this.world.contactPairsWith(c, (o) => {
      this.world.contactPair(c, o, (m, flipped) => {
        let touching = false;
        for (let i = 0; i < m.numContacts(); i++) if (m.contactDist(i) <= CONFIG.feel.touchDist) touching = true;
        if (!touching) return;
        const n = m.normal();
        // The manifold normal points from its first collider to its second.
        const k = flipped ? 1 : -1;
        out.push({
          key: String(o.handle),
          tag: this.tags.get(o.handle) ?? 'wood',
          normal: { x: n.x * k, y: n.y * k, z: n.z * k },
          otherBall: this.ballOf.get(o.handle),
        });
      });
    });
    return out;
  }

  getBall(id: string): BallState | undefined {
    const body = this.balls.get(id);
    if (!body) return undefined;
    const t = body.translation();
    const v = body.linvel();
    const r = body.rotation();
    return { pos: { x: t.x, y: t.y, z: t.z }, vel: { x: v.x, y: v.y, z: v.z }, rot: { x: r.x, y: r.y, z: r.z, w: r.w } };
  }

  setBallVelocity(id: string, v: Vec3): void {
    this.balls.get(id)?.setLinvel(v, true);
  }

  applyForce(id: string, f: Vec3): void {
    const body = this.balls.get(id);
    if (!body) return;
    // Forces are per-step impulses so they stay independent of Rapier's force accumulation.
    const dt = CONFIG.physicsDt;
    body.applyImpulse({ x: f.x * dt, y: f.y * dt, z: f.z * dt }, true);
  }

  resetBall(id: string, pos: Vec3): void {
    const body = this.balls.get(id);
    if (!body) return;
    body.setTranslation(pos, true);
    body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  get bodyCount(): number {
    return this.world.bodies.len();
  }

  dispose(): void {
    this.balls.clear();
    this.kinematic.clear();
    this.world.free();
  }
}

function materialTag(m: SurfaceMaterial): ColliderTag {
  return m === 'metal' ? 'metal' : m === 'rubber' ? 'rubber' : 'wood';
}
