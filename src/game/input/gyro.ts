import { CONFIG } from '../config';

export type ScreenAngle = 0 | 90 | 180 | 270;

export interface GyroMapping {
  gain: number;
  deadzoneDeg: number;
  maxTiltDeg: number;
  invertX: boolean;
  invertY: boolean;
}

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));
const dead = (v: number, dz: number) => Math.sign(v) * Math.max(0, Math.abs(v) - dz);

export function lowPass(prev: number, next: number, alpha: number): number {
  return prev + (next - prev) * alpha;
}

/** Phone orientation (deg) → tilt input in [-1, 1], compensating for screen rotation. */
export function gyroToTilt(
  beta: number,
  gamma: number,
  screenAngle: ScreenAngle,
  neutral: { beta: number; gamma: number },
  s: GyroMapping,
): { x: number; y: number } {
  const db = beta - neutral.beta;
  const dg = gamma - neutral.gamma;
  let x: number;
  let y: number;
  switch (screenAngle) {
    case 90: x = -db; y = dg; break;
    case 180: x = -dg; y = db; break;
    case 270: x = db; y = -dg; break;
    default: x = dg; y = -db;
  }
  const k = s.gain / s.maxTiltDeg;
  x = clamp1(dead(x, s.deadzoneDeg) * k) || 0;
  y = clamp1(dead(y, s.deadzoneDeg) * k) || 0;
  return { x: s.invertX ? -x : x, y: s.invertY ? -y : y };
}

function currentScreenAngle(): ScreenAngle {
  const a = screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0;
  const n = ((Math.round(a / 90) * 90) % 360 + 360) % 360;
  return n as ScreenAngle;
}

type PermissionApi = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** DeviceOrientation reader with smoothing and calibration. */
export class GyroTilt {
  private beta = 0;
  private gamma = 0;
  private has = false;
  private neutral = { beta: 0, gamma: 0 };
  private calibrated = false;
  mapping: GyroMapping = {
    gain: CONFIG.gyroGain,
    deadzoneDeg: CONFIG.gyroDeadzoneDeg,
    maxTiltDeg: CONFIG.defaultMaxTiltDeg,
    invertX: false,
    invertY: false,
  };

  private readonly onOrientation = (e: DeviceOrientationEvent) => {
    if (e.beta == null || e.gamma == null) return;
    if (!this.has) {
      this.beta = e.beta;
      this.gamma = e.gamma;
      this.has = true;
    } else {
      this.beta = lowPass(this.beta, e.beta, CONFIG.gyroAlpha);
      this.gamma = lowPass(this.gamma, e.gamma, CONFIG.gyroAlpha);
    }
    if (!this.calibrated) this.calibrate();
  };

  constructor() {
    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && !this.needsPermission()) {
      window.addEventListener('deviceorientation', this.onOrientation);
    }
  }

  needsPermission(): boolean {
    const api = (globalThis as unknown as { DeviceOrientationEvent?: PermissionApi }).DeviceOrientationEvent;
    return typeof api?.requestPermission === 'function' && !this.listening;
  }

  private listening = false;

  async requestPermission(): Promise<'granted' | 'denied'> {
    const api = (globalThis as unknown as { DeviceOrientationEvent?: PermissionApi }).DeviceOrientationEvent;
    try {
      const r = api?.requestPermission ? await api.requestPermission() : 'granted';
      if (r === 'granted' && !this.listening) {
        window.addEventListener('deviceorientation', this.onOrientation);
        this.listening = true;
      }
      return r;
    } catch {
      return 'denied';
    }
  }

  calibrate(): void {
    if (!this.has) return;
    this.neutral = { beta: this.beta, gamma: this.gamma };
    this.calibrated = true;
  }

  read(): { x: number; y: number } | null {
    if (!this.has) return null;
    return gyroToTilt(this.beta, this.gamma, currentScreenAngle(), this.neutral, this.mapping);
  }

  dispose(): void {
    window.removeEventListener('deviceorientation', this.onOrientation);
  }
}
