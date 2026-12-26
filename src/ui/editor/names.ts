import type { Tool } from '../../game/editor/catalog';
import { findRef, type Ref } from '../../game/editor/model';
import type { LevelData } from '../../game/level/schema';
import type { Key } from '../../i18n/strings';
import { t } from '../../i18n';

export const toolName = (tool: Tool) => t(`editor.tool.${tool}` as Key);

/** The player's name for an item: "Duvar", "Hedef", "Top". */
export function itemName(l: LevelData, ref: Ref | null): string {
  if (!ref) return t('editor.levelItem');
  const it = findRef(l, ref) as { type?: Tool; kind?: 'goal' | 'trap' } | null;
  if (!it) return '';
  if (ref.kind === 'ball') return toolName('ball');
  if (ref.kind === 'hole') return toolName(it.kind ?? 'goal');
  return toolName(it.type!);
}
