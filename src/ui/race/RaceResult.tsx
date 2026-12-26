import { t } from '../../i18n';
import type { Difficulty, Trophy } from '../../game/race/types';
import { Icon } from '../Icon';
import { formatTime } from '../format';

export type RaceOutcome = { won: true; youMs: number; rivalMs: number; trophy: Trophy | null } | { won: false; rivalMs: number };

const HARDER: Record<Difficulty, Difficulty | null> = { easy: 'medium', medium: 'hard', hard: null };

/** The race's end (spec §5.3): your margin and a new trophy, or the rival's time. Losing costs nothing. */
export function RaceResult(p: { outcome: RaceOutcome; difficulty: Difficulty; onRetry: () => void; onHarder: (d: Difficulty) => void; onLevels: () => void }) {
  const o = p.outcome;
  const harder = HARDER[p.difficulty];
  return (
    <div class="overlay" data-ui role="dialog" aria-modal="true" aria-labelledby="race-result-title">
      <div class="card race-result">
        <h2 id="race-result-title">{o.won ? t('race.won') : `${t('race.lost')} · ${formatTime(o.rivalMs)}`}</h2>
        {o.won && (
          <>
            <div class="stats">
              <div class="stat">
                <b>{formatTime(o.youMs)}</b>
                <span>{t('race.you')}</span>
              </div>
              <div class="stat">
                <b>{formatTime(o.rivalMs)}</b>
                <span>{t('race.rival')}</span>
              </div>
            </div>
            <p class="race-ahead">{t('race.ahead', { t: formatTime(o.rivalMs - o.youMs) })}</p>
            {o.trophy && (
              <p class={`race-trophy trophy-${o.trophy}`}>
                <Icon name="trophy" size={28} />
                <span>{t('race.newTrophy', { name: t(`race.trophy.${o.trophy}`) })}</span>
              </p>
            )}
          </>
        )}
        <div class="actions">
          <button class="btn primary" onClick={p.onRetry} autoFocus>
            <Icon name="rotateCcw" size={20} /> {t('result.retry')}
          </button>
          {o.won && harder && (
            <button class="btn secondary" onClick={() => p.onHarder(harder)}>
              <Icon name="trophy" size={20} /> {t('race.harder')}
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
