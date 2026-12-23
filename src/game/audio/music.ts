import { filt, mtof } from './synth';

function padVoice(ctx: BaseAudioContext, m: number, t: number, dur: number, out: AudioNode, a: number): void {
  const g = ctx.createGain();
  g.gain.value = 0;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(a, t + 2.5);
  g.gain.setValueAtTime(a, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + 3.5);
  const lp = filt(ctx, 'lowpass', 900, 0.4);
  const l = ctx.createOscillator();
  const lg = ctx.createGain();
  l.frequency.value = 0.07 + Math.random() * 0.05;
  lg.gain.value = 250;
  l.connect(lg).connect(lp.frequency);
  for (const [type, det, amp] of [['triangle', 0, 1], ['sawtooth', 7, 0.35]] as const) {
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = type;
    o.frequency.value = mtof(m);
    o.detune.value = det + (Math.random() - 0.5) * 4;
    og.gain.value = amp;
    o.connect(og).connect(lp);
    o.start(t);
    o.stop(t + dur + 3.6);
  }
  l.start(t);
  l.stop(t + dur + 3.6);
  lp.connect(g).connect(out);
}

/** M1 "warm pad": Fmaj9, Cmaj7, Dm9, B♭maj7, 8 s each, scheduled 1.5 s ahead. */
export function m1(ctx: BaseAudioContext, bus: AudioNode): { tick(): void } {
  const CH = [[53, 57, 60, 64, 67], [48, 55, 59, 64, 67], [50, 57, 60, 64, 65], [46, 53, 57, 62, 65]];
  let i = 0;
  let T = ctx.currentTime + 0.1;
  return {
    tick() {
      while (T < ctx.currentTime + 1.5) {
        CH[i++ % 4].forEach((m, j) => padVoice(ctx, m, T, 8, bus, j === 0 ? 0.05 : 0.03));
        T += 8;
      }
    },
  };
}
