import type { RollFloor } from '../sim/hits';
import { burst, filt, type Kit } from './synth';

export interface RollVoice {
  set(floor: RollFloor, v: number, dt: number): void;
  stop(): void;
}

const LEVEL: Record<RollFloor, (v: number) => number> = {
  felt: (v) => 0.55 * v ** 1.3,
  wood: (v) => 0.45 * v ** 1.2,
  ice: (v) => 0.22 * v,
  sand: (v) => 0.4 * v,
  rubber: (v) => 0.35 * v ** 1.4,
};

/** One rolling ball: looping noise through one filter chain per floor; the active floor fades up with speed (reference 8–12). */
export function makeRoll(k: Kit): RollVoice {
  const { ctx } = k;
  const src = ctx.createBufferSource();
  src.buffer = k.noise;
  src.loop = true;
  const wob = ctx.createGain();
  wob.connect(k.out);
  const chain = (...nodes: BiquadFilterNode[]) => {
    const g = ctx.createGain();
    g.gain.value = 0;
    let p: AudioNode = src;
    for (const n of nodes) {
      p.connect(n);
      p = n;
    }
    p.connect(g).connect(wob);
    return { g, n: nodes };
  };
  const pk = filt(ctx, 'peaking', 180, 1.2);
  pk.gain.value = 6;
  const ch: Record<RollFloor, { g: GainNode; n: BiquadFilterNode[] }> = {
    felt: chain(filt(ctx, 'lowpass', 300, 0.7), pk),
    wood: chain(filt(ctx, 'bandpass', 800, 0.8)),
    ice: chain(filt(ctx, 'highpass', 1500, 0.7), filt(ctx, 'bandpass', 3000, 2.5)),
    sand: chain(filt(ctx, 'lowpass', 400, 0.7)),
    rubber: chain(filt(ctx, 'lowpass', 200, 0.7)),
  };
  const wh = ctx.createOscillator();
  const whg = ctx.createGain();
  whg.gain.value = 0;
  wh.connect(whg).connect(wob);
  wh.start();
  src.start(0, Math.random() * 1.5);
  let acc = 0;
  return {
    set(floor, v, dt) {
      const t = ctx.currentTime;
      const kk = 0.04;
      for (const f of Object.keys(ch) as RollFloor[]) ch[f].g.gain.setTargetAtTime(f === floor ? LEVEL[f](v) : 0, t, kk);
      ch.felt.n[0].frequency.setTargetAtTime(200 + 900 * v, t, kk);
      ch.wood.n[0].frequency.setTargetAtTime(500 + 1700 * v, t, kk);
      ch.ice.n[1].frequency.setTargetAtTime(2600 + 3400 * v, t, kk);
      ch.sand.n[0].frequency.setTargetAtTime(300 + 300 * v, t, kk);
      ch.rubber.n[0].frequency.setTargetAtTime(140 + 220 * v, t, kk);
      whg.gain.setTargetAtTime(floor === 'ice' ? 0.012 * v : 0, t, kk);
      wh.frequency.setTargetAtTime(2200 + 1800 * v, t, kk);
      wob.gain.setTargetAtTime(0.8 + 0.4 * Math.random(), t, 0.02);
      const rate = floor === 'sand' ? 25 + 140 * v : floor === 'wood' ? 6 + 30 * v : 0;
      if (v < 0.03 || !rate) {
        acc = 0;
        return;
      }
      acc += rate * dt;
      while (acc > 1) {
        acc--;
        const tt = t + Math.random() * 0.03;
        if (floor === 'sand') burst(k, tt, 0.003, 'bandpass', 1300 + Math.random() * 700, 1.5, 0.06 * v + 0.02 * Math.random(), k.out);
        else burst(k, tt, 0.002, 'bandpass', 2500, 2, 0.025 * v, k.out);
      }
    },
    stop() {
      src.stop();
      wh.stop();
      wob.disconnect();
    },
  };
}
