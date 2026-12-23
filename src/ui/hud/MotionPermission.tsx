import { t } from '../../i18n';
import { Icon } from '../Icon';

export function MotionPermission(p: { onEnable: () => void; onTouch: () => void }) {
  return (
    <div class="overlay" data-ui role="dialog" aria-modal="true" aria-labelledby="motion-title">
      <div class="card">
        <Icon name="smartphone" size={40} />
        <h2 id="motion-title">{t('motion.title')}</h2>
        <p>{t('motion.body')}</p>
        <div class="actions">
          <button class="btn primary" onClick={p.onEnable} autoFocus>{t('motion.enable')}</button>
          <button class="btn ghost" onClick={p.onTouch}>{t('motion.touch')}</button>
        </div>
      </div>
    </div>
  );
}
