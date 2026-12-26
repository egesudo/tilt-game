import type { ComponentChildren } from 'preact';
import { pick, t } from '../../i18n';
import { Icon } from '../Icon';
import type { LevelTile } from '../select';
import { ScreenHeader } from './ScreenHeader';

export function LevelGrid(p: {
  title: string;
  tiles: LevelTile[];
  onOpen: (id: string) => void;
  onBack: () => void;
  /** Shown under the header (the race list's difficulty and world tabs). */
  header?: ComponentChildren;
  /** Shown under the grid. */
  footer?: ComponentChildren;
}) {
  return (
    <div class="shell solid screen-enter" data-ui>
      <ScreenHeader title={p.title} onBack={p.onBack} />
      {p.header}
      <div class="level-grid">
        {p.tiles.map((tile) => {
          const locked = tile.state === 'locked';
          return (
            <button
              key={tile.id}
              class={`level-tile ${tile.state}`}
              aria-disabled={locked ? 'true' : undefined}
              onClick={locked ? undefined : () => p.onOpen(tile.id)}
            >
              <span class="tile-code">{tile.code}</span>
              <span class="tile-name">{pick(tile.name)}</span>
              {tile.stars !== undefined && (
                <span class="tile-stars" role="img" aria-label={t('a11y.stars', { n: tile.stars })}>
                  {[1, 2, 3].map((i) => (
                    <span key={i} class={i <= tile.stars! ? 'star on' : 'star'}>
                      <Icon name="star" size={16} />
                    </span>
                  ))}
                </span>
              )}
              {tile.trophy && (
                <span class={`tile-trophy trophy-${tile.trophy}`} role="img" aria-label={t(`race.trophy.${tile.trophy}`)}>
                  <Icon name="trophy" size={18} />
                </span>
              )}
              {locked && (
                <span class="tile-lock" role="img" aria-label={t('a11y.locked')}>
                  <Icon name="lock" size={18} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {p.footer}
    </div>
  );
}
