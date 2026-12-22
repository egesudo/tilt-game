import { Icon } from '../Icon';

export function MotionPermission(p: { onEnable: () => void; onTouch: () => void }) {
  return (
    <div class="overlay" data-ui role="dialog" aria-modal="true" aria-labelledby="motion-title">
      <div class="card">
        <Icon name="smartphone" size={40} />
        <h2 id="motion-title">Hareket kontrolü</h2>
        <p>Telefonu eğerek oyna. Masa, telefonun hareketini takip eder.</p>
        <div class="actions">
          <button class="btn primary" onClick={p.onEnable} autoFocus>Hareket kontrolünü aç</button>
          <button class="btn ghost" onClick={p.onTouch}>Dokunmatikle oyna</button>
        </div>
      </div>
    </div>
  );
}
