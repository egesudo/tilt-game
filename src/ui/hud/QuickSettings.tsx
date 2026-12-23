import type { ControlMode, Settings } from '../../game/store/settings';

const MODES: { id: ControlMode; label: string }[] = [
  { id: 'auto', label: 'Otomatik' },
  { id: 'gyro', label: 'Jiroskop' },
  { id: 'touch', label: 'Dokunmatik' },
];

export function QuickSettings(p: { settings: Settings; onChange: (s: Settings) => void }) {
  const s = p.settings;
  const set = (patch: Partial<Settings>) => p.onChange({ ...s, ...patch });
  return (
    <div class="settings">
      <div class="segmented" role="group" aria-label="Kontrol">
        {MODES.map((m) => (
          <button key={m.id} aria-pressed={s.controlMode === m.id} onClick={() => set({ controlMode: m.id })}>
            {m.label}
          </button>
        ))}
      </div>
      <label>
        Hassasiyet
        <input type="range" min={0.5} max={2} step={0.1} value={s.sensitivity}
          onInput={(e) => set({ sensitivity: Number((e.target as HTMLInputElement).value) })} />
      </label>
      <label>
        Jiroskop kazancı
        <input type="range" min={1} max={4} step={0.25} value={s.gyroGain}
          onInput={(e) => set({ gyroGain: Number((e.target as HTMLInputElement).value) })} />
      </label>
      <label>
        Sol-sağ ters
        <input type="checkbox" checked={s.invertX} onChange={(e) => set({ invertX: (e.target as HTMLInputElement).checked })} />
      </label>
      <label>
        Hayalet
        <input type="checkbox" checked={s.ghost} onChange={(e) => set({ ghost: (e.target as HTMLInputElement).checked })} />
      </label>
      <label>
        İleri-geri ters
        <input type="checkbox" checked={s.invertY} onChange={(e) => set({ invertY: (e.target as HTMLInputElement).checked })} />
      </label>
    </div>
  );
}
