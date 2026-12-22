import { CONFIG } from '../config';
import type { ControlMode, Settings } from '../store/settings';
import type { TiltInput } from '../types';
import { GyroTilt } from './gyro';
import { KeyboardTilt } from './keyboard';
import { PointerJoystick } from './pointer';

export interface GyroSource {
  needsPermission(): boolean;
  requestPermission(): Promise<'granted' | 'denied'>;
  calibrate(): void;
  read(): { x: number; y: number } | null;
  dispose(): void;
  mapping?: { gain: number; maxTiltDeg: number; invertX: boolean; invertY: boolean; deadzoneDeg: number };
}

export interface KeyboardSource {
  read(dt: number): { x: number; y: number; active: boolean };
  dispose(): void;
}

export type InputSource = 'gyro' | 'touch' | 'keyboard';

/** Picks one input source and turns it into a TiltInput. */
export class InputManager {
  private readonly gyro: GyroSource;
  private readonly keyboard: KeyboardSource;
  private readonly joystick: PointerJoystick;
  private mode: ControlMode;
  private permission: 'unknown' | 'granted' | 'denied';
  private permissionAsked = false;
  private permissionCb: (() => void) | null = null;
  private source: InputSource = 'touch';
  private maxTiltDeg: number = CONFIG.defaultMaxTiltDeg;

  constructor(
    el: HTMLElement,
    private settings: Settings,
    deps?: { gyro?: GyroSource; keyboard?: KeyboardSource; touchDevice?: boolean },
  ) {
    this.gyro = deps?.gyro ?? new GyroTilt();
    this.keyboard = deps?.keyboard ?? new KeyboardTilt(window);
    this.joystick = new PointerJoystick(el, CONFIG.joystickRadiusPx);
    this.mode = settings.controlMode;
    const touchDevice = deps?.touchDevice ?? (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
    // Desktop browsers may expose requestPermission too; there is no motion sensor worth asking for.
    this.permission = !this.gyro.needsPermission() ? 'granted' : touchDevice ? 'unknown' : 'denied';
    this.applyMapping();
  }

  private applyMapping(): void {
    if (!this.gyro.mapping) return;
    this.gyro.mapping.gain = this.settings.gyroGain;
    this.gyro.mapping.maxTiltDeg = this.maxTiltDeg;
    this.gyro.mapping.invertX = this.settings.invertX;
    this.gyro.mapping.invertY = this.settings.invertY;
  }

  get activeSource(): InputSource {
    return this.source;
  }

  get permissionState(): 'unknown' | 'granted' | 'denied' {
    return this.permission;
  }

  onPermissionNeeded(cb: () => void): void {
    this.permissionCb = cb;
  }

  async requestGyro(): Promise<void> {
    this.permission = await this.gyro.requestPermission();
  }

  setMode(m: ControlMode): void {
    this.mode = m;
  }

  setSettings(s: Settings): void {
    this.settings = s;
    this.mode = s.controlMode;
    this.applyMapping();
  }

  setMaxTiltDeg(deg: number): void {
    this.maxTiltDeg = deg;
    this.applyMapping();
  }

  calibrate(): void {
    this.gyro.calibrate();
  }

  readJoystick() {
    return this.joystick.read();
  }

  read(dt: number): TiltInput {
    const wantsGyro = this.mode !== 'touch';
    if (wantsGyro && this.permission === 'unknown' && !this.permissionAsked) {
      this.permissionAsked = true;
      this.permissionCb?.();
    }

    const k = this.keyboard.read(dt);
    let x = 0;
    let y = 0;
    let engaged: boolean;
    const g = wantsGyro && this.permission === 'granted' ? this.gyro.read() : null;

    if (k.active) {
      this.source = 'keyboard';
      x = k.x;
      y = k.y;
      engaged = this.overThreshold(x, y);
    } else if (g) {
      this.source = 'gyro';
      x = g.x;
      y = g.y;
      engaged = this.overThreshold(x, y);
    } else {
      this.source = 'touch';
      const j = this.joystick.read();
      x = this.settings.invertX ? -j.x : j.x;
      y = this.settings.invertY ? -j.y : j.y;
      engaged = j.active;
    }

    const s = this.settings.sensitivity;
    x = Math.max(-1, Math.min(1, x * s));
    y = Math.max(-1, Math.min(1, y * s));
    return { x, y, engaged };
  }

  private overThreshold(x: number, y: number): boolean {
    return Math.hypot(x, y) * this.maxTiltDeg > CONFIG.moveThresholdDeg;
  }

  dispose(): void {
    this.gyro.dispose();
    this.keyboard.dispose();
    this.joystick.dispose();
  }
}
