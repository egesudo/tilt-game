import type { Signal } from '@preact/signals';
import { Icon } from '../Icon';
import { TiltGauge } from './TiltGauge';

export function BottomBar(p: {
  moves: Signal<number>;
  parMoves?: number;
  tilt: Signal<{ x: number; y: number; total: number }>;
  maxTiltDeg: number;
}) {
  return (
    <footer class="bar bottom" data-ui>
      <span class="pill moves">
        <Icon name="hand" size={18} />
        {p.moves.value} hamle
        {p.parMoves !== undefined && <span class="par">/ {p.parMoves}</span>}
      </span>
      <TiltGauge tilt={p.tilt} maxDeg={p.maxTiltDeg} />
    </footer>
  );
}
