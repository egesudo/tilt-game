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

  // Landscape (90 = device turned counter-clockwise, top edge pointing left): screen-right is the
  // device's bottom edge, screen-up is the device's right edge.
  test('maps axes for screen angle 90', () => {
    expect(gyroToTilt(40, 0, 90, N, S).x).toBeGreaterThan(0); // bottom edge down (β up) → right
    expect(gyroToTilt(30, 10, 90, N, S).y).toBeGreaterThan(0); // right edge down (γ up) → up
  });

  test('maps axes for screen angle 180', () => {
    expect(gyroToTilt(30, 10, 180, N, S).x).toBeLessThan(0);
    expect(gyroToTilt(40, 0, 180, N, S).y).toBeGreaterThan(0);
  });

  test('maps axes for screen angle 270', () => {
    expect(gyroToTilt(20, 0, 270, N, S).x).toBeGreaterThan(0);
    expect(gyroToTilt(30, 10, 270, N, S).y).toBeLessThan(0);
  });

  test('every screen angle is a rotation, never a mirror image', () => {
    for (const a of [0, 90, 180, 270] as const) {
      const ex = gyroToTilt(40, 0, a, N, S); // response to +dβ
      const ey = gyroToTilt(30, 10, a, N, S); // response to +dγ
      const det = ex.x * ey.y - ex.y * ey.x;
      expect(det, `angle ${a}`).toBeGreaterThan(0);
    }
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

  test('a tap on the board is reported once, a tap on a control never', () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const j = new PointerJoystick(el, 90);
    el.dispatchEvent(ptr('pointerdown', 1, 100, 100));
    expect(j.takeTap()).toBe(true);
    expect(j.takeTap()).toBe(false);
    el.dispatchEvent(ptr('pointerup', 1, 100, 100));
    const e = ptr('pointerdown', 2, 100, 100);
    Object.defineProperty(e, 'target', { value: { closest: (sel: string) => (sel.includes('[data-ui]') ? {} : null) } });
    el.dispatchEvent(e);
    expect(j.takeTap()).toBe(false);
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

  test('switching back from touch to gyro asks for permission again', () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const touchOnly = { ...defaultSettings(), controlMode: 'touch' as const };
    const m = new InputManager(el, touchOnly, { gyro: fakeGyro('granted'), keyboard: noKeys, touchDevice: true });
    let asked = 0;
    m.onPermissionNeeded(() => asked++);
    m.read(1 / 60);
    expect(asked).toBe(0);
    m.setSettings({ ...touchOnly, controlMode: 'gyro' });
    m.read(1 / 60);
    expect(asked).toBe(1);
  });

  test('a player who chose touch on the permission card is asked again when picking gyro', () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const m = new InputManager(el, defaultSettings(), { gyro: fakeGyro('granted'), keyboard: noKeys, touchDevice: true });
    let asked = 0;
    m.onPermissionNeeded(() => asked++);
    m.read(1 / 60); // card shown once
    m.setSettings({ ...defaultSettings(), controlMode: 'touch' }); // "Dokunmatikle oyna"
    m.read(1 / 60);
    m.setSettings({ ...defaultSettings(), controlMode: 'gyro' }); // later, from the pause menu
    m.read(1 / 60);
    expect(asked).toBe(2);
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

  test('engagement is judged on the tilt after sensitivity scaling', async () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const gyro = { ...fakeGyro('granted', true), read: () => ({ x: 0.05, y: 0 }) }; // 2.25° raw, 4.5° at ×2
    const m = new InputManager(el, { ...defaultSettings(), sensitivity: 2 }, { gyro, keyboard: noKeys, touchDevice: true });
    await m.requestGyro();
    expect(m.read(1 / 60).engaged).toBe(true);
  });

  test('touch input is marked instantRelease', () => {
    const el = new EventTarget() as unknown as HTMLElement;
    const m = new InputManager(el, { ...defaultSettings(), controlMode: 'touch' }, { gyro: fakeGyro('granted'), keyboard: noKeys, touchDevice: true });
    expect(m.read(1 / 60).instantRelease).toBe(true);
    const keys: KeyboardSource = { read: () => ({ x: 0, y: 1, active: true }), dispose() {} };
    const k = new InputManager(el, defaultSettings(), { gyro: fakeGyro('granted'), keyboard: keys, touchDevice: false });
    expect(k.read(1 / 60).instantRelease).toBeFalsy();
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

describe('GyroTilt', () => {
  function orient(beta: number, gamma: number) {
    return Object.assign(new Event('deviceorientation'), { beta, gamma });
  }

  test('recalibrates when the screen orientation changes', async () => {
    const { GyroTilt } = await import('../src/game/input/gyro');
    const target = new EventTarget();
    let angle: 0 | 90 = 0;
    const g = new GyroTilt({ target, screenAngle: () => angle, needsPermission: false });
    target.dispatchEvent(orient(40, 0)); // portrait hold, auto-calibrated
    expect(g.read()).toEqual({ x: 0, y: 0 });
    angle = 90;
    g.read(); // the game notices the new screen angle
    target.dispatchEvent(orient(2, 38)); // same comfortable hold, now in landscape
    expect(g.read()).toEqual({ x: 0, y: 0 });
    g.dispose();
  });
});
