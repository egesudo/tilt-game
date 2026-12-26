import { CONFIG } from '../config';
import type { Quat, Vec3 } from '../types';
import { GHOST_HZ, type Ghost } from './ghost';

export interface GhostBallState {
  pos: Vec3;
  rot: Quat;
  /** 0 on the surface … 1 fully sunk (hidden). */
  sink: number;
}

export interface GhostPose {
  tilt: { x: number; y: number };
  balls: GhostBallState[];
}

const PERIOD = 1000 / GHOST_HZ;

/**
 * Where on its own time axis a ghost is. A record ghost races the player, so it starts with the
 * player's timer. A solution ghost shows the way past movers and spinners, so it runs on the board
 * clock, offset by when its run began, and starts as soon as the level (re)starts. A race tape runs
 * on the race clock, which no restart of the player's resets.
 */
export function ghostClockMs(g: Ghost, kind: 'record' | 'solution' | 'race', simTimeMs: number, boardClockMs: number, raceMs = 0): number {
  if (kind === 'race') return raceMs;
  return kind === 'record' ? simTimeMs : boardClockMs - (g.startClockMs ?? 0);
}

function blank(n: number): GhostPose {
  return {
    tilt: { x: 0, y: 0 },
    balls: Array.from({ length: n }, () => ({ pos: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0, w: 1 }, sink: 0 })),
  };
}

/** The ghost at `timeMs` of play: linear position, normalised-lerp rotation, sinking after capture. */
export function ghostPoseAt(g: Ghost, timeMs: number, out: GhostPose = blank(g.ballIds.length)): GhostPose {
  const last = g.samples.length - 1;
  const f = Math.max(0, Math.min(last, timeMs / PERIOD));
  const i = Math.min(last, Math.floor(f));
  const j = Math.min(last, i + 1);
  const k = f - i;
  const a = g.samples[i];
  const b = g.samples[j];
  // A finished ghost is done steering: its gauge dot goes back to the centre.
  const ended = timeMs >= g.durationMs;
  out.tilt.x = ended ? 0 : a.tilt[0] + (b.tilt[0] - a.tilt[0]) * k;
  out.tilt.y = ended ? 0 : a.tilt[1] + (b.tilt[1] - a.tilt[1]) * k;
  for (let n = 0; n < g.ballIds.length; n++) {
    const pa = a.balls[n];
    const pb = b.balls[n];
    const o = out.balls[n];
    o.pos.x = pa.p[0] + (pb.p[0] - pa.p[0]) * k;
    o.pos.y = pa.p[1] + (pb.p[1] - pa.p[1]) * k;
    o.pos.z = pa.p[2] + (pb.p[2] - pa.p[2]) * k;
    // Shortest arc between the two rotations.
    const dot = pa.q[0] * pb.q[0] + pa.q[1] * pb.q[1] + pa.q[2] * pb.q[2] + pa.q[3] * pb.q[3];
    const s = dot < 0 ? -1 : 1;
    let qx = pa.q[0] + (s * pb.q[0] - pa.q[0]) * k;
    let qy = pa.q[1] + (s * pb.q[1] - pa.q[1]) * k;
    let qz = pa.q[2] + (s * pb.q[2] - pa.q[2]) * k;
    let qw = pa.q[3] + (s * pb.q[3] - pa.q[3]) * k;
    const len = Math.hypot(qx, qy, qz, qw) || 1;
    qx /= len; qy /= len; qz /= len; qw /= len;
    o.rot.x = qx; o.rot.y = qy; o.rot.z = qz; o.rot.w = qw;
    const cap = g.capturedAtMs[n];
    if (a.gone) o.sink = 1;
    else if (cap === null) o.sink = 0;
    else o.sink = Math.max(0, Math.min(1, (timeMs - cap) / CONFIG.sinkMs));
  }
  return out;
}
