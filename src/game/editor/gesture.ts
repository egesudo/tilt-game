/** A point in CSS pixels. */
export interface Pt {
  x: number;
  y: number;
}

export type GestureEvent =
  | { type: 'tap'; at: Pt }
  | { type: 'dragStart'; at: Pt }
  | { type: 'drag'; at: Pt }
  | { type: 'dragEnd'; at: Pt }
  | { type: 'pinch'; scale: number; pan: Pt; at: Pt }
  | { type: 'cancel' };

const TAP_PX = 10;
const TAP_MS = 400;

/**
 * Pointer bookkeeping for the editor overlay, free of the DOM: one finger taps or drags,
 * a second finger turns the whole gesture into a pinch (zoom and pan) until every finger lifts.
 */
export class Gesture {
  private pts = new Map<number, Pt>();
  private start: { at: Pt; t: number } | null = null;
  private dragging = false;
  private pinching = false;
  private last: { d: number; mid: Pt } | null = null;

  down(id: number, at: Pt, t: number): GestureEvent[] {
    this.pts.set(id, at);
    if (this.pts.size === 1 && !this.pinching) {
      this.start = { at, t };
      return [];
    }
    const out: GestureEvent[] = this.dragging ? [{ type: 'cancel' }] : [];
    this.dragging = false;
    this.pinching = true;
    this.last = this.span();
    return out;
  }

  move(id: number, at: Pt, _t: number): GestureEvent[] {
    if (!this.pts.has(id)) return [];
    this.pts.set(id, at);
    if (this.pinching) {
      const now = this.span();
      if (!now || !this.last) return [];
      const ev: GestureEvent = {
        type: 'pinch',
        scale: this.last.d > 0 ? now.d / this.last.d : 1,
        pan: { x: now.mid.x - this.last.mid.x, y: now.mid.y - this.last.mid.y },
        at: now.mid,
      };
      this.last = now;
      return [ev];
    }
    if (!this.start) return [];
    if (!this.dragging) {
      if (Math.hypot(at.x - this.start.at.x, at.y - this.start.at.y) <= TAP_PX) return [];
      this.dragging = true;
      return [{ type: 'dragStart', at: this.start.at }, { type: 'drag', at }];
    }
    return [{ type: 'drag', at }];
  }

  up(id: number, t: number): GestureEvent[] {
    const at = this.pts.get(id);
    if (!at) return [];
    this.pts.delete(id);
    if (this.pinching) {
      if (this.pts.size === 0) this.reset();
      else this.last = this.span();
      return [];
    }
    const s = this.start;
    const wasDrag = this.dragging;
    this.reset();
    if (wasDrag) return [{ type: 'dragEnd', at }];
    if (s && t - s.t <= TAP_MS && Math.hypot(at.x - s.at.x, at.y - s.at.y) <= TAP_PX) return [{ type: 'tap', at }];
    return [];
  }

  /** Forget every finger (pointercancel, lost capture). */
  reset(): void {
    this.pts.clear();
    this.start = null;
    this.dragging = false;
    this.pinching = false;
    this.last = null;
  }

  private span(): { d: number; mid: Pt } | null {
    const [a, b] = [...this.pts.values()];
    if (!a || !b) return null;
    return { d: Math.hypot(b.x - a.x, b.y - a.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }
}
