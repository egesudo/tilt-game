import { t } from '../../i18n';
import { Icon } from '../Icon';
import { Logo } from '../Logo';

/** Over the live demo board: the logo, "Oyna" and (from Plan 4a Task 6) "Ayarlar". */
export function Menu(p: { onPlay: () => void; onSettings?: () => void }) {
  return (
    <div class="shell menu screen-enter" data-ui>
      <Logo size={132} />
      <div class="menu-actions">
        <button class="btn primary big" onClick={p.onPlay} autoFocus>
          <Icon name="play" size={22} /> {t('menu.play')}
        </button>
        {p.onSettings && (
          <button class="btn secondary" onClick={p.onSettings}>
            <Icon name="settings" size={20} /> {t('menu.settings')}
          </button>
        )}
      </div>
    </div>
  );
}
