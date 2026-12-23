import type { LevelData } from '../../game/level/schema';
import { t } from '../../i18n';
import { Icon } from '../Icon';
import { formatTime, goalLines, parLine } from '../format';

/** Desktop only (.wide-only): the goal, the three-star target and the personal best (spec 6.4). */
export function GoalPanel(p: { level: LevelData; bestMs?: number }) {
  const par = parLine(p.level.par);
  return (
    <div class="goal-panel wide-only">
      <section>
        <h3>{t('goal.title')}</h3>
        {goalLines(p.level).map((line) => <p key={line}>{line}</p>)}
      </section>
      {par && (
        <section>
          <h3>{t('panel.par')}</h3>
          <p class="par-line">
            <span class="par-stars" aria-hidden="true">
              {[1, 2, 3].map((i) => <Icon key={i} name="star" size={16} />)}
            </span>
            {par}
          </p>
        </section>
      )}
      <section>
        <h3>{t('panel.record')}</h3>
        <p class="record">{p.bestMs === undefined ? '—' : formatTime(p.bestMs)}</p>
      </section>
    </div>
  );
}
