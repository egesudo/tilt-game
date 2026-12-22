import type { Signal } from '@preact/signals';

/** Bubble level showing the REAL physical tilt (the board on screen tilts less). */
export function TiltGauge(p: { tilt: Signal<{ x: number; y: number; total: number }>; maxDeg: number }) {
  const t = p.tilt.value;
  const k = 14 / Math.max(1, p.maxDeg);
  const bx = Math.max(-16, Math.min(16, t.x * k));
  const by = Math.max(-16, Math.min(16, -t.y * k));
  return (
    <div class="gauge" aria-label={`Eğim ${Math.round(t.total)} derece`}>
      <div class="gauge-dial">
        <div class="gauge-bubble" style={{ transform: `translate(${bx}px, ${by}px)` }} />
      </div>
      <span>{Math.round(t.total)}°</span>
    </div>
  );
}
