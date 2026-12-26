import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../game/config';
import type { Game } from '../../game/game';
import type { LevelData } from '../../game/level/schema';
import type { RivalRun } from '../../game/race/rival';
import { requestRival } from '../../game/race/rivalClient';
import { trophyOf, type Difficulty } from '../../game/race/types';
import { GHOST_HZ } from '../../game/replay/ghost';
import { recordRaceWin, type RaceState } from '../../game/store/race';
import { pick, t } from '../../i18n';
import { loadSolutions } from '../../levels/solutions';
import { BottomBar } from '../hud/BottomBar';
import { PauseMenu } from '../hud/PauseMenu';
import { TopBar } from '../hud/TopBar';
import { Icon } from '../Icon';
import { RaceResult, type RaceOutcome } from './RaceResult';
import './race.css';

/** `?raceSeed=N` (e2e): the same rival each time; "Tekrar" still draws the next one. */
const SEED = Number(new URLSearchParams(location.search).get('raceSeed')) || 0;

/** Race-clock ms where each of the rival's mistakes shows (its ghost hides). */
function mistakeTimes(run: RivalRun): number[] {
  const out: number[] = [];
  const s = run.ghost.samples;
  for (let i = 1; i < s.length; i++) if (s[i]!.gone && !s[i - 1]!.gone) out.push((i * 1000) / GHOST_HZ);
  return out;
}

/** A race on one level (Plan 7b): the rival is prepared, 3-2-1-Başla, the race, the result. */
export function RaceRun(p: {
  game: Game;
  level: LevelData;
  code: string;
  difficulty: Difficulty;
  race: RaceState;
  onRace: (s: RaceState) => void;
  onHarder: (d: Difficulty) => void;
  onLevels: () => void;
}) {
  const { game, level, difficulty } = p;
  const hud = game.hud;
  const [runKey, setRunKey] = useState(0);
  const [rival, setRival] = useState<RivalRun | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [outcome, setOutcome] = useState<RaceOutcome | null>(null);
  const [goShown, setGoShown] = useState(false);
  /** The rival could not be prepared (no rival data: offline, or the app was updated meanwhile). */
  const [broken, setBroken] = useState(false);
  const raceRef = useRef(p.race);
  raceRef.current = p.race;

  useEffect(() => {
    let live = true;
    game.loadLevel(level, { race: true });
    setRival(null);
    setOutcome(null);
    setPreparing(false);
    setBroken(false);
    const hint = window.setTimeout(() => live && setPreparing(true), CONFIG.race.prepareHintMs);
    const seed = SEED ? SEED + runKey : (Date.now() + runKey) % 1e9;
    void loadSolutions()
      .then((all) => {
        const keys = all[level.id]?.keys;
        if (!keys) throw new Error(`no solution for ${level.id}`);
        return requestRival(level, keys, difficulty, seed);
      })
      .then((run) => {
        // A late rival (the player left or started over) is dropped.
        if (!live) return;
        clearTimeout(hint);
        setPreparing(false);
        setRival(run);
        game.setRival(run);
      })
      .catch(() => {
        if (!live) return;
        clearTimeout(hint);
        setPreparing(false);
        setBroken(true);
      });
    const off = game.onRace((s) => {
      if (s.type === 'raceWon') {
        const r = recordRaceWin(raceRef.current, level.id, difficulty);
        if (r.raised) p.onRace(r.state);
        setOutcome({ won: true, youMs: s.youMs, rivalMs: s.rivalMs, trophy: r.raised ? trophyOf(difficulty) : null });
      } else if (s.type === 'raceLost') setOutcome({ won: false, rivalMs: s.rivalMs });
    });
    return () => {
      live = false;
      clearTimeout(hint);
      off();
      game.endRace();
      game.freeze();
    };
  }, [level.id, difficulty, runKey]);

  // "Başla" stays up a moment after the race starts.
  const count = hud.countdown.value;
  useEffect(() => {
    if (count !== 0) return setGoShown(false);
    setGoShown(true);
    const id = window.setTimeout(() => setGoShown(false), 600);
    return () => clearTimeout(id);
  }, [count === 0, runKey]);

  const mistakes = useMemo(() => (rival ? mistakeTimes(rival) : []), [rival]);
  const shownMistakes = mistakes.filter((ms) => ms <= hud.raceMs.value).length;
  const again = () => setRunKey((k) => k + 1);

  return (
    <>
      <TopBar code={p.code} name={pick(level.name)} timeMs={hud.raceMs} onPause={() => game.pause()}>
        <span class="race-rival pill">
          {t('race.rival')} · {t(`race.${difficulty}`)}
          {shownMistakes > 0 && <span class="race-mistakes"> · ✕{shownMistakes}</span>}
        </span>
      </TopBar>
      <BottomBar
        moves={hud.moves}
        parMoves={level.par?.moves}
        tilt={hud.tiltDeg}
        maxTiltDeg={level.board.maxTiltDeg}
        ghostTilt={hud.ghostTilt}
        onRestart={again}
      />
      {preparing && !rival && <div class="hint" role="status">{t('race.preparing')}</div>}
      {count !== null && (count > 0 || goShown) && (
        <div class="race-count" aria-live="assertive">
          <span>{count > 0 ? count : t('race.go')}</span>
        </div>
      )}
      {hud.paused.value && !outcome && (
        <PauseMenu
          onResume={() => game.resume()}
          onRestart={again}
          onCalibrate={() => {
            game.calibrate();
            game.resume();
          }}
          onExit={p.onLevels}
        />
      )}
      {broken && (
        <div class="overlay" data-ui role="dialog" aria-modal="true" aria-labelledby="race-broken-title">
          <div class="card">
            <h2 id="race-broken-title">{t('race.unavailable')}</h2>
            <p>{t('race.unavailableBody')}</p>
            <div class="actions">
              <button class="btn primary" onClick={again} autoFocus>
                <Icon name="rotateCcw" size={20} /> {t('result.retry')}
              </button>
              <button class="btn ghost" onClick={p.onLevels}>
                <Icon name="layoutGrid" size={20} /> {t('result.levels')}
              </button>
            </div>
          </div>
        </div>
      )}
      {outcome && <RaceResult outcome={outcome} difficulty={difficulty} onRetry={again} onHarder={p.onHarder} onLevels={p.onLevels} />}
    </>
  );
}
