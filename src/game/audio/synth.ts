/** Web Audio building blocks, ported from the listening page (docs/superpowers/specs/assets/2026-12-23-sound-reference.html). */
export interface Kit {
  ctx: BaseAudioContext;
  /** The sound-effects bus. */
  out: AudioNode;
  noise: AudioBuffer;
}

export const mtof = (m: number): number => 440 * 2 ** ((m - 69) / 12);

export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

export function impulse(ctx: BaseAudioContext, sec: number, decay: number): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * sec);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
  }
  return b;
}

export function env(g: GainNode, t: number, a: number, att: number, dec: number): void {
  g.gain.value = 0.0001;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(a, 0.0002), t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + att + dec);
}

export function osc(k: Kit, type: OscillatorType, f: number, t: number, dur: number, out: AudioNode, a: number, att = 0.002): OscillatorNode {
  const o = k.ctx.createOscillator();
  const g = k.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  env(g, t, a, att, dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + att + dur + 0.05);
  return o;
}

export function modal(k: Kit, t: number, f0: number, ratios: number[], decays: number[], gains: number[], a: number, out: AudioNode): void {
  ratios.forEach((r, i) => osc(k, 'sine', f0 * r, t, decays[i], out, a * gains[i], 0.001));
}

export function filt(ctx: BaseAudioContext, type: BiquadFilterType, f: number, q: number, out?: AudioNode): BiquadFilterNode {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  if (out) b.connect(out);
  return b;
}

export function burst(k: Kit, t: number, dur: number, type: BiquadFilterType, f: number, q: number, a: number, out: AudioNode): void {
  const s = k.ctx.createBufferSource();
  s.buffer = k.noise;
  const g = k.ctx.createGain();
  env(g, t, a, 0.0008, dur);
  s.connect(filt(k.ctx, type, f, q)).connect(g).connect(out);
  s.start(t, Math.random() * 1.5, dur + 0.05);
}

export function thump(k: Kit, t: number, f1: number, f2: number, a: number, d: number): void {
  const o = k.ctx.createOscillator();
  const g = k.ctx.createGain();
  o.frequency.setValueAtTime(f1, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + d * 0.7);
  env(g, t, a, 0.002, d);
  o.connect(g).connect(k.out);
  o.start(t);
  o.stop(t + d + 0.05);
}

export function rumble(k: Kit, t: number, d: number, a: number): void {
  const s = k.ctx.createBufferSource();
  s.buffer = k.noise;
  const f = filt(k.ctx, 'lowpass', 260, 0.7);
  f.frequency.setValueAtTime(260, t);
  f.frequency.exponentialRampToValueAtTime(80, t + d);
  const g = k.ctx.createGain();
  env(g, t, a, 0.03, d);
  s.connect(f).connect(g).connect(k.out);
  s.start(t, Math.random(), d + 0.1);
}
