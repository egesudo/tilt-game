import type { PlaceId } from '../places/places';
import { noiseBuffer } from './synth';

/** A place's sound bed, made live (no files): filtered noise for air, low sines for a hum, chirps for birds. */
export interface AmbienceSpec {
  /** Air: looped noise through a filter whose frequency drifts slowly (gusts). */
  noise: { type: BiquadFilterType; freq: number; q: number; gain: number; lfoHz: number; lfoDepth: number } | null;
  /** A held hum of a few low sines. */
  drone: { freqs: number[]; gain: number } | null;
  /** Average distant bird chirps per second. */
  birdsPerSec: number;
}

const SPECS: Record<PlaceId, AmbienceSpec> = {
  sky: { noise: { type: 'bandpass', freq: 520, q: 0.7, gain: 0.16, lfoHz: 0.07, lfoDepth: 320 }, drone: null, birdsPerSec: 0 },
  mountain: { noise: { type: 'lowpass', freq: 900, q: 0.5, gain: 0.08, lfoHz: 0.05, lfoDepth: 400 }, drone: null, birdsPerSec: 0.15 },
  space: { noise: { type: 'lowpass', freq: 180, q: 0.8, gain: 0.05, lfoHz: 0.03, lfoDepth: 60 }, drone: { freqs: [55, 82.4, 110.3], gain: 0.05 }, birdsPerSec: 0 },
};

/** One 250 ms tick's bird roll: only while sound actually runs, so nothing queues up during an interruption. */
export function shouldChirp(state: string, roll: number, perSec: number): boolean {
  return state === 'running' && roll < perSec * 0.25;
}

export function ambienceSpec(id: PlaceId): AmbienceSpec {
  return SPECS[id];
}

/** Starts a place's bed into `out` (fading in over 2 s); the returned stop fades it out and frees it. */
export function startAmbience(ctx: AudioContext, out: AudioNode, spec: AmbienceSpec): () => void {
  const t = ctx.currentTime;
  const bed = ctx.createGain();
  bed.gain.setValueAtTime(0, t);
  bed.gain.linearRampToValueAtTime(1, t + 2);
  bed.connect(out);
  const sources: AudioScheduledSourceNode[] = [];
  if (spec.noise) {
    const n = spec.noise;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = n.type;
    f.frequency.value = n.freq;
    f.Q.value = n.q;
    const g = ctx.createGain();
    g.gain.value = n.gain;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = n.lfoHz;
    const depth = ctx.createGain();
    depth.gain.value = n.lfoDepth;
    lfo.connect(depth).connect(f.frequency);
    src.connect(f).connect(g).connect(bed);
    src.start(t);
    lfo.start(t);
    sources.push(src, lfo);
  }
  if (spec.drone) {
    const g = ctx.createGain();
    g.gain.value = spec.drone.gain / spec.drone.freqs.length;
    g.connect(bed);
    for (const fr of spec.drone.freqs) {
      const o = ctx.createOscillator();
      o.frequency.value = fr;
      o.detune.value = (Math.random() - 0.5) * 12;
      o.connect(g);
      o.start(t);
      sources.push(o);
    }
  }
  const chirp = () => {
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const f0 = 2600 + Math.random() * 1200;
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.35, now + 0.09);
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.025, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    o.connect(g).connect(bed);
    o.start(now);
    o.stop(now + 0.16);
  };
  const timer = spec.birdsPerSec > 0 ? setInterval(() => shouldChirp(ctx.state, Math.random(), spec.birdsPerSec) && chirp(), 250) : null;
  return () => {
    if (timer) clearInterval(timer);
    const s = ctx.currentTime;
    bed.gain.cancelScheduledValues(s);
    bed.gain.setValueAtTime(bed.gain.value, s);
    bed.gain.linearRampToValueAtTime(0, s + 1.5);
    for (const src of sources) src.stop(s + 1.6);
    setTimeout(() => bed.disconnect(), 2500);
  };
}

/**
 * A distant life event, heard faintly on the music bus: a few chirps for a flock, a falling cry for the
 * eagle, a soft whoosh for a meteor. A rock is too far away to hear.
 */
export function playLifeCue(ctx: AudioContext, out: AudioNode, kind: 'birds' | 'eagle' | 'meteor' | 'rock'): void {
  if (kind === 'rock') return;
  const t = ctx.currentTime + 0.02;
  const env = (g: GainNode, at: number, peak: number, len: number) => {
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + Math.min(0.05, len / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  };
  if (kind === 'birds' || kind === 'eagle') {
    const notes = kind === 'birds' ? [0, 0.14, 0.26, 0.5].map((d, i) => ({ at: t + d, f0: 2600 + i * 220, f1: 3400 + i * 150, len: 0.09, peak: 0.025 })) : [{ at: t, f0: 1900, f1: 1150, len: 0.7, peak: 0.03 }];
    for (const n of notes) {
      const o = ctx.createOscillator();
      o.type = kind === 'eagle' ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(n.f0, n.at);
      o.frequency.exponentialRampToValueAtTime(n.f1, n.at + n.len);
      const g = ctx.createGain();
      env(g, n.at, n.peak, n.len);
      o.connect(g).connect(out);
      o.start(n.at);
      o.stop(n.at + n.len + 0.05);
      o.onended = () => g.disconnect();
    }
    return;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(2200, t);
  f.frequency.exponentialRampToValueAtTime(380, t + 0.9);
  const g = ctx.createGain();
  env(g, t, 0.04, 0.9);
  src.connect(f).connect(g).connect(out);
  src.start(t);
  src.stop(t + 1);
  src.onended = () => g.disconnect();
}
