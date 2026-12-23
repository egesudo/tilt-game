import { t, type Key } from '../../i18n';
import { Icon } from '../Icon';
import type { WorldCard } from '../select';
import { ScreenHeader } from './ScreenHeader';

export const worldName = (world: number, lab: boolean) => t(lab ? 'world.name.lab' : (`world.name.${world}` as Key));

export function WorldSelect(p: { cards: WorldCard[]; lab: boolean; onOpen: (world: number) => void; onBack: () => void }) {
  return (
    <div class="shell solid screen-enter" data-ui>
      <ScreenHeader title={t('worlds.title')} onBack={p.onBack} />
      <div class="world-list">
        {p.cards.map((c) => {
          const open = c.state === 'open';
          return (
            <button
              key={c.world}
              class={`world-card ${c.state}`}
              aria-disabled={open ? undefined : 'true'}
              onClick={open ? () => p.onOpen(c.world) : undefined}
            >
              <span class="world-label">{t('world.label', { n: c.world })}</span>
              <span class="world-name">{worldName(c.world, p.lab)}</span>
              {c.state === 'open' && (
                <span class="world-stars">
                  <Icon name="star" size={18} /> {c.stars} / {c.maxStars}
                </span>
              )}
              {c.state === 'locked' && (
                <span class="world-note">
                  <Icon name="lock" size={18} /> {t('world.locked', { n: c.world - 1 })}
                </span>
              )}
              {c.state === 'soon' && <span class="world-note">{t('world.soon')}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
