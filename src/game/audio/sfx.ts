import type { Cue } from '../feel/reactions';
import type { RollFloor } from '../sim/hits';
import { burst, env, filt, type Kit, modal, mtof, osc, rumble, thump } from './synth';

/** Impacts: decaying partials of the struck material, a contact click and the steel ball's own ping (reference page). */
const MAT = {
  wood: { f: 380, r: [1, 2.32, 3.9, 5.6], d: [0.11, 0.06, 0.035, 0.02], g: [1, 0.45, 0.28, 0.14], click: 3200, amp: 0.9, ping: 1 },
  metal: { f: 760, r: [1, 2.76, 5.4, 8.93], d: [0.55, 0.35, 0.22, 0.12], g: [1, 0.6, 0.4, 0.2], click: 5200, amp: 0.45, ping: 1 },
  rubber: { f: 120, r: [1, 1.9], d: [0.08, 0.045], g: [1, 0.4], click: 0, amp: 1, ping: 0 },
  small: { f: 720, r: [1, 2.4, 4.1], d: [0.05, 0.03, 0.018], g: [1, 0.4, 0.2], click: 3800, amp: 0.7, ping: 0.6 },
  ball: { f: 3100, r: [1, 2.7, 4.3], d: [0.04, 0.02, 0.012], g: [1, 0.5, 0.3], click: 6000, amp: 0.35, ping: 0 },
};
type Mat = keyof typeof MAT;

export function knock(k: Kit, s: number, m: Mat, t: number, fo?: number): void {
  const M = MAT[m];
  const f = (fo || M.f) * (1 + (Math.random() - 0.5) * 0.08);
  const out = filt(k.ctx, 'lowpass', 1200 + 5200 * s, 0.7, k.out);
  const a = M.amp * Math.pow(s, 1.3);
  modal(k, t, f, M.r, M.d.map((d) => d * (0.8 + 0.4 * s)), M.g, a * 0.5, out);
  if (M.click) burst(k, t, 0.004, 'bandpass', M.click, 0.8, a * 0.35, out);
  if (M.ping) osc(k, 'sine', 5800 + Math.random() * 600, t, 0.025, out, a * 0.05 * M.ping, 0.0005);
  if (m === 'rubber') thump(k, t, 150 * (0.8 + 0.4 * s), 70, a * 0.5, 0.12);
}

/** Music-box tine: a sine with a slightly detuned twin, its first bending-mode overtone and a pluck click. */
export function tine(k: Kit, m: number, t: number, a = 0.2, out: AudioNode = k.out): void {
  const f = mtof(m);
  const d = Math.min(2.4, 1.5 * Math.pow(1000 / f, 0.35));
  osc(k, 'sine', f, t, d, out, a, 0.003);
  osc(k, 'sine', f * 1.004, t, d * 0.8, out, a * 0.35, 0.003);
  osc(k, 'sine', f * 6.27, t, 0.12, out, a * 0.12, 0.001);
  burst(k, t, 0.0025, 'bandpass', 4500, 1, a * 0.25, out);
}

/** Reference 13 (bumperA). */
function bumper(k: Kit, t: number): void {
  thump(k, t, 160, 65, 0.55, 0.16);
  knock(k, 0.5, 'rubber', t);
  for (const [mul, amp, dec] of [[1, 0.2, 0.5], [2.7, 0.05, 0.2]]) {
    const o = k.ctx.createOscillator();
    const g = k.ctx.createGain();
    const l = k.ctx.createOscillator();
    const lg = k.ctx.createGain();
    o.frequency.setValueAtTime(250 * mul, t);
    o.frequency.exponentialRampToValueAtTime(190 * mul, t + 0.45);
    l.frequency.value = 11;
    lg.gain.value = 16 * mul;
    l.connect(lg).connect(o.frequency);
    env(g, t + 0.005, amp, 0.006, dec);
    o.connect(g).connect(k.out);
    o.start(t);
    l.start(t);
    o.stop(t + 0.6);
    l.stop(t + 0.6);
  }
}

/** Reference 16 (goalB = goalA + a tine). */
function goal(k: Kit, t: number): void {
  knock(k, 0.28, 'small', t, 560);
  modal(k, t + 0.035, 230, [1, 1.58, 2.4], [0.24, 0.15, 0.08], [1, 0.5, 0.25], 0.28, filt(k.ctx, 'lowpass', 1800, 0.7, k.out));
  [0.09, 0.15, 0.195, 0.225].forEach((dt, i) => knock(k, [0.22, 0.16, 0.11, 0.07][i], 'small', t + 0.035 + dt, 820));
  tine(k, 96, t + 0.14, 0.18);
}

/** Reference 19 (trapA). */
function trap(k: Kit, t: number): void {
  knock(k, 0.3, 'wood', t, 430);
  modal(k, t + 0.04, 110, [1, 1.5, 2.3], [0.45, 0.3, 0.15], [1, 0.5, 0.25], 0.35, filt(k.ctx, 'lowpass', 900, 0.7, k.out));
  rumble(k, t + 0.08, 0.6, 0.22);
}

function win(k: Kit, stars: 1 | 2 | 3, t: number): void {
  const seq = stars === 1 ? [84, 88, 91] : [84, 88, 91, 96];
  const step = 0.11;
  seq.forEach((m, i) => tine(k, m, t + i * step, 0.2));
  if (stars === 3) [91, 96, 100].forEach((m) => tine(k, m, t + seq.length * step + 0.12, 0.15));
}

function record(k: Kit, t: number): void {
  [96, 98, 100, 103, 108].forEach((m, i) => tine(k, m, t + i * 0.055, 0.15));
  [103, 108].forEach((m) => tine(k, m, t + 0.4, 0.14));
}

/** A ball dropping onto the floor: a short muffled pat in the floor's tone (not on the listening page). */
function land(k: Kit, s: number, floor: RollFloor, t: number): void {
  switch (floor) {
    case 'felt':
      thump(k, t, 120, 60, 0.35 * s, 0.09);
      burst(k, t, 0.008, 'lowpass', 400, 0.7, 0.25 * s, k.out);
      break;
    case 'sand':
      thump(k, t, 90, 55, 0.25 * s, 0.07);
      burst(k, t, 0.015, 'lowpass', 300, 0.7, 0.3 * s, k.out);
      break;
    case 'ice':
      burst(k, t, 0.004, 'bandpass', 3200, 2, 0.15 * s, k.out);
      knock(k, 0.2 * s, 'ball', t);
      break;
    case 'rubber':
      thump(k, t, 100, 60, 0.2 * s, 0.06);
      break;
    case 'wood':
      thump(k, t, 140, 70, 0.2 * s, 0.05);
      knock(k, 0.35 * s, 'wood', t);
      break;
  }
}

/** Plays one cue at time t (delayS is the caller's). */
export function playCue(k: Kit, c: Cue, t: number): void {
  switch (c.kind) {
    case 'knock':
      return knock(k, c.strength, c.surface, t);
    case 'land':
      return land(k, c.strength, c.floor, t);
    case 'bumper':
      return bumper(k, t);
    case 'goal':
      return goal(k, t);
    case 'skim':
      knock(k, 0.3, 'small', t, 600);
      return knock(k, 0.16, 'small', t + 0.05, 640);
    case 'reject':
      thump(k, t, 170, 120, 0.32, 0.18);
      knock(k, 0.25, 'wood', t);
      return knock(k, 0.14, 'wood', t + 0.11);
    case 'trap':
      return trap(k, t);
    case 'fall':
      // Off the path: a falling sine whoosh, a little softer than the trap.
      return thump(k, t, 520, 140, 0.24, 0.35);
    case 'checkpoint':
      return tine(k, 91, t, 0.22);
    case 'goalsUnlocked':
      tine(k, 91, t, 0.2);
      return tine(k, 96, t + 0.1, 0.2);
    case 'win':
      return win(k, c.stars, t);
    case 'record':
      return record(k, t);
    case 'count':
      if (!c.go) return tine(k, 84, t, 0.2);
      tine(k, 91, t, 0.24);
      return tine(k, 96, t + 0.08, 0.2);
    case 'rivalGoal':
      return knock(k, 0.25, 'small', t, 520);
    case 'raceLost':
      return thump(k, t, 300, 180, 0.18, 0.3);
  }
}

/** How long a cue holds a voice slot (s): about as long as it is heard, reverb tail included. */
export function cueLength(c: Cue): number {
  switch (c.kind) {
    case 'knock':
      return c.surface === 'metal' ? 0.9 : 0.5;
    case 'land':
      return 0.4;
    case 'count':
    case 'rivalGoal':
    case 'raceLost':
      return 0.6;
    case 'win':
    case 'record':
      return 3;
    default:
      return 2;
  }
}

/** Voice-limiter rank: hits by strength (0–1), event sounds above any hit, the win and record tunes above all. */
export function cuePriority(c: Cue): number {
  if (c.kind === 'knock' || c.kind === 'land') return c.strength;
  return c.kind === 'win' || c.kind === 'record' ? 3 : 2;
}
