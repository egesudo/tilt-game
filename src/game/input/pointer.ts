export function joystickToTilt(dx: number, dy: number, radiusPx: number): { x: number; y: number } {
  let x = dx / radiusPx;
  let y = -dy / radiusPx;
  const m = Math.hypot(x, y);
  if (m > 1) {
    x /= m;
    y /= m;
  }
  return { x: x || 0, y: y || 0 };
}

type PtrEvent = Event & { pointerId: number; clientX: number; clientY: number };

/** Virtual joystick anywhere on the element; tracks only the first pointer. */
export class PointerJoystick {
  private id: number | null = null;
  private tapped = false;
  private origin = { x: 0, y: 0 };
  private pos = { x: 0, y: 0 };

  private readonly down = (e: Event) => {
    const p = e as PtrEvent;
    if (this.id !== null) return;
    const target = p.target as Partial<Element> | null;
    if (target?.closest?.('button, a, input, select, [data-ui]')) return;
    this.id = p.pointerId;
    this.tapped = true;
    this.origin = { x: p.clientX, y: p.clientY };
    this.pos = { ...this.origin };
    (this.el as Partial<HTMLElement>).setPointerCapture?.call(this.el, p.pointerId);
  };

  private readonly move = (e: Event) => {
    const p = e as PtrEvent;
    if (p.pointerId !== this.id) return;
    this.pos = { x: p.clientX, y: p.clientY };
  };

  private readonly up = (e: Event) => {
    const p = e as PtrEvent;
    if (p.pointerId !== this.id) return;
    this.id = null;
  };

  constructor(private readonly el: HTMLElement, private readonly radiusPx: number) {
    el.addEventListener('pointerdown', this.down);
    el.addEventListener('pointermove', this.move);
    el.addEventListener('pointerup', this.up);
    el.addEventListener('pointercancel', this.up);
  }

  /** True once after each touch that lands on the board (not on a control). */
  takeTap(): boolean {
    const t = this.tapped;
    this.tapped = false;
    return t;
  }

  read(): { x: number; y: number; active: boolean; origin?: { x: number; y: number }; pos?: { x: number; y: number } } {
    if (this.id === null) return { x: 0, y: 0, active: false };
    const t = joystickToTilt(this.pos.x - this.origin.x, this.pos.y - this.origin.y, this.radiusPx);
    return { ...t, active: true, origin: this.origin, pos: this.pos };
  }

  dispose(): void {
    this.el.removeEventListener('pointerdown', this.down);
    this.el.removeEventListener('pointermove', this.move);
    this.el.removeEventListener('pointerup', this.up);
    this.el.removeEventListener('pointercancel', this.up);
  }
}
