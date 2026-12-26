import type { JSX } from 'preact';
import { t } from '../../i18n';

const show = (v: number) => String(Math.round(v * 100) / 100);

/** A number with − and + buttons (fixed steps: easy for a thumb, nothing to type). */
export function Stepper(p: { label: string; value: number; step: number; min: number; max: number; onChange: (v: number) => void }): JSX.Element {
  const set = (v: number) => p.onChange(Math.round(Math.min(p.max, Math.max(p.min, v)) * 1000) / 1000);
  return (
    <div class="ed-field ed-stepper">
      <span class="ed-label">{p.label}</span>
      <button class="btn ghost icon" onClick={() => set(p.value - p.step)} disabled={p.value <= p.min + 1e-9} aria-label={t('editor.dec', { label: p.label })}>−</button>
      <output class="ed-value">{show(p.value)}</output>
      <button class="btn ghost icon" onClick={() => set(p.value + p.step)} disabled={p.value >= p.max - 1e-9} aria-label={t('editor.inc', { label: p.label })}>+</button>
    </div>
  );
}

/** One choice among a few, as radio buttons styled like chips. */
export function Choice<T extends string>(p: { label: string; name: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }): JSX.Element {
  return (
    <fieldset class="ed-field ed-choice">
      <legend class="ed-label">{p.label}</legend>
      {p.options.map((o) => (
        <label key={o.value} class={o.value === p.value ? 'chip on' : 'chip'}>
          <input type="radio" name={p.name} value={o.value} checked={o.value === p.value} onChange={() => p.onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
