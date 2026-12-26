import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { EDITOR, PALETTE, type PaletteGroup, type Tool } from '../../game/editor/catalog';
import { count } from '../../game/editor/model';
import type { LevelData } from '../../game/level/schema';
import type { Key } from '../../i18n/strings';
import { t } from '../../i18n';
import { toolName } from './names';

/** Group tabs and tool buttons; the Parkur group only on a path floor, hills only on a tray (spec §5.2). */
export function Palette(p: { level: LevelData; tool: Tool | null; onTool: (t: Tool | null) => void }): JSX.Element {
  const path = p.level.board.floor === 'path';
  const groups = PALETTE.filter((g) => g.key !== 'path' || path);
  const [open, setOpen] = useState<PaletteGroup>('pieces');
  const group = groups.find((g) => g.key === open) ?? groups[0]!;
  const full = count(p.level) >= EDITOR.maxObjects;
  const tools = group.tools.filter((x) => !(path && x === 'hill'));
  return (
    <div class={full ? 'ed-palette full' : 'ed-palette'} aria-label={t('editor.palette')}>
      <div class="ed-tabs" role="tablist">
        {groups.map((g) => (
          <button key={g.key} role="tab" aria-selected={g.key === group.key} class={g.key === group.key ? 'ed-tab on' : 'ed-tab'} onClick={() => setOpen(g.key)}>
            {t(`editor.group.${g.key}` as Key)}
          </button>
        ))}
      </div>
      <div class="ed-tools">
        {tools.map((x) => (
          <button key={x} class={p.tool === x ? 'chip on' : 'chip'} aria-pressed={p.tool === x} disabled={full} onClick={() => p.onTool(p.tool === x ? null : x)}>
            {toolName(x)}
          </button>
        ))}
      </div>
      {full && <p class="ed-note">{t('editor.full')}</p>}
      {!full && p.tool && <p class="ed-note" role="status">{t('editor.armed')}</p>}
    </div>
  );
}
