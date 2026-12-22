import { CONFIG } from '../config';

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, 1], KeyW: [0, 1],
  ArrowDown: [0, -1], KeyS: [0, -1],
};

/** Arrow keys / WASD with a smooth ramp toward full tilt. */
export class KeyboardTilt {
  private readonly held = new Set<string>();
  private x = 0;
  private y = 0;

  private readonly onDown = (e: KeyboardEvent) => {
    if (KEYS[e.code]) {
      this.held.add(e.code);
      e.preventDefault();
    }
  };
  private readonly onUp = (e: KeyboardEvent) => {
    this.held.delete(e.code);
  };
  private readonly onBlur = () => this.held.clear();

  constructor(private readonly target: Window) {
    target.addEventListener('keydown', this.onDown);
    target.addEventListener('keyup', this.onUp);
    target.addEventListener('blur', this.onBlur);
  }

  read(dt: number): { x: number; y: number; active: boolean } {
    let tx = 0;
    let ty = 0;
    for (const k of this.held) {
      tx += KEYS[k][0];
      ty += KEYS[k][1];
    }
    tx = Math.max(-1, Math.min(1, tx));
    ty = Math.max(-1, Math.min(1, ty));
    const step = dt / CONFIG.keyboardRampSec;
    const approach = (v: number, t: number) => (Math.abs(t - v) <= step ? t : v + Math.sign(t - v) * step);
    this.x = approach(this.x, tx);
    this.y = approach(this.y, ty);
    return { x: this.x, y: this.y, active: this.held.size > 0 || this.x !== 0 || this.y !== 0 };
  }

  dispose(): void {
    this.target.removeEventListener('keydown', this.onDown);
    this.target.removeEventListener('keyup', this.onUp);
    this.target.removeEventListener('blur', this.onBlur);
  }
}
