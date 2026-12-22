import { Icon } from '../Icon';
import { formatTime } from '../format';

export function ResultOverlay(p: {
  won: boolean;
  timeMs: number;
  moves: number;
  hint?: string;
  hasNext: boolean;
  onNext: () => void;
  onRetry: () => void;
}) {
  return (
    <div class="overlay" data-ui role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div class="card">
        <h2 id="result-title">{p.won ? 'Harika!' : 'Tekrar dene'}</h2>
        {p.won ? (
          <div class="stats">
            <div class="stat"><b>{formatTime(p.timeMs)}</b><span>süre</span></div>
            <div class="stat"><b>{p.moves}</b><span>hamle</span></div>
          </div>
        ) : (
          p.hint && <p>{p.hint}</p>
        )}
        <div class="actions">
          {p.won && p.hasNext ? (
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
