import { t } from '../../i18n';
import { Icon } from '../Icon';
import { Logo } from '../Logo';

/** Over the live demo board: the logo, "Oyna", "Yarış" (Plan 7b; not in the lab) and "Ayarlar". */
export function Menu(p: { onPlay: () => void; onRace?: () => void; onSandbox?: () => void; onSettings?: () => void }) {
  return (
    <div class="shell menu screen-enter" data-ui>
      <Logo size={132} />
      <div class="menu-actions">
        <button class="btn primary big" onClick={p.onPlay} autoFocus>
          <Icon name="play" size={22} /> {t('menu.play')}
        </button>
        {p.onRace && (
          <button class="btn secondary" onClick={p.onRace}>
            <Icon name="trophy" size={20} /> {t('menu.race')}
          </button>
        )}
        {p.onSandbox && (
          <button class="btn secondary" onClick={p.onSandbox}>
            <Icon name="pencil" size={20} /> {t('menu.sandbox')}
          </button>
        )}
        {p.onSettings && (
          <button class="btn secondary" onClick={p.onSettings}>
            <Icon name="settings" size={20} /> {t('menu.settings')}
          </button>
        )}
      </div>
    </div>
  );
}
