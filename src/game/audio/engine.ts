import { CONFIG } from '../config';
import type { Cue } from '../feel/reactions';
import type { RollFloor } from '../sim/hits';
import { VoiceLimiter } from './limiter';
import { m1 } from './music';
import { ambienceSpec, playLifeCue, startAmbience } from './ambience';
import type { LifeEventKind } from '../places/life/life';
import type { PlaceId } from '../places/places';
import { makeRoll, type RollVoice } from './rolling';
import { fadeIn } from './fade';
import { cueLength, cuePriority, playCue } from './sfx';
import { impulse, type Kit, noiseBuffer } from './synth';

type Ctor = typeof AudioContext;

interface Graph {
  ctx: BaseAudioContext;
  comp: DynamicsCompressorNode;
  sfx: GainNode;
  mus: GainNode;
  kit: Kit;
}

/** The listening page's graph: compressor, a small room on effects, a big hall on music. */
function buildGraph(ctx: BaseAudioContext, sfxVol: number, musVol: number): Graph {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 3;
  comp.attack.value = 0.003;
  comp.release.value = 0.25;
  comp.connect(ctx.destination);
  const small = ctx.createConvolver();
  small.buffer = impulse(ctx, 0.5, 3);
  const big = ctx.createConvolver();
  big.buffer = impulse(ctx, 3.2, 2.2);
  small.connect(comp);
  big.connect(comp);
  const sfx = ctx.createGain();
  sfx.gain.value = sfxVol;
  sfx.connect(comp);
  const ss = ctx.createGain();
  ss.gain.value = 0.18;
  sfx.connect(ss).connect(small);
  const mus = ctx.createGain();
  mus.gain.value = musVol;
  mus.connect(comp);
  const ms = ctx.createGain();
  ms.gain.value = 0.55;
  mus.connect(ms).connect(big);
  return { ctx, comp, sfx, mus, kit: { ctx, out: sfx, noise: noiseBuffer(ctx) } };
}

/** Live Web Audio synthesis for the game (browser only). Nothing is created before the first gesture. */
export class AudioEngine {
  private g: Graph | null = null;
  private sfxVol = 0.8;
  private musVol = 0.35;
  private readonly limiter = new VoiceLimiter(CONFIG.audio.voices);
  private rolls: RollVoice[] = [];
  private lastRoll = 0;
  private music: { bus: GainNode; timer: ReturnType<typeof setInterval>; stopAmb: (() => void) | null } | null = null;
  private place: PlaceId | null = null;

  private get ctx(): AudioContext | null {
    return (this.g?.ctx as AudioContext | undefined) ?? null;
  }

  unlock(): void {
    const ctx = this.ctx;
    if (ctx) {
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      return;
    }
    const w = window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
    const AC = w.AudioContext ?? w.webkitAudioContext;
    if (!AC) return;
    this.g = buildGraph(new AC(), this.sfxVol, this.musVol);
    (this.g.ctx as AudioContext).resume().catch(() => {});
  }

  suspend(): void {
    this.ctx?.suspend().catch(() => {});
  }

  resume(): void {
    this.ctx?.resume().catch(() => {});
  }

  /** Debug: whether the music scheduler runs. */
  get musicOn(): boolean {
    return this.music !== null;
  }

  get state(): 'none' | AudioContextState {
    return this.ctx?.state ?? 'none';
  }

  setVolumes(sfx: number, music: number): void {
    this.sfxVol = sfx;
    this.musVol = music;
    if (!this.g) return;
    const t = this.g.ctx.currentTime;
    this.g.sfx.gain.setTargetAtTime(sfx, t, 0.03);
    this.g.mus.gain.setTargetAtTime(music, t, 0.03);
  }

  play(cue: Cue): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.g) return;
    const now = ctx.currentTime;
    const t = now + 0.01 + (cue.delayS ?? 0);
    if (!this.limiter.admit(cuePriority(cue), t + cueLength(cue), now)) return;
    playCue(this.g.kit, cue, t);
  }

  /** Rolling voices, loudest first; an empty list fades every voice out. */
  roll(voices: { floor: RollFloor; level: number }[]): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.g) return;
    const n = Math.min(voices.length, CONFIG.audio.rollVoices);
    while (this.rolls.length < n) this.rolls.push(makeRoll(this.g.kit));
    const now = performance.now();
    const dt = this.lastRoll ? Math.min(0.1, (now - this.lastRoll) / 1000) : 0;
    this.lastRoll = now;
    this.rolls.forEach((r, i) => r.set(voices[i]?.floor ?? 'felt', i < n ? voices[i].level : 0, dt));
  }

  /** Changes the place's sound bed; while music plays the old bed fades out and the new one in. */
  setAmbience(id: PlaceId | null): void {
    if (id === this.place) return;
    this.place = id;
    const ctx = this.ctx;
    if (!ctx || !this.music) return;
    this.music.stopAmb?.();
    this.music.stopAmb = id ? startAmbience(ctx, this.music.bus, ambienceSpec(id)) : null;
  }

  /** A faint sound for a life event; only while the music bus plays (the director checks the music rule too). */
  ambienceCue(kind: LifeEventKind): void {
    if (this.ctx && this.music && this.ctx.state === 'running') playLifeCue(this.ctx, this.music.bus, kind);
  }

  setMusic(on: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.g) return;
    if (on && !this.music) {
      const bus = ctx.createGain();
      fadeIn(bus.gain, ctx.currentTime, 2);
      bus.connect(this.g.mus);
      const m = m1(ctx, bus);
      m.tick();
      this.music = { bus, timer: setInterval(() => m.tick(), 250), stopAmb: this.place ? startAmbience(ctx, bus, ambienceSpec(this.place)) : null };
    } else if (!on && this.music) {
      const { bus, timer, stopAmb } = this.music;
      this.music = null;
      clearInterval(timer);
      stopAmb?.();
      const t = ctx.currentTime;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(0, t + 2);
      setTimeout(() => bus.disconnect(), 6000);
    }
  }

  /** Debug: renders one cue offline and reports its peak and how long it stays above 1% of that peak. */
  async renderCue(cue: Cue): Promise<{ peak: number; activeS: number }> {
    const rate = 44100;
    const off = new OfflineAudioContext(2, rate * 3, rate);
    const g = buildGraph(off, 1, 0);
    playCue(g.kit, cue, 0.01);
    const buf = await off.startRendering();
    let peak = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) for (const v of buf.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
    let first = -1;
    let last = -1;
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      if (Math.abs(d[i]) > peak * 0.01) {
        if (first < 0) first = i;
        last = i;
      }
    }
    return { peak, activeS: first < 0 ? 0 : (last - first) / rate };
  }

  dispose(): void {
    this.setMusic(false);
    for (const r of this.rolls) r.stop();
    this.rolls = [];
    this.ctx?.close().catch(() => {});
    this.g = null;
  }
}
