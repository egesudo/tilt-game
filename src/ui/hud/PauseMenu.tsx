import { t } from '../../i18n';
import type { Settings } from '../../game/store/settings';
import { Icon } from '../Icon';
import { QuickSettings } from './QuickSettings';

export function PauseMenu(p: {
  settings: Settings;
  onSettings: (s: Settings) => void;
  onResume: () => void;
  onRestart: () => void;
  onCalibrate: () => void;
}) {
  return (
    <div class="overlay" data-ui role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <div class="card">
        <h2 id="pause-title">{t('pause.title')}</h2>
        <div class="actions">
          <button class="btn primary" onClick={p.onResume} autoFocus><Icon name="play" size={20} /> {t('pause.resume')}</button>
          <button class="btn secondary" onClick={p.onRestart}><Icon name="rotateCcw" size={20} /> {t('pause.restart')}</button>
          <button class="btn secondary" onClick={p.onCalibrate}><Icon name="crosshair" size={20} /> {t('pause.calibrate')}</button>
        </div>
        <QuickSettings settings={p.settings} onChange={p.onSettings} />
      </div>
    </div>
  );
}
