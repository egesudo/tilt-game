import { t } from '../../i18n';
import type { Signal } from '@preact/signals';
import { Icon } from '../Icon';
import { TiltGauge } from './TiltGauge';

export function BottomBar(p: {
  moves: Signal<number>;
  parMoves?: number;
  tilt: Signal<{ x: number; y: number; total: number }>;
  maxTiltDeg: number;
  ghostTilt?: Signal<{ x: number; y: number } | null>;
  /** Shown after repeated failures: plays the solution ghost. */
  onHow?: () => void;
  /** Desktop only: "R Tekrar". */
  onRestart: () => void;
}) {
  return (
    <footer class="bar bottom" data-ui>
      <span class="pill moves">
        <Icon name="hand" size={18} />
        {p.moves.value} {t(p.moves.value === 1 ? 'hud.move' : 'hud.moves')}
        {p.parMoves !== undefined && <span class="par">/ {p.parMoves}</span>}
      </span>
      {p.onHow && (
        <button class="btn secondary how" onClick={p.onHow} aria-label={t('hud.how')}>
          <Icon name="route" size={18} /> {t('hud.how')}
        </button>
      )}
      <TiltGauge tilt={p.tilt} maxDeg={p.maxTiltDeg} ghost={p.ghostTilt} />
      <button class="btn secondary wide-only restart" onClick={p.onRestart}>
        <kbd aria-hidden="true">R</kbd> {t('result.retry')}
      </button>
    </footer>
  );
}
