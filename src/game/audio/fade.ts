/** Fades a gain from silence at `t` to 1 over `dur` s. Without the explicit start the ramp would run from the context's start. */
export function fadeIn(p: AudioParam, t: number, dur: number): void {
  p.cancelScheduledValues(t);
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(1, t + dur);
}
