/** Rings to collect, in any order (spec 5.5: no order, no penalty). */
export class CheckpointSet {
  private readonly got = new Set<string>();

  constructor(private readonly ids: readonly string[]) {}

  /** True when `id` is one of the rings and was not collected yet. */
  collect(id: string): boolean {
    if (!this.ids.includes(id) || this.got.has(id)) return false;
    this.got.add(id);
    return true;
  }

  has(id: string): boolean {
    return this.got.has(id);
  }

  get remaining(): number {
    return this.ids.length - this.got.size;
  }

  get done(): boolean {
    return this.remaining === 0;
  }

  reset(): void {
    this.got.clear();
  }
}
