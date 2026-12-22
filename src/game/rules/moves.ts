/** Counts continuous tilt gestures; a gesture ends after `releaseMs` without engagement. */
export class MoveCounter {
  private n = 0;
  private released = true;
  private idleMs = 0;

  constructor(private readonly releaseMs: number) {}

  update(engaged: boolean, dtMs: number): void {
    if (engaged) {
      if (this.released) {
        this.n++;
        this.released = false;
      }
      this.idleMs = 0;
      return;
    }
    this.idleMs += dtMs;
    if (this.idleMs >= this.releaseMs) this.released = true;
  }

  get count(): number {
    return this.n;
  }

  reset(): void {
    this.n = 0;
    this.released = true;
    this.idleMs = 0;
  }
}
