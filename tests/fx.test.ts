import { expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import { Burst } from '../src/game/fx/burst';
import { shakeOffset } from '../src/game/fx/shake';

const mag = (o: { x: number; y: number }) => Math.hypot(o.x, o.y);
const fixed = () => 0.9;

test('shake fades to nothing by shakeMs', () => {
  expect(mag(shakeOffset(1, CONFIG.fx.shakeMs, fixed))).toBe(0);
  expect(mag(shakeOffset(1, CONFIG.fx.shakeMs * 2, fixed))).toBe(0);
  const m0 = mag(shakeOffset(1, 0, fixed));
  expect(m0).toBeGreaterThan(0);
  expect(m0).toBeLessThanOrEqual(CONFIG.fx.shakeMax + 1e-9);
});

test('a weak hit shakes less', () => {
  expect(mag(shakeOffset(0.5, 20, fixed))).toBeCloseTo(mag(shakeOffset(1, 20, fixed)) / 2, 9);
});

test('the burst spreads and disappears', () => {
  const b = new Burst();
  b.start([2, 3], 1000);
  const dist = () => {
    const p = b.object.geometry.getAttribute('position');
    const d: number[] = [];
    for (let i = 0; i < p.count; i++) d.push(Math.hypot(p.getX(i) - 2, p.getZ(i) + 3));
    return d;
  };
  b.update(1050);
  const early = dist();
  b.update(1300);
  const late = dist();
  expect(early.length).toBe(CONFIG.fx.burstCount);
  late.forEach((d, i) => expect(d).toBeGreaterThan(early[i]));
  expect(b.object.visible).toBe(true);
  b.update(1000 + CONFIG.fx.burstMs);
  expect(b.object.visible).toBe(false);
});
