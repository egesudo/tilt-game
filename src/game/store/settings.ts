import { defaultLang, LANGS, type Lang } from '../../i18n/lang';

export type ControlMode = 'auto' | 'gyro' | 'touch';

export interface Settings {
  v: 2;
  controlMode: ControlMode;
  sensitivity: number;
  invertX: boolean;
  invertY: boolean;
  gyroGain: number;
  /** Personal-best ghost on/off. The solution ghost is always available. */
  ghost: boolean;
  /** Fewer moving effects: no squash/pulse/flow, no UI transitions, a still menu demo, the low quality tier. */
  reducedEffects: boolean;
  lang: Lang;
}

const KEY = 'tilt.settings.v2';
/** Read once to migrate; never written or removed. */
const KEY_V1 = 'tilt.settings.v1';
const MODES: readonly ControlMode[] = ['auto', 'gyro', 'touch'];

const deviceLang = () => (typeof navigator === 'undefined' ? undefined : navigator.language);

export function defaultSettings(navLang: string | undefined = deviceLang()): Settings {
  return {
    v: 2, controlMode: 'auto', sensitivity: 1, invertX: false, invertY: false, gyroGain: 2, ghost: true,
    reducedEffects: false, lang: defaultLang(navLang),
  };
}

const inRange = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

export function loadSettings(storage: Storage, navLang: string | undefined = deviceLang()): Settings {
  const d = defaultSettings(navLang);
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(KEY) ?? storage.getItem(KEY_V1) ?? 'null');
  } catch {
    return d;
  }
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  return {
    v: 2,
    controlMode: MODES.includes(r.controlMode as ControlMode) ? (r.controlMode as ControlMode) : d.controlMode,
    sensitivity: inRange(r.sensitivity, 0.5, 2) ? r.sensitivity : d.sensitivity,
    invertX: typeof r.invertX === 'boolean' ? r.invertX : d.invertX,
    invertY: typeof r.invertY === 'boolean' ? r.invertY : d.invertY,
    gyroGain: inRange(r.gyroGain, 1, 4) ? r.gyroGain : d.gyroGain,
    ghost: typeof r.ghost === 'boolean' ? r.ghost : d.ghost,
    reducedEffects: typeof r.reducedEffects === 'boolean' ? r.reducedEffects : d.reducedEffects,
    lang: LANGS.includes(r.lang as Lang) ? (r.lang as Lang) : d.lang,
  };
}

export function saveSettings(storage: Storage, s: Settings): void {
  try {
    storage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked (private mode): settings simply do not persist.
  }
}
