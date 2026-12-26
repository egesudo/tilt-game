import type { JSX } from 'preact';
import type { Issue } from '../../game/editor/issues';
import type { Ref } from '../../game/editor/model';
import type { LevelData } from '../../game/level/schema';
import { t } from '../../i18n';
import { itemName } from './names';

/** The level's problems; a row selects its item, a level-wide one opens the settings (spec §5.1). */
export function IssueList(p: { level: LevelData; issues: Issue[]; onItem: (r: Ref) => void; onSettings: () => void; onClose: () => void }): JSX.Element {
  return (
    <div class="overlay ed-sheet" data-ui role="dialog" aria-modal="true" aria-labelledby="ed-issues-title">
      <div class="card">
        <h2 id="ed-issues-title">{t('editor.issueList')}</h2>
        <ul class="ed-issue-rows">
          {p.issues.map((is, i) => (
            <li key={i}>
              <button class="btn ghost ed-issue" onClick={() => (is.ref ? p.onItem(is.ref) : p.onSettings())}>
                <strong>{itemName(p.level, is.ref)}</strong> · {t(is.key)}
              </button>
            </li>
          ))}
        </ul>
        <div class="actions">
          <button class="btn primary" onClick={p.onClose} autoFocus>{t('editor.close')}</button>
        </div>
      </div>
    </div>
  );
}
