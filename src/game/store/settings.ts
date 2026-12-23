export type ControlMode = 'auto' | 'gyro' | 'touch';

export interface Settings {
  v: 1;
  controlMode: ControlMode;
  sensitivity: number;
  invertX: boolean;
  invertY: boolean;
  gyroGain: number;
  /** Personal-best ghost on/off. The solution ghost is always available. */
  ghost: boolean;
}

const KEY = 'tilt.settings.v1';
const MODES: readonly ControlMode[] = ['auto', 'gyro', 'touch'];

export function defaultSettings(): Settings {
  return { v: 1, controlMode: 'auto', sensitivity: 1, invertX: false, invertY: false, gyroGain: 2, ghost: true };
}

const inRange = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

export function loadSettings(storage: Storage): Settings {
  const d = defaultSettings();
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(KEY) ?? 'null');
  } catch {
    return d;
  }
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  return {
    v: 1,
    controlMode: MODES.includes(r.controlMode as ControlMode) ? (r.controlMode as ControlMode) : d.controlMode,
    sensitivity: inRange(r.sensitivity, 0.5, 2) ? r.sensitivity : d.sensitivity,
    invertX: typeof r.invertX === 'boolean' ? r.invertX : d.invertX,
    invertY: typeof r.invertY === 'boolean' ? r.invertY : d.invertY,
    gyroGain: inRange(r.gyroGain, 1, 4) ? r.gyroGain : d.gyroGain,
    ghost: typeof r.ghost === 'boolean' ? r.ghost : d.ghost,
  };
}

export function saveSettings(storage: Storage, s: Settings): void {
  try {
    storage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked (private mode): settings simply do not persist.
  }
}
