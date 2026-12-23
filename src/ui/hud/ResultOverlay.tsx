import { Icon } from '../Icon';
import { formatDiff, formatTime } from '../format';

/** Stars are a reward, never a warning: empty ones are just faint. */
function Stars({ count }: { count: 1 | 2 | 3 }) {
  return (
    <div class="stars" role="img" aria-label={`${count} / 3 yıldız`}>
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
}) {
  const canGoOn = p.won && p.hasNext && !p.nextLocked;
  return (
    <div class="overlay" data-ui role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div class="card">
        <h2 id="result-title">{p.won ? 'Harika!' : 'Tuzağa düştü'}</h2>
        {p.won && p.stars && <Stars count={p.stars} />}
        {p.won && p.record && <span class="badge-record">Yeni rekor</span>}
        {p.won ? (
          <div class="stats">
            <div class="stat">
              <b>{formatTime(p.timeMs)}</b>
              <span>süre</span>
              {p.diffMs !== undefined && (
                <span class={p.diffMs <= -5 ? 'diff better' : 'diff'}>{formatDiff(p.diffMs)}</span>
              )}
            </div>
            <div class="stat"><b>{p.moves}</b><span>hamle</span></div>
          </div>
        ) : (
          p.hint && <p>{p.hint}</p>
        )}
        {p.won && p.hasNext && p.nextLocked && <p>Sonraki dünya için bu dünyanın kalan seviyelerini bitir.</p>}
        <div class="actions">
          {canGoOn ? (
            <>
              <button class="btn primary" onClick={p.onNext} autoFocus>
                Sonraki <Icon name="arrowRight" size={20} />
              </button>
              <button class="btn secondary" onClick={p.onRetry}>
                <Icon name="rotateCcw" size={20} /> Tekrar
              </button>
            </>
          ) : (
            <button class="btn primary" onClick={p.onRetry} autoFocus>
              <Icon name="rotateCcw" size={20} /> {p.won ? 'Baştan oyna' : 'Tekrar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
