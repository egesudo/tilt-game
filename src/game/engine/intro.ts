/** Camera moves that show the place: a level opens from far away and a win pulls back to it. */
export interface Pose {
  pos: [number, number, number];
  target: [number, number, number];
}

export interface CameraMove {
  kind: 'intro' | 'outro';
  startMs: number;
  durMs: number;
}

export type MoveReason = 'open' | 'restart' | 'won';

const INTRO_MS = 1500;
const OUTRO_MS = 1200;
/** The far view: this low above the board's plane and this much further away than the play view. */
const FAR_PITCH_DEG = 10;
const FAR_DIST = 1.4;
/** The far view looks at a point this far (× play distance) above the board, so the horizon sits mid-screen. */
const FAR_LIFT = 0.2;

export function moveFor(reason: MoveReason, reducedEffects: boolean, startMs: number): CameraMove | null {
  if (reducedEffects || reason === 'restart') return null;
  return reason === 'open' ? { kind: 'intro', startMs, durMs: INTRO_MS } : { kind: 'outro', startMs, durMs: OUTRO_MS };
}

/** The far view for a play pose: same side of the board, low and further back, the horizon in view. */
export function farPose(play: Pose): Pose {
  const [px, py, pz] = play.pos;
  const [tx, ty, tz] = play.target;
  const dx = px - tx, dy = py - ty, dz = pz - tz;
  const d = Math.hypot(dx, dy, dz);
  const flat = Math.hypot(dx, dz) || 1;
  const a = (FAR_PITCH_DEG * Math.PI) / 180;
  const r = d * FAR_DIST;
  const lift = d * FAR_LIFT;
  return {
    pos: [tx + (dx / flat) * r * Math.cos(a), ty + r * Math.sin(a), tz + (dz / flat) * r * Math.cos(a)],
    target: [tx, ty + lift, tz],
  };
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp3 = (a: number[], b: number[], t: number) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as [number, number, number];

/** Pose a fraction t (clamped to 0..1, eased in and out) of the way from `from` to `to`. */
export function blendPose(from: Pose, to: Pose, t: number): Pose {
  const c = Math.min(1, Math.max(0, t));
  if (c === 0) return from;
  if (c === 1) return to;
  const e = ease(c);
  return { pos: lerp3(from.pos, to.pos, e), target: lerp3(from.target, to.target, e) };
}

/**
 * Runs one move at a time. An intro never holds the player up: any input ends it at once (physics and
 * input run underneath all along). The win pull-back plays out and then holds the far view.
 */
export class CameraDirector {
  private move: CameraMove | null = null;
  private holdFar = false;

  get active(): boolean {
    return this.move !== null;
  }

  start(reason: MoveReason, reducedEffects: boolean, nowMs: number): void {
    this.move = moveFor(reason, reducedEffects, nowMs);
    this.holdFar = false;
  }

  /** The player tilted, tapped or pressed a key. */
  input(): void {
    if (this.move?.kind === 'intro') this.move = null;
  }

  pose(play: Pose, nowMs: number): Pose {
    if (this.holdFar) return farPose(play);
    const m = this.move;
    if (!m) return play;
    const t = (nowMs - m.startMs) / m.durMs;
    if (t >= 1) {
      this.move = null;
      this.holdFar = m.kind === 'outro';
      return this.holdFar ? farPose(play) : play;
    }
    const far = farPose(play);
    return m.kind === 'intro' ? blendPose(far, play, t) : blendPose(play, far, t);
  }
}
