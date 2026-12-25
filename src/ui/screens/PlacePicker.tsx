import { t, type Key } from '../../i18n';
import { PLACES, starsToUnlock, type Backdrop } from '../../game/places/places';
import { Icon } from '../Icon';
import { ScreenHeader } from './ScreenHeader';

/** Where the toy plays: every place with its picture (one not yet open says how many stars it needs), then the plain backdrop. */
export function PlacePicker(p: { chosen: Backdrop; stars: number; onPick: (id: Backdrop) => void; onBack: () => void }) {
  return (
    <div class="shell solid screen-enter" data-ui>
      <ScreenHeader title={t('place.title')} onBack={p.onBack} />
      <div class="world-list">
        {PLACES.map(({ id }) => {
          const left = starsToUnlock(id, p.stars);
          const open = left === 0;
          return (
            <button
              key={id}
              class={`world-card place-card ${open ? 'open' : 'locked'}${id === p.chosen ? ' chosen' : ''}`}
              aria-disabled={open ? undefined : 'true'}
              aria-pressed={open ? id === p.chosen : undefined}
              onClick={open ? () => p.onPick(id) : undefined}
            >
              <img class="place-thumb" src={`${import.meta.env.BASE_URL}assets/places/${id}/thumb.webp`} alt="" loading="lazy" />
              <span class="world-name">{t(`place.${id}` as Key)}</span>
              {open ? (
                id === p.chosen && <span class="world-note place-chosen"><Icon name="check" size={18} /></span>
              ) : (
                <span class="world-note">
                  <Icon name="lock" size={18} /> {t('place.locked', { n: left })}
                </span>
              )}
            </button>
          );
        })}
        <button
          class={`world-card place-card open${p.chosen === 'plain' ? ' chosen' : ''}`}
          aria-pressed={p.chosen === 'plain'}
          onClick={() => p.onPick('plain')}
        >
          <span class="place-thumb place-plain" aria-hidden="true" />
          <span class="world-name">{t('place.plain')}</span>
          {p.chosen === 'plain' && <span class="world-note place-chosen"><Icon name="check" size={18} /></span>}
        </button>
      </div>
    </div>
  );
}
