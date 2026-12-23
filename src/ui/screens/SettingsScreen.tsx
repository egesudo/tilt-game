import type { ControlMode, Settings } from '../../game/store/settings';
import { t, type Key } from '../../i18n';
import type { Lang } from '../../i18n/lang';
import { Icon } from '../Icon';
import { ScreenHeader } from './ScreenHeader';

const MODES: { id: ControlMode; label: Key }[] = [
  { id: 'auto', label: 'settings.mode.auto' },
  { id: 'gyro', label: 'settings.mode.gyro' },
  { id: 'touch', label: 'settings.mode.touch' },
];
/** Each language is named in itself. */
const LANG_NAMES: { id: Lang; label: string }[] = [
  { id: 'tr', label: 'Türkçe' },
  { id: 'en', label: 'English' },
];

/**
 * Every setting applies and saves at once. "Kalibre et" is offered only when opened from a
 * paused run (it applies to that run); otherwise a line explains it is automatic.
 */
export function SettingsScreen(p: {
  settings: Settings;
  onChange: (s: Settings) => void;
  onBack: () => void;
  onCalibrate?: () => void;
  canVibrate: boolean;
  onPreviewSound: () => void;
}) {
  const s = p.settings;
  const set = (patch: Partial<Settings>) => p.onChange({ ...s, ...patch });
  const check = (key: 'invertX' | 'invertY' | 'ghost' | 'reducedEffects' | 'vibration', label: Key) => (
    <label class="setting-row">
      {t(label)}
      <input type="checkbox" checked={s[key]} onChange={(e) => set({ [key]: (e.target as HTMLInputElement).checked })} />
    </label>
  );
  return (
    <div class="shell solid screen-enter" data-ui>
      <ScreenHeader title={t('settings.title')} onBack={p.onBack} />
      <div class="settings-body">
        <section class="settings-section">
          <h2>{t('settings.control')}</h2>
          <div class="segmented" role="group" aria-label={t('settings.control')}>
            {MODES.map((m) => (
              <button key={m.id} aria-pressed={s.controlMode === m.id} onClick={() => set({ controlMode: m.id })}>
                {t(m.label)}
              </button>
            ))}
          </div>
          <label class="setting-row">
            {t('settings.sensitivity')}
            <input type="range" min={0.5} max={2} step={0.1} value={s.sensitivity}
              onInput={(e) => set({ sensitivity: Number((e.target as HTMLInputElement).value) })} />
          </label>
          <label class="setting-row">
            {t('settings.gyroGain')}
            <input type="range" min={1} max={4} step={0.25} value={s.gyroGain}
              onInput={(e) => set({ gyroGain: Number((e.target as HTMLInputElement).value) })} />
          </label>
          {check('invertX', 'settings.invertX')}
          {check('invertY', 'settings.invertY')}
          {p.onCalibrate ? (
            <button class="btn secondary" onClick={p.onCalibrate}>
              <Icon name="crosshair" size={20} /> {t('pause.calibrate')}
            </button>
          ) : (
            <p class="setting-note">{t('settings.calibrateAuto')}</p>
          )}
        </section>
        <section class="settings-section">
          <h2>{t('settings.game')}</h2>
          {check('ghost', 'settings.ghost')}
        </section>
        <section class="settings-section">
          <h2>{t('settings.look')}</h2>
          {check('reducedEffects', 'settings.reduced')}
        </section>
        <section class="settings-section">
          <h2>{t('settings.sound')}</h2>
          <label class="setting-row">
            {t('settings.sfx')}
            <input type="range" min={0} max={1} step={0.05} value={s.sfxVolume}
              onInput={(e) => set({ sfxVolume: Number((e.target as HTMLInputElement).value) })}
              onChange={p.onPreviewSound} />
          </label>
          <label class="setting-row">
            {t('settings.music')}
            <input type="range" min={0} max={1} step={0.05} value={s.musicVolume}
              onInput={(e) => set({ musicVolume: Number((e.target as HTMLInputElement).value) })} />
          </label>
          {p.canVibrate && check('vibration', 'settings.vibration')}
        </section>
        <section class="settings-section">
          <h2>{t('settings.language')}</h2>
          <div class="segmented two" role="group" aria-label={t('settings.language')}>
            {LANG_NAMES.map((l) => (
              <button key={l.id} lang={l.id} aria-pressed={s.lang === l.id} onClick={() => set({ lang: l.id })}>
                {l.label}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
