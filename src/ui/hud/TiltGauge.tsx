import { t as tr } from '../../i18n';
import type { Signal } from '@preact/signals';

/** Bubble level showing the REAL physical tilt (the board on screen tilts less). */
export function TiltGauge(p: {
  tilt: Signal<{ x: number; y: number; total: number }>;
  maxDeg: number;
  /** The solution ghost's tilt: a second, faint dot to follow. */
  ghost?: Signal<{ x: number; y: number } | null>;
}) {
  const t = p.tilt.value;
  const k = 14 / Math.max(1, p.maxDeg);
  const bx = Math.max(-16, Math.min(16, t.x * k));
  const by = Math.max(-16, Math.min(16, -t.y * k));
  const g = p.ghost?.value;
  const clamp = (v: number) => Math.max(-16, Math.min(16, v));
  return (
    <div class="gauge" aria-label={tr('a11y.tilt', { n: Math.round(t.total) })}>
      <div class="gauge-dial">
        {g && <div class="gauge-ghost" aria-hidden="true" style={{ transform: `translate(${clamp(g.x * k)}px, ${clamp(-g.y * k)}px)` }} />}
        <div class="gauge-bubble" style={{ transform: `translate(${bx}px, ${by}px)` }} />
      </div>
      <span>{Math.round(t.total)}°</span>
    </div>
  );
}
