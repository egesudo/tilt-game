import { isPathBoard, pathPieces } from '../level/path';
import { CONFIG } from '../config';
import { gravityFromTilt, stepTilt, targetTilt } from '../engine/tilt';
import type { BallColor, BoosterObject, BumperObject, CheckpointObject, HillObject, LevelData, MoverObject, SpinnerObject, ZoneMaterial, ZoneObject } from '../level/schema';
import { addObjectPhysics, boardToWorld, type ObjectState } from '../objects';
import { buildFloorField, hillsOf, terrainHeight } from '../objects/terrain';
import { DEFAULT_BALL_SURFACE, PhysicsWorld, type BallSurface } from '../physics/world';
import { pointInRect, zoneAt } from '../rules/zones';
import { bumperKick } from '../rules/bumper';
import { evaluateHole } from '../rules/capture';
import { CheckpointSet } from '../rules/checkpoints';
import { evaluateGoal, holeAccepts } from '../rules/goals';
import { HitTracker, rollFloorOf, type HitSurface, type RawContact, type RollFloor } from './hits';
import { moverPose, spinnerAngleDeg } from './kinematics';
import { moverHeight } from '../objects/mover';
import { MoveCounter } from '../rules/moves';
import type { Quat, TiltInput, TiltVec, Vec3 } from '../types';

export type SimStatus = 'ready' | 'playing' | 'won' | 'failed';

/** Per-ball rolling data for sound. */
export interface BallFeel {
  id: string;
  speed: number;
  grounded: boolean;
  floor: RollFloor;
}

export type SimEvent =
  | { type: 'ballCaptured'; ballId: string; holeId: string; kind: 'goal' | 'trap' }
  | { type: 'ballSkimmed'; ballId: string; holeId: string }
  | { type: 'bumperHit'; objectId: string; ballId: string }
  /** Observation only (sound): a new contact with a wall, an obstacle, another ball or the floor. */
  | { type: 'ballHit'; ballId: string; surface: HitSurface; speed: number; floor: RollFloor }
  | { type: 'ballRejected'; ballId: string; holeId: string }
  | { type: 'checkpointCollected'; objectId: string; remaining: number }
  | { type: 'goalsUnlocked' }
  /** A ball got out of the board (should never happen): the level silently starts over. */
  | { type: 'autoRestart' }
  | { type: 'levelWon'; timeMs: number; moves: number }
  | { type: 'ballFell'; ballId: string }
  | { type: 'levelFailed'; reason: 'trap' | 'fall'; timeMs: number; moves: number };

export interface SimBall {
  id: string;
  pos: Vec3;
  rot: Quat;
  /** Out of play: sunk into a hole, or (with `fell`) dropped off a floating path. */
  captured: boolean;
  /** Dropped off the path (Parkur); judged like a trap. */
  fell: boolean;
  capturedIn?: string;
  capturedAtMs?: number;
  color?: BallColor;
}

const deg2rad = (d: number) => (d * Math.PI) / 180;

function surfaceFor(z: ZoneMaterial | 'none'): BallSurface {
  return z === 'none' ? DEFAULT_BALL_SURFACE : { ...DEFAULT_BALL_SURFACE, ...CONFIG.zones[z] };
}
const CAPTURE = {
  captureSpeed: CONFIG.captureSpeed,
  pullRadiusFactor: CONFIG.holePullRadiusFactor,
  pullForce: CONFIG.holePullForce,
};

/** Headless game state: physics + tilt + rules. No DOM, no rendering. */
export class Simulation {
  private readonly world: PhysicsWorld;
  private readonly moveCounter = new MoveCounter(CONFIG.moveReleaseMs);
  private readonly ballState = new Map<string, SimBall>();
  private readonly maxTiltRad: number;
  private readonly g: number;
  private state: SimStatus = 'ready';
  private time = 0;
  private tiltVec: TiltVec = { x: 0, y: 0 };
  /** Ball/goal-hole pairs where the ball is currently over the hole without dropping. */
  private readonly over = new Set<string>();
  private readonly objState = new Map<string, ObjectState>();
  private readonly bumpers: BumperObject[];
  private readonly hills: HillObject[];
  /** Parkur: a floating path with no walls, where a ball can fall. */
  private readonly isPath: boolean;
  private readonly holeKind = new Map<string, 'goal' | 'trap'>();
  private readonly rings: CheckpointObject[];
  private readonly checkpoints: CheckpointSet | null;
  /** Ball/ring pairs where the ball centre is currently inside the ring. */
  private readonly inRing = new Set<string>();
  private readonly movers: MoverObject[];
  private readonly spinners: SpinnerObject[];
  private readonly zones: ZoneObject[];
  private readonly boosters: BoosterObject[];
  /** Zone each ball currently stands in ('none' = plain floor). */
  private readonly ballZone = new Map<string, ZoneMaterial | 'none'>();
  /** Ball/bumper pair → object-clock time of the last kick. */
  private readonly lastKick = new Map<string, number>();
  private readonly hits = new HitTracker();
  /** Rolling floor under each grounded ball after the last step (absent = airborne). */
  private readonly ground = new Map<string, RollFloor>();
  /** Object clock (ms): runs from load/restart regardless of the first move. */
  private clock = 0;

  constructor(readonly level: LevelData) {
    this.hills = hillsOf(level.objects);
    for (const h of level.holes) this.holeKind.set(h.id, h.kind);
    const floor = this.hills.length
      ? buildFloorField(level.board.width, level.board.depth, this.hills, CONFIG.terrainCellsPerUnit)
      : undefined;
    this.isPath = isPathBoard(level);
    this.world = new PhysicsWorld(level.board, floor);
    this.maxTiltRad = deg2rad(level.board.maxTiltDeg);
    this.g = CONFIG.gravity * (level.board.gravityScale ?? 1);
    for (const o of level.objects) addObjectPhysics(this.world, o);
    if (this.isPath) this.world.addPathFloor(pathPieces(level));
    this.bumpers = level.objects.filter((o): o is BumperObject => o.type === 'bumper');
    this.movers = level.objects.filter((o): o is MoverObject => o.type === 'mover');
    this.spinners = level.objects.filter((o): o is SpinnerObject => o.type === 'spinner');
    this.zones = level.objects.filter((o): o is ZoneObject => o.type === 'zone');
    this.boosters = level.objects.filter((o): o is BoosterObject => o.type === 'booster');
    const wanted = level.goal.checkpoints ?? [];
    this.rings = level.objects.filter((o): o is CheckpointObject => o.type === 'checkpoint' && wanted.includes(o.id));
    this.checkpoints = wanted.length ? new CheckpointSet(wanted) : null;
    this.publishLocks();
    this.publishKinematics(0);
    this.placeBalls();
  }

  private startPos(pos: [number, number]): Vec3 {
    return boardToWorld(pos, terrainHeight(this.hills, pos[0], pos[1]) + CONFIG.ballRadius);
  }

  private placeBalls(): void {
    for (const b of this.level.balls) {
      const pos = this.startPos(b.pos);
      if (this.world.getBall(b.id)) this.world.resetBall(b.id, pos);
      else this.world.addBall(b.id, pos);
      this.ballState.set(b.id, { id: b.id, pos, rot: { x: 0, y: 0, z: 0, w: 1 }, captured: false, fell: false, color: b.color });
    }
  }

  step(input: TiltInput): SimEvent[] {
    if (this.state === 'won' || this.state === 'failed') return [];
    const dt = CONFIG.physicsDt;
    const events: SimEvent[] = [];

    this.moveCounter.update(input.engaged, dt * 1000, input.instantRelease);
    if (this.state === 'ready' && this.moveCounter.count > 0) this.state = 'playing';
    if (this.state === 'playing') this.time += dt * 1000;

    // Until the first real move the board stays flat: sensor jitter must not roll the ball off the clock.
    const target = this.state === 'ready' ? { x: 0, y: 0 } : targetTilt(input, this.maxTiltRad);
    this.tiltVec = stepTilt(this.tiltVec, target, dt, deg2rad(CONFIG.maxTiltSpeedDeg));
    this.world.setGravity(gravityFromTilt(this.tiltVec, this.g));
    this.driveKinematics((this.clock + dt * 1000) / 1000, false);
    this.applyFloor();
    const velBefore = new Map<string, Vec3>();
    for (const b of this.ballState.values()) {
      const p = b.captured ? undefined : this.world.getBall(b.id);
      if (p) velBefore.set(b.id, p.vel);
    }
    this.world.step();
    this.clock += dt * 1000;
    this.observeContacts(events, velBefore);
    this.applyBumpers(events);

    if (this.isPath) {
      for (const ball of this.ballState.values()) {
        if (ball.captured) continue;
        const p = this.world.getBall(ball.id);
        if (!p || p.pos.y > -CONFIG.path.fallDepth) continue;
        ball.captured = true;
        ball.fell = true;
        ball.pos = p.pos;
        ball.capturedAtMs = this.time;
        this.world.removeBall(ball.id);
        this.hits.forget(ball.id);
        this.ground.delete(ball.id);
        events.push({ type: 'ballFell', ballId: ball.id });
      }
    } else if (this.anyBallOutside()) {
      this.restart();
      return [{ type: 'autoRestart' }];
    }

    for (const ball of this.ballState.values()) {
      if (ball.captured) continue;
      const phys = this.world.getBall(ball.id);
      if (!phys) continue;
      ball.pos = phys.pos;
      ball.rot = phys.rot;
      for (const hole of this.level.holes) {
        const key = `${ball.id}:${hole.id}`;
        const inside = Math.hypot(phys.pos.x - hole.pos[0], phys.pos.z + hole.pos[1]) < hole.radius;
        const entered = inside && !this.over.has(key);
        if (inside) this.over.add(key);
        else this.over.delete(key);
        // A capped goal hole is solid floor until every checkpoint is collected.
        if (hole.kind === 'goal' && this.goalsLocked) continue;
        // A coloured goal hole only opens for its own colour: other balls roll over it.
        if (!holeAccepts(hole, ball)) {
          if (entered) events.push({ type: 'ballRejected', ballId: ball.id, holeId: hole.id });
          continue;
        }
        const v = evaluateHole(phys, hole, CAPTURE);
        if (v.kind === 'capture') {
          ball.captured = true;
          ball.capturedIn = hole.id;
          ball.capturedAtMs = this.time;
          ball.pos = { x: hole.pos[0], y: phys.pos.y, z: hole.pos[1] === 0 ? 0 : -hole.pos[1] };
          this.world.removeBall(ball.id);
          this.hits.forget(ball.id);
          this.ground.delete(ball.id);
          events.push({ type: 'ballCaptured', ballId: ball.id, holeId: hole.id, kind: hole.kind });
          break;
        }
        if (v.kind === 'pull') this.world.applyForce(ball.id, v.force);
        if (entered && hole.kind === 'goal') events.push({ type: 'ballSkimmed', ballId: ball.id, holeId: hole.id });
      }
    }

    this.collectRings(events);

    // All captures of this step are judged together; a trap outranks a goal.
    let inGoal = 0;
    let inTrap = 0;
    let fell = 0;
    for (const b of this.ballState.values()) {
      if (b.fell) fell++;
      if (!b.capturedIn) continue;
      if (this.holeKind.get(b.capturedIn) === 'trap') inTrap++;
      else inGoal++;
    }
    const verdict = evaluateGoal({
      minBalls: this.level.goal.minBalls ?? this.level.balls.length,
      ballCount: this.level.balls.length,
      inGoal,
      inTrap: inTrap + fell,
      checkpointsDone: !this.goalsLocked,
    });
    if (verdict === 'failed') {
      this.state = 'failed';
      events.push({ type: 'levelFailed', reason: fell ? 'fall' : 'trap', timeMs: this.time, moves: this.moves });
    } else if (verdict === 'won') {
      this.state = 'won';
      events.push({ type: 'levelWon', timeMs: this.time, moves: this.moves });
    }
    return events;
  }

  /** Backstop for levels that slip past validation: any ball beyond the walls or under the floor. */
  private anyBallOutside(): boolean {
    const { width, depth } = this.level.board;
    const margin = CONFIG.wallThickness;
    for (const ball of this.ballState.values()) {
      if (ball.captured) continue;
      const p = this.world.getBall(ball.id)?.pos;
      if (!p) continue;
      if (Math.abs(p.x) > width / 2 + margin || Math.abs(p.z) > depth / 2 + margin || p.y < CONFIG.wallFootY) return true;
    }
    return false;
  }

  private get goalsLocked(): boolean {
    return this.checkpoints !== null && !this.checkpoints.done;
  }

  holeLocked(id: string): boolean {
    return this.holeKind.get(id) === 'goal' && this.goalsLocked;
  }

  private publishLocks(): void {
    for (const [id, kind] of this.holeKind) if (kind === 'goal') this.objState.set(id, { locked: this.goalsLocked });
  }

  private collectRings(events: SimEvent[]): void {
    if (!this.checkpoints) return;
    const wasLocked = this.goalsLocked;
    for (const ball of this.ballState.values()) {
      if (ball.captured) continue;
      for (const r of this.rings) {
        const key = `${ball.id}:${r.id}`;
        const inside = Math.hypot(ball.pos.x - r.pos[0], ball.pos.z + r.pos[1]) < r.radius;
        if (!inside) {
          this.inRing.delete(key);
          continue;
        }
        if (this.inRing.has(key)) continue;
        this.inRing.add(key);
        if (this.checkpoints.collect(r.id)) {
          this.objState.set(r.id, { ...this.objState.get(r.id), passed: true });
          events.push({ type: 'checkpointCollected', objectId: r.id, remaining: this.checkpoints.remaining });
        }
      }
    }
    if (wasLocked && !this.goalsLocked) {
      this.publishLocks();
      events.push({ type: 'goalsUnlocked' });
    }
  }

  /** Zone surfaces and booster pushes, from each ball's current position. */
  private applyFloor(): void {
    if (this.zones.length === 0 && this.boosters.length === 0) return;
    for (const ball of this.ballState.values()) {
      if (ball.captured) continue;
      const phys = this.world.getBall(ball.id);
      if (!phys) continue;
      const p: [number, number] = [phys.pos.x, -phys.pos.z];
      const z = zoneAt(this.zones, p) ?? 'none';
      if (this.ballZone.get(ball.id) !== z) {
        this.ballZone.set(ball.id, z);
        this.world.setBallSurface(ball.id, surfaceFor(z));
      }
      for (const b of this.boosters) {
        if (!pointInRect(p, b)) continue;
        const a = (b.rotDeg * Math.PI) / 180;
        const f = this.world.ballMass(ball.id) * CONFIG.boosterAccel;
        // Local +y rotated counter-clockwise: (−sin a, cos a) in level space → world (x, −y).
        this.world.applyForce(ball.id, { x: -Math.sin(a) * f, y: 0, z: -Math.cos(a) * f });
      }
    }
  }

  /** Moves every mover/spinner to its pose at `tSec`; `teleport` for load/restart. */
  private driveKinematics(tSec: number, teleport: boolean): void {
    const wallH = this.level.board.wallHeight;
    for (const m of this.movers) {
      const p = moverPose(m, tSec);
      const c = { x: p.pos[0], y: moverHeight(m, wallH) / 2, z: -p.pos[1] };
      const r = (p.rotDeg * Math.PI) / 180;
      if (teleport) this.world.resetKinematicPose(m.id, c, r);
      else this.world.setKinematicPose(m.id, c, r);
    }
    for (const s of this.spinners) {
      const a = spinnerAngleDeg(s, tSec);
      const c = { x: s.pos[0], y: (s.height ?? CONFIG.spinnerHeight) / 2, z: -s.pos[1] };
      if (teleport) this.world.resetKinematicPose(s.id, c, (a * Math.PI) / 180);
      else this.world.setKinematicPose(s.id, c, (a * Math.PI) / 180);
    }
    this.publishKinematics(tSec);
  }

  private publishKinematics(tSec: number): void {
    for (const m of this.movers) {
      const p = moverPose(m, tSec);
      this.objState.set(m.id, { ...this.objState.get(m.id), pos: p.pos, rotDeg: p.rotDeg });
    }
    for (const s of this.spinners) {
      this.objState.set(s.id, { ...this.objState.get(s.id), rotDeg: spinnerAngleDeg(s, tSec) });
    }
  }

  private applyBumpers(events: SimEvent[]): void {
    if (this.bumpers.length === 0) return;
    for (const ball of this.ballState.values()) {
      if (ball.captured) continue;
      const phys = this.world.getBall(ball.id);
      if (!phys) continue;
      for (const b of this.bumpers) {
        const key = `${ball.id}:${b.id}`;
        const last = this.lastKick.get(key);
        if (last !== undefined && this.clock - last < CONFIG.bumperCooldownMs) continue;
        const v = bumperKick(phys, b, CONFIG.ballRadius, CONFIG.bumperKickSpeed);
        if (!v) continue;
        this.world.setBallVelocity(ball.id, v);
        this.lastKick.set(key, this.clock);
        this.objState.set(b.id, { ...this.objState.get(b.id), hitAtMs: this.clock });
        events.push({ type: 'bumperHit', objectId: b.id, ballId: ball.id });
      }
    }
  }

  restart(): void {
    this.clock = 0;
    this.hits.clear();
    this.ground.clear();
    this.lastKick.clear();
    this.objState.clear();
    this.driveKinematics(0, true);
    for (const id of this.ballZone.keys()) this.world.setBallSurface(id, DEFAULT_BALL_SURFACE);
    this.ballZone.clear();
    this.checkpoints?.reset();
    this.inRing.clear();
    this.publishLocks();
    this.state = 'ready';
    this.time = 0;
    this.tiltVec = { x: 0, y: 0 };
    this.moveCounter.reset();
    this.over.clear();
    this.world.setGravity(gravityFromTilt(this.tiltVec, this.g));
    this.placeBalls();
  }

  get status(): SimStatus {
    return this.state;
  }

  get timeMs(): number {
    return this.time;
  }

  get moves(): number {
    return this.moveCounter.count;
  }

  get tilt(): TiltVec {
    return this.tiltVec;
  }

  /** Per-object state for animated or reactive objects (movers, bumpers, checkpoints). */
  objectStates(): ReadonlyMap<string, ObjectState> {
    return this.objState;
  }

  balls(): SimBall[] {
    return [...this.ballState.values()];
  }

  /** Speed, ground contact and rolling floor of every free ball (for sound). Reads only. */
  feel(): BallFeel[] {
    const out: BallFeel[] = [];
    for (const b of this.ballState.values()) {
      const p = b.captured ? undefined : this.world.getBall(b.id);
      if (!p) continue;
      const floor = this.ground.get(b.id);
      out.push({ id: b.id, speed: Math.hypot(p.vel.x, p.vel.y, p.vel.z), grounded: floor !== undefined, floor: floor ?? 'felt' });
    }
    return out;
  }

  /** Sound observation: hits from new contacts, and each ball's ground. Never changes the physics. */
  private observeContacts(events: SimEvent[], velBefore: Map<string, Vec3>): void {
    const v = CONFIG.feel.verticalNormal;
    for (const ball of this.ballState.values()) {
      const vb = velBefore.get(ball.id);
      if (ball.captured || !vb) continue;
      const zone = this.ballZone.get(ball.id) ?? 'none';
      const contacts: RawContact[] = [];
      let best: RawContact | null = null;
      for (const c of this.world.ballContacts(ball.id)) {
        if (c.normal.y > v && (!best || c.normal.y > best.normal.y)) best = c;
        if (c.otherBall !== undefined) {
          // Ball–ball: only the ball whose id sorts first reports the pair.
          if (c.otherBall < ball.id) continue;
          const vo = velBefore.get(c.otherBall) ?? { x: 0, y: 0, z: 0 };
          contacts.push({ ...c, relVel: { x: vb.x - vo.x, y: vb.y - vo.y, z: vb.z - vo.z } });
        } else contacts.push(c);
      }
      const floor = best ? rollFloorOf(best.tag, zone) : undefined;
      if (floor) this.ground.set(ball.id, floor);
      else this.ground.delete(ball.id);
      for (const h of this.hits.update(ball.id, contacts, vb, this.clock)) {
        events.push({ type: 'ballHit', ballId: ball.id, surface: h.surface, speed: h.speed, floor: floor ?? 'felt' });
      }
    }
  }

  /** Speed of the fastest free ball (for HUD/debug and tutorial hints). */
  maxBallSpeed(): number {
    let m = 0;
    for (const b of this.ballState.values()) {
      const p = b.captured ? undefined : this.world.getBall(b.id);
      if (p) m = Math.max(m, Math.hypot(p.vel.x, p.vel.z));
    }
    return m;
  }

  get physics(): PhysicsWorld {
    return this.world;
  }

  dispose(): void {
    this.world.dispose();
  }
}
