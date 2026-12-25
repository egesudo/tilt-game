import { t } from '../../i18n';
import { Icon } from '../Icon';
import { formatDiff, formatTime } from '../format';

/** Stars are a reward, never a warning: empty ones are just faint. */
function Stars({ count }: { count: 1 | 2 | 3 }) {
  return (
    <div class="stars" role="img" aria-label={t('a11y.stars', { n: count })}>
      {[1, 2, 3].map((i) => (
        <span class={i <= count ? 'star on' : 'star'} style={{ animationDelay: `${(i - 1) * 120}ms` }}>
          <Icon name="star" size={i === 2 ? 44 : 36} />
        </span>
      ))}
    </div>
  );
}

export function ResultOverlay(p: {
  won: boolean;
  /** Failed by rolling off a Parkur path (the same panel, its own title). */
  fell?: boolean;
  timeMs: number;
  moves: number;
  stars?: 1 | 2 | 3;
  record?: boolean;
  /** Time minus the previous personal best; only when there was one. */
  diffMs?: number;
  hint?: string;
  hasNext: boolean;
  /** The next level is in a world that opens once this world is finished. */
  nextLocked?: boolean;
  onNext: () => void;
  onRetry: () => void;
  /** Back to the level grid. */
  onLevels: () => void;
}) {
  const canGoOn = p.won && p.hasNext && !p.nextLocked;
  return (
    <div class="overlay" data-ui role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div class="card">
        <h2 id="result-title">{p.won ? t('result.won') : p.fell ? t('result.fell') : t('result.failed')}</h2>
        {p.won && p.stars && <Stars count={p.stars} />}
        {p.won && p.record && <span class="badge-record">{t('result.record')}</span>}
        {p.won ? (
          <div class="stats">
            <div class="stat">
              <b>{formatTime(p.timeMs)}</b>
              <span>{t('result.time')}</span>
              {p.diffMs !== undefined && (
                <span class={p.diffMs <= -5 ? 'diff better' : 'diff'}>{formatDiff(p.diffMs)}</span>
              )}
            </div>
            <div class="stat"><b>{p.moves}</b><span>{t('result.moves')}</span></div>
          </div>
        ) : (
          p.hint && <p>{p.hint}</p>
        )}
        {p.won && p.hasNext && p.nextLocked && <p>{t('result.nextLocked')}</p>}
        <div class="actions">
          {canGoOn ? (
            <>
              <button class="btn primary" onClick={p.onNext} autoFocus>
                {t('result.next')} <Icon name="arrowRight" size={20} />
              </button>
              <button class="btn secondary" onClick={p.onRetry}>
                <Icon name="rotateCcw" size={20} /> {t('result.retry')}
              </button>
            </>
          ) : (
            <button class="btn primary" onClick={p.onRetry} autoFocus>
              <Icon name="rotateCcw" size={20} /> {p.won ? t('result.replay') : t('result.retry')}
            </button>
          )}
          <button class="btn ghost" onClick={p.onLevels}>
            <Icon name="layoutGrid" size={20} /> {t('result.levels')}
          </button>
        </div>
      </div>
    </div>
  );
}
