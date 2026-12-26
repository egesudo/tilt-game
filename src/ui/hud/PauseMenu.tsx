import { t } from '../../i18n';
import { Icon } from '../Icon';

export function PauseMenu(p: {
  onResume: () => void;
  onRestart: () => void;
  onCalibrate: () => void;
  /** Opens the settings screen; coming back keeps this paused run. Not in a race. */
  onSettings?: () => void;
  /** Leaves to the level grid; the run is dropped, nothing is saved. */
  onExit: () => void;
}) {
  return (
    <div class="overlay" data-ui role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <div class="card">
        <h2 id="pause-title">{t('pause.title')}</h2>
        <div class="actions">
          <button class="btn primary" onClick={p.onResume} autoFocus><Icon name="play" size={20} /> {t('pause.resume')}</button>
          <button class="btn secondary" onClick={p.onRestart}><Icon name="rotateCcw" size={20} /> {t('pause.restart')}</button>
          <button class="btn secondary" onClick={p.onCalibrate}><Icon name="crosshair" size={20} /> {t('pause.calibrate')}</button>
          {p.onSettings && <button class="btn secondary" onClick={p.onSettings}><Icon name="settings" size={20} /> {t('menu.settings')}</button>}
          <button class="btn ghost" onClick={p.onExit}><Icon name="layoutGrid" size={20} /> {t('pause.exit')}</button>
        </div>
      </div>
    </div>
  );
}
