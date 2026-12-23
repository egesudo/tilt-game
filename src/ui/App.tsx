import { useSignal } from '@preact/signals';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../game/config';
import { Game } from '../game/game';
import type { LevelData } from '../game/level/schema';
import { starsFor } from '../game/rules/scoring';
import { isWorldUnlocked } from '../game/rules/unlock';
import { loadProgress, recordResult, saveProgress, type Progress } from '../game/store/progress';
import { loadSettings, saveSettings, type Settings } from '../game/store/settings';
import { addFailure, clearFailures, countsAsFailure, loadFailures } from '../game/store/failures';
import { GhostStore, idbBackend } from '../game/store/ghosts';
import { decodeGhost, fromBase64 } from '../game/replay/codec';
import { loadSolutions } from '../levels/solutions';
import { LAB, WORLDS } from '../levels';
import { colourHintText } from './format';
import { pick, setLang, t } from '../i18n';
import { BottomBar } from './hud/BottomBar';
import { Joystick } from './hud/Joystick';
import { MotionPermission } from './hud/MotionPermission';
import { PauseMenu } from './hud/PauseMenu';
import { ResultOverlay } from './hud/ResultOverlay';
import { TopBar } from './hud/TopBar';
import './hud/hud.css';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
/** `?lab`: one level per mechanic, all open, nothing saved. */
const LAB_MODE = params.has('lab') && LAB.length > 0;

interface Entry {
  level: LevelData;
  world: number;
  code: string;
}

const ENTRIES: Entry[] = LAB_MODE
  ? LAB.map((level, i) => ({ level, world: -1, code: `L-${i + 1}` }))
  : WORLDS.flatMap((w, wi) => w.levels.map((level, li) => ({ level, world: wi, code: `${wi + 1}-${li + 1}` })));

function initialLevelIndex(): number {
  const i = ENTRIES.findIndex((e) => e.level.id === params.get('level'));
  return i >= 0 ? i : 0;
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [index, setIndex] = useState(initialLevelIndex);
  const [settings, setSettings] = useState<Settings>(() => {
    const s = loadSettings(localStorage);
    setLang(s.lang);
    return s;
  });
  const askMotion = useSignal(false);
  /** A thunk, so a hint on screen follows a language switch. */
  const hint = useSignal<(() => string) | null>(null);
  const hintTimer = useRef(0);
  const [progress, setProgress] = useState<Progress>(() => loadProgress(localStorage));
  const progressRef = useRef(progress);
  const [result, setResult] = useState<{ stars: 1 | 2 | 3; record: boolean; diffMs?: number } | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  /** Personal-best ghosts; none in the lab (nothing is saved there) or without IndexedDB. */
  const store = useMemo(() => {
    if (LAB_MODE) return new GhostStore(null);
    try {
      return new GhostStore(idbBackend());
    } catch {
      return new GhostStore(null);
    }
  }, []);
  const [fails, setFails] = useState(0);
  /** The level has a designer solution (known once the failure threshold is reached). */
  const [hasSolution, setHasSolution] = useState(false);
  const [solving, setSolving] = useState(false);
  const solvingRef = useRef(false);
  solvingRef.current = solving;
  const entry = ENTRIES[index];
  const level = entry.level;
  const nextEntry = ENTRIES[index + 1];
  const nextLocked = !!nextEntry && nextEntry.world !== entry.world && !LAB_MODE && !isWorldUnlocked(WORLDS, nextEntry.world, progress);
  const canAdvance = !!nextEntry && !nextLocked;

  const showHint = (text: () => string, ms: number) => {
    hint.value = text;
    clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => (hint.value = null), ms);
  };

  useEffect(() => {
    const g = new Game(canvasRef.current!, rootRef.current!, settings);
    g.inputManager.onPermissionNeeded(() => (askMotion.value = true));
    if (DEBUG) {
      const w = window as unknown as { __tilt: Game; __tiltLevels: LevelData[] };
      w.__tilt = g;
      w.__tiltLevels = ENTRIES.map((e) => e.level);
    }
    setGame(g);
    return () => g.dispose();
  }, []);

  /** Shows the stored personal-best ghost, unless it is switched off or the solution ghost is playing. */
  const showRecordGhost = (g = game) => {
    if (!g || solvingRef.current) return;
    if (!settingsRef.current.ghost || LAB_MODE) {
      g.setGhost(null, 'record');
      return;
    }
    const id = level.id;
    void store.load(level).then((ghost) => {
      if (g.level?.id !== id || solvingRef.current || !settingsRef.current.ghost) return;
      g.setGhost(ghost, 'record');
    });
  };

  useEffect(() => {
    if (fails < CONFIG.ghost.failThreshold) return;
    const id = level.id;
    // Offer the button only for a solution this browser can actually play.
    void loadSolutions()
      .then((all) => (all[id] ? decodeGhost(fromBase64(all[id].ghost)) : null))
      .then((g) => setHasSolution(!!g))
      .catch(() => setHasSolution(false));
  }, [fails >= CONFIG.ghost.failThreshold, index]);

  useEffect(() => {
    if (!game) return;
    game.loadLevel(level);
    setResult(null);
    solvingRef.current = false;
    setSolving(false);
    setHasSolution(false);
    setFails(loadFailures(localStorage, level.id));
    showRecordGhost(game);
    const levelHint = level.hint;
    if (levelHint) showHint(() => pick(levelHint), 4000);
    let colourHintShown = false;
    return game.on((e) => {
      if (e.type === 'ballSkimmed' && level.id === 'w1-02') showHint(() => t('hint.skim'), 2000);
      if (e.type === 'ballRejected' && !colourHintShown) {
        const color = level.holes.find((h) => h.id === e.holeId)?.color;
        if (color) {
          colourHintShown = true;
          showHint(() => colourHintText(color), 3000);
        }
      }
      if (e.type === 'levelFailed') setFails(addFailure(localStorage, level.id));
      if (e.type === 'levelWon') {
        const stars = starsFor(e, level.par);
        clearFailures(localStorage, level.id);
        setFails(0);
        solvingRef.current = false;
        setSolving(false);
        if (LAB_MODE) {
          setResult({ stars, record: false });
          game.setGhost(null, 'record');
          return;
        }
        const before = progressRef.current.levels[level.id]?.bestTimeMs;
        const r = recordResult(progressRef.current, level.id, { timeMs: e.timeMs, moves: e.moves, stars });
        progressRef.current = r.progress;
        saveProgress(localStorage, r.progress);
        setProgress(r.progress);
        setResult({
          stars,
          record: r.improved.stars || r.improved.time || r.improved.moves,
          diffMs: before === undefined ? undefined : e.timeMs - before,
        });
        const run = game.lastWin();
        // The next try races the best run: the new one if it was faster, else the stored one.
        void (run ? store.offer(level, run) : Promise.resolve(false)).then(() => showRecordGhost(game));
      }
    });
  }, [game, index]);

  const restart = () => {
    if (game && countsAsFailure('restart', game.status)) setFails(addFailure(localStorage, level.id));
    game?.restart();
    setResult(null);
    hint.value = null;
  };
  const next = () => setIndex((i) => Math.min(i + 1, ENTRIES.length - 1));
  const changeSettings = (s: Settings) => {
    const ghostChanged = s.ghost !== settingsRef.current.ghost;
    if (s.lang !== settingsRef.current.lang) setLang(s.lang);
    setSettings(s);
    settingsRef.current = s;
    saveSettings(localStorage, s);
    game?.setSettings(s);
    if (ghostChanged) showRecordGhost();
  };
  /** "Nasıl yapılır?": start over with the designer's solution playing alongside. Not a failure. */
  const showHow = async () => {
    const id = level.id;
    const entry = (await loadSolutions())[id];
    const ghost = entry ? await decodeGhost(fromBase64(entry.ghost)) : null;
    if (!game || !ghost || game.level?.id !== id) return;
    solvingRef.current = true;
    setSolving(true);
    game.setGhost(ghost, 'solution');
    game.restart();
    setResult(null);
    hint.value = null;
  };
  const offerHow = fails >= CONFIG.ghost.failThreshold && hasSolution && !solving;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!game || e.repeat) return;
      // Keys aimed at a focused control (e.g. Enter on "Sonraki") are that control's business.
      if ((e.target as Element | null)?.closest?.('button, input, select, a')) return;
      if (e.code === 'KeyR') restart();
      else if (e.code === 'Escape' && game.hud.status.value !== 'won' && game.hud.status.value !== 'failed') {
        game.hud.paused.value ? game.resume() : game.pause();
      }
      else if (e.code === 'Enter' && game.hud.status.value === 'won' && canAdvance) next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game, index, canAdvance]);

  const hud = game?.hud;
  const status = hud?.status.value;

  return (
    <div class="screen play-area" ref={rootRef}>
      {hud && (
        <TopBar code={entry.code} name={pick(level.name)} timeMs={hud.timeMs} onPause={() => game!.pause()} />
      )}
      <div class="stage">
        <canvas ref={canvasRef} aria-label={t('a11y.board')} />
        {hint.value && <div class="hint" role="status">{hint.value()}</div>}
      </div>
      {hud && (
        <BottomBar
          moves={hud.moves}
          parMoves={level.par?.moves}
          tilt={hud.tiltDeg}
          maxTiltDeg={level.board.maxTiltDeg}
          ghostTilt={hud.ghostTilt}
          onHow={offerHow ? () => void showHow() : undefined}
        />
      )}
      {game && <Joystick view={game.joystick} />}

      {hud && (status === 'won' || status === 'failed') && (
        <ResultOverlay
          won={status === 'won'}
          timeMs={hud.timeMs.value}
          moves={hud.moves.value}
          stars={result?.stars}
          record={result?.record}
          diffMs={result?.diffMs}
          hint={level.hint && pick(level.hint)}
          hasNext={!!nextEntry}
          nextLocked={nextLocked}
          onNext={next}
          onRetry={restart}
        />
      )}
      {hud?.paused.value && (
        <PauseMenu
          settings={settings}
          onSettings={changeSettings}
          onResume={() => game!.resume()}
          onRestart={restart}
          onCalibrate={() => { game!.calibrate(); game!.resume(); }}
        />
      )}
      {askMotion.value && (
        <MotionPermission
          onEnable={async () => {
            askMotion.value = false;
            await game?.inputManager.requestGyro();
            game?.calibrate();
          }}
          onTouch={() => {
            askMotion.value = false;
            changeSettings({ ...settings, controlMode: 'touch' });
          }}
        />
      )}
      {DEBUG && hud && (
        <div class="debug">
          {hud.fps.value} fps · {hud.quality.value.tier} ×{hud.quality.value.dprCap} · {hud.source.value}
          <br />
          tilt {hud.tiltDeg.value.total.toFixed(1)}° · speed {hud.speed.value.toFixed(2)}
        </div>
      )}
    </div>
  );
}
