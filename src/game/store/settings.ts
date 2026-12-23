import { defaultLang, LANGS, type Lang } from '../../i18n/lang';

export type ControlMode = 'auto' | 'gyro' | 'touch';

export interface Settings {
  v: 3;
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
  /** Sound effects volume, 0 = off. */
  sfxVolume: number;
  /** Music volume, 0 = off (the music engine does not run). */
  musicVolume: number;
  /** Haptics, where the browser has navigator.vibrate. */
  vibration: boolean;
}

const KEY = 'tilt.settings.v3';
/** Read once to migrate; never written or removed. */
const KEY_V2 = 'tilt.settings.v2';
/** Read once to migrate; never written or removed. */
const KEY_V1 = 'tilt.settings.v1';
const MODES: readonly ControlMode[] = ['auto', 'gyro', 'touch'];

const deviceLang = () => (typeof navigator === 'undefined' ? undefined : navigator.language);

export function defaultSettings(navLang: string | undefined = deviceLang()): Settings {
  return {
    v: 3, controlMode: 'auto', sensitivity: 1, invertX: false, invertY: false, gyroGain: 2, ghost: true,
    reducedEffects: false, lang: defaultLang(navLang), sfxVolume: 0.8, musicVolume: 0.35, vibration: true,
  };
}

const inRange = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

export function loadSettings(storage: Storage, navLang: string | undefined = deviceLang()): Settings {
  const d = defaultSettings(navLang);
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(KEY) ?? storage.getItem(KEY_V2) ?? storage.getItem(KEY_V1) ?? 'null');
  } catch {
    return d;
  }
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  return {
    v: 3,
    controlMode: MODES.includes(r.controlMode as ControlMode) ? (r.controlMode as ControlMode) : d.controlMode,
    sensitivity: inRange(r.sensitivity, 0.5, 2) ? r.sensitivity : d.sensitivity,
    invertX: typeof r.invertX === 'boolean' ? r.invertX : d.invertX,
    invertY: typeof r.invertY === 'boolean' ? r.invertY : d.invertY,
    gyroGain: inRange(r.gyroGain, 1, 4) ? r.gyroGain : d.gyroGain,
    ghost: typeof r.ghost === 'boolean' ? r.ghost : d.ghost,
    reducedEffects: typeof r.reducedEffects === 'boolean' ? r.reducedEffects : d.reducedEffects,
    lang: LANGS.includes(r.lang as Lang) ? (r.lang as Lang) : d.lang,
    sfxVolume: inRange(r.sfxVolume, 0, 1) ? r.sfxVolume : d.sfxVolume,
    musicVolume: inRange(r.musicVolume, 0, 1) ? r.musicVolume : d.musicVolume,
    vibration: typeof r.vibration === 'boolean' ? r.vibration : d.vibration,
  };
}

export function saveSettings(storage: Storage, s: Settings): void {
  try {
    storage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked (private mode): settings simply do not persist.
  }
}
