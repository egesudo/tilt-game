import { CONFIG } from '../config';

/** Fixed-timestep accumulator. Excess time beyond maxSteps is dropped (no spiral of death). */
export function advance(
  accumulator: number,
  frameDt: number,
  stepDt: number,
  maxSteps: number,
): { steps: number; accumulator: number } {
  let acc = accumulator + Math.max(0, frameDt);
  let steps = Math.floor(acc / stepDt + 1e-9);
  if (steps > maxSteps) {
    steps = maxSteps;
    acc = 0;
  } else {
    acc = Math.max(0, acc - steps * stepDt);
  }
  return { steps, accumulator: acc };
}

/** requestAnimationFrame loop that pauses while the tab is hidden. */
export class Loop {
  private raf = 0;
  private last = -1;
  private acc = 0;
  private active = false;

  constructor(
    private readonly step: (dt: number) => void,
    private readonly render: (alpha: number) => void,
  ) {}

  private readonly onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    } else if (this.active && !this.raf) {
      this.last = -1;
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  private readonly frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const frameDt = this.last < 0 ? 0 : (now - this.last) / 1000;
    this.last = now;
    const r = advance(this.acc, frameDt, CONFIG.physicsDt, CONFIG.maxStepsPerFrame);
    this.acc = r.accumulator;
    for (let i = 0; i < r.steps; i++) this.step(CONFIG.physicsDt);
    this.render(this.acc / CONFIG.physicsDt);
  };

  start(): void {
    if (this.active) return;
    this.active = true;
    this.last = -1;
    this.acc = 0;
    document.addEventListener('visibilitychange', this.onVisibility);
    if (!document.hidden) this.raf = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.active = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  get running(): boolean {
    return this.active;
  }
}
