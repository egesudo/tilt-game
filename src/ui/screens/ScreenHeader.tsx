import { t } from '../../i18n';
import { Icon } from '../Icon';

export function ScreenHeader(p: { title: string; onBack: () => void }) {
  return (
    <header class="shell-header">
      <button class="btn-round" aria-label={t('nav.back')} onClick={p.onBack}>
        <Icon name="arrowLeft" />
      </button>
      <h1>{p.title}</h1>
    </header>
  );
}
