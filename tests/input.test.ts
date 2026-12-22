import { describe, expect, test } from 'vitest';
import { gyroToTilt, lowPass } from '../src/game/input/gyro';
import { joystickToTilt, PointerJoystick } from '../src/game/input/pointer';
import { InputManager, type GyroSource, type KeyboardSource } from '../src/game/input/manager';
import { defaultSettings } from '../src/game/store/settings';

const S = { gain: 2, deadzoneDeg: 1.5, maxTiltDeg: 45, invertX: false, invertY: false };
const N = { beta: 30, gamma: 0 };

describe('gyroToTilt', () => {
  test('neutral pose gives zero', () => {
    const t = gyroToTilt(30, 0, 0, N, S);
    expect(t.x).toBe(0);
    expect(t.y).toBe(0);
  });

  test('deadzone swallows small jitter', () => {
    expect(gyroToTilt(30, 1, 0, N, S).x).toBe(0);
  });

  test('maps axes for screen angle 0', () => {
    const r = gyroToTilt(30, 10, 0, N, S); // right side down
    expect(r.x).toBeGreaterThan(0);
    expect(r.y).toBeCloseTo(0);
    expect(gyroToTilt(20, 0, 0, N, S).y).toBeGreaterThan(0); // top edge down
  });

  test('maps axes for screen angle 90', () => {
    expect(gyroToTilt(20, 0, 90, N, S).x).toBeGreaterThan(0); // dβ<0 → x>0
    expect(gyroToTilt(30, 10, 90, N, S).y).toBeGreaterThan(0); // dγ>0 → y>0
  });

  test('maps axes for screen angle 180', () => {
    expect(gyroToTilt(30, 10, 180, N, S).x).toBeLessThan(0);
    expect(gyroToTilt(40, 0, 180, N, S).y).toBeGreaterThan(0);
  });

  test('maps axes for screen angle 270', () => {
    expect(gyroToTilt(40, 0, 270, N, S).x).toBeGreaterThan(0);
    expect(gyroToTilt(30, 10, 270, N, S).y).toBeLessThan(0);
  });

  test('gain 2 reaches full tilt at half the phone angle', () => {
    expect(gyroToTilt(30, 22.5 + 1.5, 0, N, S).x).toBeCloseTo(1);
  });

  test('invert flips sign', () => {
    expect(gyroToTilt(30, 10, 0, N, { ...S, invertX: true }).x).toBeLessThan(0);
    expect(gyroToTilt(20, 0, 0, N, { ...S, invertY: true }).y).toBeLessThan(0);
  });

  test('output is clamped to [-1, 1]', () => {
    const r = gyroToTilt(-60, 80, 0, N, S);
    expect(r.x).toBeLessThanOrEqual(1);
    expect(r.y).toBeLessThanOrEqual(1);
  });

  test('lowPass moves part of the way', () => {
    expect(lowPass(0, 10, 0.25)).toBeCloseTo(2.5);
  });
});

describe('joystick', () => {
  test('full deflection at radius', () => {
    expect(joystickToTilt(90, 0, 90).x).toBeCloseTo(1);
    expect(joystickToTilt(400, 0, 90).x).toBeCloseTo(1);
  });

  test('dragging up is positive y', () => {
    expect(joystickToTilt(0, -45, 90).y).toBeCloseTo(0.5);
  });

  function ptr(type: string, id: number, x: number, y: number) {
    return Object.assign(new Event(type), { pointerId: id, clientX: x, clientY: y, pointerType: 'touch' });
  }

  test('ignores pointers that start on UI controls', () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const j = new PointerJoystick(el, 90);
    const e = ptr('pointerdown', 1, 100, 100);
    Object.defineProperty(e, 'target', { value: { closest: (sel: string) => (sel.includes('[data-ui]') ? {} : null) } });
    el.dispatchEvent(e);
    expect(j.read().active).toBe(false);
  });

  test('ignores second pointer', () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const j = new PointerJoystick(el, 90);
    el.dispatchEvent(ptr('pointerdown', 1, 100, 100));
    el.dispatchEvent(ptr('pointermove', 1, 145, 100));
    el.dispatchEvent(ptr('pointerdown', 2, 300, 300));
    el.dispatchEvent(ptr('pointermove', 2, 300, 100));
    const r = j.read();
    expect(r.active).toBe(true);
    expect(r.x).toBeCloseTo(0.5);
    expect(r.y).toBeCloseTo(0);
    el.dispatchEvent(ptr('pointerup', 2, 300, 100));
    expect(j.read().active).toBe(true);
    el.dispatchEvent(ptr('pointerup', 1, 145, 100));
    expect(j.read().active).toBe(false);
    expect(j.read().x).toBe(0);
  });
});

describe('InputManager', () => {
  function fakeGyro(result: 'granted' | 'denied', delivering = false): GyroSource & { requests: number } {
    return {
      requests: 0,
      needsPermission: () => true,
      async requestPermission() {
        this.requests++;
        return result;
      },
      calibrate() {},
      read: () => (delivering ? { x: 0.5, y: 0 } : null),
      dispose() {},
    };
  }
  const noKeys: KeyboardSource = { read: () => ({ x: 0, y: 0, active: false }), dispose() {} };

  test('falls back to touch when permission denied', async () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const gyro = fakeGyro('denied');
    const m = new InputManager(el, defaultSettings(), { gyro, keyboard: noKeys, touchDevice: true });
    let asked = 0;
    m.onPermissionNeeded(() => asked++);
    m.read(1 / 60);
    expect(asked).toBe(1);
    await m.requestGyro();
    m.read(1 / 60);
    m.read(1 / 60);
    expect(asked).toBe(1);
    expect(m.activeSource).toBe('touch');
  });

  test('does not ask for motion permission on non-touch devices', () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const m = new InputManager(el, defaultSettings(), { gyro: fakeGyro('granted'), keyboard: noKeys, touchDevice: false });
    let asked = 0;
    m.onPermissionNeeded(() => asked++);
    m.read(1 / 60);
    expect(asked).toBe(0);
  });

  test('uses gyro once granted and delivering', async () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const m = new InputManager(el, defaultSettings(), { gyro: fakeGyro('granted', true), keyboard: noKeys, touchDevice: true });
    await m.requestGyro();
    const r = m.read(1 / 60);
    expect(m.activeSource).toBe('gyro');
    expect(r.x).toBeCloseTo(0.5);
    expect(r.engaged).toBe(true);
  });

  test('keyboard overrides while a key is held', () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const keys: KeyboardSource = { read: () => ({ x: 0, y: 1, active: true }), dispose() {} };
    const m = new InputManager(el, defaultSettings(), { gyro: fakeGyro('granted'), keyboard: keys, touchDevice: true });
    const r = m.read(1 / 60);
    expect(m.activeSource).toBe('keyboard');
    expect(r.y).toBe(1);
  });
});
