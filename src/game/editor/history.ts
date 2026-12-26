import type { LevelData } from '../level/schema';

const same = (a: LevelData, b: LevelData) => JSON.stringify(a) === JSON.stringify(b);

/** Undo/redo over whole level snapshots (a level is a few KB; spec §5.1 asks for at least 50 steps). */
export class History {
  private past: LevelData[] = [];
  private future: LevelData[] = [];

  constructor(private current: LevelData, private readonly limit = 100) {}

  get now(): LevelData {
    return this.current;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  push(l: LevelData): void {
    if (same(l, this.current)) return;
    this.past.push(this.current);
    if (this.past.length > this.limit) this.past.shift();
    this.current = l;
    this.future = [];
  }

  undo(): LevelData | null {
    const l = this.past.pop();
    if (!l) return null;
    this.future.push(this.current);
    this.current = l;
    return l;
  }

  redo(): LevelData | null {
    const l = this.future.pop();
    if (!l) return null;
    this.past.push(this.current);
    this.current = l;
    return l;
  }
}
