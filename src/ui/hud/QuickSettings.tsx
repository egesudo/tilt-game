import type { ControlMode, Settings } from '../../game/store/settings';
import { t, type Key } from '../../i18n';

const MODES: { id: ControlMode; label: Key }[] = [
  { id: 'auto', label: 'settings.mode.auto' },
  { id: 'gyro', label: 'settings.mode.gyro' },
  { id: 'touch', label: 'settings.mode.touch' },
];

export function QuickSettings(p: { settings: Settings; onChange: (s: Settings) => void }) {
  const s = p.settings;
  const set = (patch: Partial<Settings>) => p.onChange({ ...s, ...patch });
  return (
    <div class="settings">
      <div class="segmented" role="group" aria-label={t('settings.control')}>
        {MODES.map((m) => (
          <button key={m.id} aria-pressed={s.controlMode === m.id} onClick={() => set({ controlMode: m.id })}>
            {t(m.label)}
          </button>
        ))}
      </div>
      <label>
        {t('settings.sensitivity')}
        <input type="range" min={0.5} max={2} step={0.1} value={s.sensitivity}
          onInput={(e) => set({ sensitivity: Number((e.target as HTMLInputElement).value) })} />
      </label>
      <label>
        {t('settings.gyroGain')}
        <input type="range" min={1} max={4} step={0.25} value={s.gyroGain}
          onInput={(e) => set({ gyroGain: Number((e.target as HTMLInputElement).value) })} />
      </label>
      <label>
        {t('settings.invertX')}
        <input type="checkbox" checked={s.invertX} onChange={(e) => set({ invertX: (e.target as HTMLInputElement).checked })} />
      </label>
      <label>
        {t('settings.ghost')}
        <input type="checkbox" checked={s.ghost} onChange={(e) => set({ ghost: (e.target as HTMLInputElement).checked })} />
      </label>
      <label>
        {t('settings.invertY')}
        <input type="checkbox" checked={s.invertY} onChange={(e) => set({ invertY: (e.target as HTMLInputElement).checked })} />
      </label>
    </div>
  );
}
