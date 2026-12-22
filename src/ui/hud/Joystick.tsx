import type { Signal } from '@preact/signals';
import type { JoystickView } from '../../game/game';

export function Joystick(p: { view: Signal<JoystickView> }) {
  const v = p.view.value;
  if (!v.active || !v.origin || !v.pos) return null;
  const dx = v.pos.x - v.origin.x;
  const dy = v.pos.y - v.origin.y;
  const m = Math.hypot(dx, dy);
  const k = m > 90 ? 90 / m : 1;
  return (
    <>
      <div class="joy-ring" style={{ left: v.origin.x, top: v.origin.y }} />
      <div class="joy-knob" style={{ left: v.origin.x + dx * k, top: v.origin.y + dy * k }} />
    </>
  );
}
