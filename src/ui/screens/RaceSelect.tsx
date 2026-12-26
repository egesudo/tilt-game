import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { DIFFICULTIES, type Difficulty } from '../../game/race/types';
import type { RaceState } from '../../game/store/race';
import type { ShellCtx } from '../router';
import { raceTiles } from '../select';
import { LevelGrid } from './LevelGrid';
import { worldName } from './WorldSelect';

/** The race list (Plan 7b): pick a difficulty and a world, then any level you have finished. */
export function RaceSelect(p: {
  ctx: ShellCtx;
  race: RaceState;
  /** 1-based world shown first (the one of the last race). */
  world: number;
  onDifficulty: (d: Difficulty) => void;
  onOpen: (id: string) => void;
  onBack: () => void;
}) {
  const [world, setWorld] = useState(p.world);
  const tiles = raceTiles(world, p.ctx, p.race);
  const header = (
    <div class="race-controls">
      <div class="race-difficulty" role="group" aria-label={t('race.title')}>
        {DIFFICULTIES.map((d) => (
          <button key={d} class={`seg${p.race.last === d ? ' on' : ''}`} aria-pressed={p.race.last === d ? 'true' : 'false'} onClick={() => p.onDifficulty(d)}>
            {t(`race.${d}`)}
          </button>
        ))}
      </div>
      <div class="race-worlds" role="tablist">
        {p.ctx.worlds.map((_, i) => (
          <button key={i} role="tab" class={`tab${world === i + 1 ? ' on' : ''}`} aria-selected={world === i + 1 ? 'true' : 'false'} onClick={() => setWorld(i + 1)}>
            {worldName(i + 1, false)}
          </button>
        ))}
      </div>
    </div>
  );
  const none = tiles.every((x) => x.state === 'locked');
  return (
    <LevelGrid
      title={t('race.title')}
      tiles={tiles}
      onOpen={p.onOpen}
      onBack={p.onBack}
      header={header}
      footer={none ? <p class="race-note">{t('race.onlyFinished')}</p> : undefined}
    />
  );
}
