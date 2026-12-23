/** Caps how many sounds play at once: a louder newcomer replaces the quietest, a quieter one is refused. */
export class VoiceLimiter {
  private voices: { loudness: number; endsAt: number }[] = [];

  constructor(private readonly size: number) {}

  admit(loudness: number, endsAt: number, now: number): boolean {
    this.voices = this.voices.filter((v) => v.endsAt > now);
    if (this.voices.length < this.size) {
      this.voices.push({ loudness, endsAt });
      return true;
    }
    let q = 0;
    for (let i = 1; i < this.voices.length; i++) if (this.voices[i].loudness < this.voices[q].loudness) q = i;
    if (this.voices[q].loudness >= loudness) return false;
    this.voices[q] = { loudness, endsAt };
    return true;
  }

  /** Voices still sounding at `now`. */
  live(now: number): number {
    return this.voices.filter((v) => v.endsAt > now).length;
  }
}
