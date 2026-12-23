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
