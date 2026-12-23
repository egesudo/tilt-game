import { expect, test } from 'vitest';
import { defaultSettings, loadSettings, saveSettings } from '../src/game/store/settings';

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

test('settings round-trip', () => {
  const s = memoryStorage();
  const v = { ...defaultSettings(), controlMode: 'touch' as const, invertX: true, sensitivity: 1.4 };
  saveSettings(s, v);
  expect(loadSettings(s)).toEqual(v);
});

test('corrupt JSON returns defaults', () => {
  const s = memoryStorage();
  s.setItem('tilt.settings.v1', '{not json');
  expect(loadSettings(s)).toEqual(defaultSettings());
});

test('out-of-range values are replaced by defaults', () => {
  const s = memoryStorage();
  s.setItem('tilt.settings.v1', JSON.stringify({ v: 1, controlMode: 'laser', sensitivity: 99 }));
  const r = loadSettings(s);
  expect(r.controlMode).toBe('auto');
  expect(r.sensitivity).toBe(defaultSettings().sensitivity);
});

test('ghost defaults to on and survives a round trip', () => {
  const s = memoryStorage();
  expect(defaultSettings().ghost).toBe(true);
  saveSettings(s, { ...defaultSettings(), ghost: false });
  expect(loadSettings(s).ghost).toBe(false);
});

test('missing or invalid ghost falls back to true', () => {
  const s = memoryStorage();
  s.setItem('tilt.settings.v1', JSON.stringify({ v: 1, controlMode: 'gyro', sensitivity: 1, invertX: false, invertY: false, gyroGain: 2 }));
  expect(loadSettings(s).ghost).toBe(true);
  s.setItem('tilt.settings.v1', JSON.stringify({ v: 1, ghost: 'no' }));
  expect(loadSettings(s).ghost).toBe(true);
});

test('v1 settings migrate to v3 without loss', () => {
  const s = memoryStorage();
  s.setItem('tilt.settings.v1', JSON.stringify({ v: 1, controlMode: 'touch', sensitivity: 1.4, invertX: true, invertY: false, gyroGain: 3, ghost: false }));
  expect(loadSettings(s, 'tr-TR')).toEqual({
    v: 3, controlMode: 'touch', sensitivity: 1.4, invertX: true, invertY: false, gyroGain: 3, ghost: false, reducedEffects: false, lang: 'tr',
    sfxVolume: 0.8, musicVolume: 0.35, vibration: true,
  });
});

test('v2 wins over v1', () => {
  const s = memoryStorage();
  s.setItem('tilt.settings.v1', JSON.stringify({ v: 1, controlMode: 'touch' }));
  s.setItem('tilt.settings.v2', JSON.stringify({ v: 2, controlMode: 'gyro' }));
  expect(loadSettings(s, 'tr-TR').controlMode).toBe('gyro');
});

test('lang defaults from the device language', () => {
  expect(loadSettings(memoryStorage(), 'en-GB').lang).toBe('en');
  expect(loadSettings(memoryStorage(), 'tr-TR').lang).toBe('tr');
  expect(defaultSettings('tr').lang).toBe('tr');
});

test('invalid lang or reducedEffects fall back', () => {
  const s = memoryStorage();
  s.setItem('tilt.settings.v2', JSON.stringify({ v: 2, lang: 'de', reducedEffects: 'yes' }));
  const r = loadSettings(s, 'en-US');
  expect(r.lang).toBe('en');
  expect(r.reducedEffects).toBe(false);
});

test('saveSettings writes the v3 key', () => {
  const s = memoryStorage();
  s.setItem('tilt.settings.v1', 'old');
  s.setItem('tilt.settings.v2', 'older');
  const v = { ...defaultSettings('tr'), reducedEffects: true };
  saveSettings(s, v);
  expect(JSON.parse(s.getItem('tilt.settings.v3')!)).toEqual(v);
  expect(s.getItem('tilt.settings.v1')).toBe('old');
  expect(s.getItem('tilt.settings.v2')).toBe('older');
});

test('a throwing storage gives defaults and saving does not throw', () => {
  const boom = () => { throw new Error('blocked'); };
  const st = { length: 0, clear: boom, getItem: boom, key: boom, removeItem: boom, setItem: boom } as unknown as Storage;
  expect(loadSettings(st, 'en-US')).toEqual(defaultSettings('en-US'));
  expect(() => saveSettings(st, defaultSettings('en-US'))).not.toThrow();
});

test('v3 defaults add sound and vibration', () => {
  const d = defaultSettings('tr');
  expect(d.v).toBe(3);
  expect(d.sfxVolume).toBe(0.8);
  expect(d.musicVolume).toBe(0.35);
  expect(d.vibration).toBe(true);
});

test('a v2 record migrates to v3 and keeps v2', () => {
  const s = memoryStorage();
  s.setItem('tilt.settings.v2', JSON.stringify({ v: 2, ghost: false, lang: 'en' }));
  const r = loadSettings(s, 'tr-TR');
  expect(r).toMatchObject({ v: 3, ghost: false, lang: 'en', sfxVolume: 0.8, musicVolume: 0.35, vibration: true });
  saveSettings(s, r);
  expect(s.getItem('tilt.settings.v2')).not.toBeNull();
  expect(s.getItem('tilt.settings.v3')).not.toBeNull();
});

test('out-of-range volumes fall back to defaults', () => {
  const s = memoryStorage();
  s.setItem('tilt.settings.v3', JSON.stringify({ v: 3, sfxVolume: 1.5, musicVolume: -1, vibration: 'yes' }));
  const r = loadSettings(s, 'tr-TR');
  expect(r.sfxVolume).toBe(0.8);
  expect(r.musicVolume).toBe(0.35);
  expect(r.vibration).toBe(true);
});

test('a v3 record round-trips', () => {
  const s = memoryStorage();
  const v = { ...defaultSettings('en'), sfxVolume: 0, musicVolume: 1, vibration: false };
  saveSettings(s, v);
  expect(loadSettings(s, 'tr-TR')).toEqual(v);
});
