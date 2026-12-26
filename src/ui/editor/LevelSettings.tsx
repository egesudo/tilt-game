import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { EDITOR } from '../../game/editor/catalog';
import { newDraft, setSettings } from '../../game/editor/model';
import type { LevelData } from '../../game/level/schema';
import { pick, t } from '../../i18n';
import { Choice, Stepper } from './controls';

/** Level settings sheet: name, size, tilt, gravity, floor, balls needed, snap, and "Yeni bölüm". */
export function LevelSettings(p: {
  level: LevelData;
  snap: boolean;
  commit: (l: LevelData) => void;
  onSnap: (on: boolean) => void;
  onReset: (l: LevelData) => void;
  onClose: () => void;
}): JSX.Element {
  const { level: l } = p;
  const [asking, setAsking] = useState(false);
  const set = (s: Parameters<typeof setSettings>[1]) => p.commit(setSettings(l, s));
  const floor = l.board.floor === 'path' ? 'path' : 'board';
  return (
    <div class="overlay ed-sheet" data-ui role="dialog" aria-modal="true" aria-labelledby="ed-settings-title">
      <div class="card">
        <h2 id="ed-settings-title">{t('editor.settings')}</h2>
        <label class="ed-field ed-name">
          <span class="ed-label">{t('editor.s.name')}</span>
          <input type="text" maxLength={EDITOR.nameMax} value={pick(l.name)} onChange={(e) => set({ name: (e.currentTarget as HTMLInputElement).value })} />
        </label>
        <Choice label={t('editor.s.floor')} name="ed-floor" value={floor}
          options={[{ value: 'board', label: t('editor.s.board') }, { value: 'path', label: t('editor.s.path') }]} onChange={(v) => set({ floor: v })} />
        <Stepper label={t('editor.s.width')} value={l.board.width} step={1} min={EDITOR.width[0]} max={EDITOR.width[1]} onChange={(v) => set({ width: v })} />
        <Stepper label={t('editor.s.depth')} value={l.board.depth} step={1} min={EDITOR.depth[0]} max={EDITOR.depth[1]} onChange={(v) => set({ depth: v })} />
        <Stepper label={t('editor.s.tilt')} value={l.board.maxTiltDeg} step={5} min={EDITOR.tilt[0]} max={EDITOR.tilt[1]} onChange={(v) => set({ maxTiltDeg: v })} />
        <Stepper label={t('editor.s.gravity')} value={l.board.gravityScale ?? 1} step={0.1} min={EDITOR.gravity[0]} max={EDITOR.gravity[1]} onChange={(v) => set({ gravityScale: v })} />
        {l.balls.length > 1 && (
          <Stepper label={t('editor.s.minBalls')} value={l.goal.minBalls ?? l.balls.length} step={1} min={1} max={l.balls.length} onChange={(v) => set({ minBalls: v })} />
        )}
        <label class="ed-field ed-check">
          <input type="checkbox" checked={p.snap} onChange={(e) => p.onSnap((e.currentTarget as HTMLInputElement).checked)} />
          {t('editor.s.snap')}
        </label>
        {asking ? (
          <div class="ed-confirm" role="alert">
            <p>{t('editor.newAsk')}</p>
            <div class="actions">
              <button class="btn primary" onClick={() => { p.onReset(newDraft(floor)); setAsking(false); p.onClose(); }}>{t('editor.newYes')}</button>
              <button class="btn ghost" onClick={() => setAsking(false)}>{t('editor.cancel')}</button>
            </div>
          </div>
        ) : (
          <button class="btn secondary" onClick={() => setAsking(true)}>{t('editor.new')}</button>
        )}
        <div class="actions">
          <button class="btn primary" onClick={p.onClose} autoFocus>{t('editor.close')}</button>
        </div>
      </div>
    </div>
  );
}

