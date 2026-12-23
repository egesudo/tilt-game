import { t } from '../../i18n';
import type { Signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { Icon } from '../Icon';
import { formatTime } from '../format';

export function TopBar(p: { code: string; name: string; timeMs: Signal<number>; onPause: () => void; children?: ComponentChildren }) {
  return (
    <header class="bar top" data-ui>
      <div class="top-group">
        <button class="btn-round" aria-label={t('hud.pause')} onClick={p.onPause}>
          <Icon name="pause" />
        </button>
        <div class="level-title">
          <span class="level-code">{p.code}</span>
          <span class="level-name">{p.name}</span>
        </div>
      </div>
      <span class="timer" aria-label={t('a11y.time')}>{formatTime(p.timeMs.value)}</span>
      {p.children}
    </header>
  );
}
