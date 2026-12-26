import type { JSX } from 'preact';
import { ROTATES, type Tool } from '../../game/editor/catalog';
import { findRef, remove, rotate, setFields, type Ref } from '../../game/editor/model';
import { BALL_COLORS, type LevelData } from '../../game/level/schema';
import type { Key } from '../../i18n/strings';
import { t } from '../../i18n';
import { Icon } from '../Icon';
import { Choice, Stepper } from './controls';
import { itemName } from './names';

type Any = Record<string, unknown> & { type?: Tool };

const SURFACE = ['default', 'rubber', 'metal'] as const;
const ZONE = ['ice', 'sand', 'rubber'] as const;
const opt = <T extends string>(vals: readonly T[], key: (v: T) => Key) => vals.map((v) => ({ value: v, label: t(key(v)) }));

/** The selected item: turn, delete, and only its own fields (spec §5.1). */
export function Inspector(p: { level: LevelData; selected: Ref; commit: (l: LevelData) => void; onDeselect: () => void }): JSX.Element | null {
  const { level, selected: ref } = p;
  const it = findRef(level, ref) as Any | null;
  if (!it) return null;
  const set = (patch: Record<string, unknown>) => p.commit(setFields(level, ref, patch));
  const type = ref.kind === 'object' ? it.type! : null;
  const fields: JSX.Element[] = [];
  const colours = opt(BALL_COLORS, (c) => `colour.${c}` as Key);

  if (ref.kind === 'ball') {
    fields.push(<Choice key="c" label={t('editor.f.colour')} name="ed-colour" value={(it.color as string) ?? 'silver'} options={colours} onChange={(v) => set({ color: v === 'silver' ? undefined : v })} />);
  }
  if (ref.kind === 'hole') {
    fields.push(
      <Choice key="c" label={t('editor.f.colour')} name="ed-colour" value={(it.color as string) ?? 'any'}
        options={[{ value: 'any', label: t('editor.f.anyColour') }, ...colours]} onChange={(v) => set({ color: v === 'any' ? undefined : v })} />,
    );
  }
  if (type === 'wall' || type === 'block' || type === 'pillar' || type === 'mover') {
    fields.push(<Choice key="m" label={t('editor.f.material')} name="ed-mat" value={(it.material as string) ?? 'default'} options={opt(SURFACE, (m) => `editor.m.${m}` as Key)} onChange={(v) => set({ material: v === 'default' ? undefined : v })} />);
  }
  if (type === 'zone') {
    fields.push(<Choice key="m" label={t('editor.f.material')} name="ed-mat" value={it.material as string} options={opt(ZONE, (m) => `editor.m.${m}` as Key)} onChange={(v) => set({ material: v })} />);
  }
  if (type === 'block') fields.push(<Stepper key="h" label={t('editor.f.height')} value={it.height as number} step={0.1} min={0.1} max={5} onChange={(v) => set({ height: v })} />);
  if (type === 'ramp') fields.push(<Stepper key="h" label={t('editor.f.height')} value={it.height as number} step={0.1} min={0.1} max={2} onChange={(v) => set({ height: v })} />);
  if (type === 'hill') {
    const h = it.height as number;
    fields.push(
      <Choice key="s" label={t('editor.f.shape')} name="ed-shape" value={h < 0 ? 'pit' : 'bump'}
        options={[{ value: 'bump', label: t('editor.f.bump') }, { value: 'pit', label: t('editor.f.pit') }]} onChange={(v) => set({ height: (v === 'pit' ? -1 : 1) * Math.abs(h) })} />,
      <Stepper key="h" label={t('editor.f.height')} value={Math.abs(h)} step={0.1} min={0.1} max={1.5} onChange={(v) => set({ height: Math.sign(h || 1) * v })} />,
    );
  }
  if (type === 'mover') {
    fields.push(
      <Stepper key="p" label={t('editor.f.period')} value={it.periodSec as number} step={0.5} min={1} max={20} onChange={(v) => set({ periodSec: v })} />,
      <Stepper key="ph" label={t('editor.f.phase')} value={(it.phase as number) ?? 0} step={0.1} min={0} max={1} onChange={(v) => set({ phase: v || undefined })} />,
    );
  }
  if (type === 'spinner') {
    const s = it.speedDeg as number;
    fields.push(
      <Stepper key="v" label={t('editor.f.speed')} value={Math.abs(s)} step={10} min={10} max={360} onChange={(v) => set({ speedDeg: Math.sign(s || 1) * v })} />,
      <Choice key="d" label={t('editor.f.direction')} name="ed-dir" value={s < 0 ? 'cw' : 'ccw'}
        options={[{ value: 'ccw', label: t('editor.f.ccw') }, { value: 'cw', label: t('editor.f.cw') }]} onChange={(v) => set({ speedDeg: (v === 'cw' ? -1 : 1) * Math.abs(s) })} />,
    );
  }
  const turns = type !== null && ROTATES.includes(type as never);
  return (
    <div class="ed-inspector">
      <div class="ed-inspector-head">
        <strong>{itemName(level, ref)}</strong>
        {turns && (
          <>
            <button class="btn ghost icon" aria-label={t('editor.rotL')} onClick={() => p.commit(rotate(level, ref, 15))}>
              <Icon name="rotateCcw" size={20} />
            </button>
            <button class="btn ghost icon" aria-label={t('editor.rotR')} onClick={() => p.commit(rotate(level, ref, -15))}>
              <Icon name="rotateCw" size={20} />
            </button>
          </>
        )}
        <button class="btn ghost icon" aria-label={t('editor.delete')} onClick={() => { p.commit(remove(level, ref)); p.onDeselect(); }}>
          <Icon name="trash" size={20} />
        </button>
        <button class="btn ghost icon" aria-label={t('editor.deselect')} onClick={p.onDeselect}>
          <Icon name="x" size={20} />
        </button>
      </div>
      {fields.length > 0 && <div class="ed-fields">{fields}</div>}
    </div>
  );
}
