import { useSignal } from '@preact/signals';
import { canVibrate } from '../game/feel/haptics';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../game/config';
import { Game } from '../game/game';
import type { LevelData } from '../game/level/schema';
import { prefersReducedMotion } from '../game/look/motion';
import { starsFor } from '../game/rules/scoring';
import { isWorldUnlocked, type World } from '../game/rules/unlock';
import { loadProgress, recordResult, saveProgress, type Progress } from '../game/store/progress';
import { loadRace, saveRace, withLast, type RaceState } from '../game/store/race';
import { RaceSelect } from './screens/RaceSelect';
import { RaceRun } from './race/RaceRun';
import { loadSettings, saveSettings, type Settings } from '../game/store/settings';
import { addFailure, clearFailures, countsAsFailure, loadFailures } from '../game/store/failures';
import { GhostStore, idbBackend } from '../game/store/ghosts';
import { safeStorage } from '../game/store/safe-storage';
import { clearLegacyPlace } from '../game/store/legacy';
import { decodeGhost, fromBase64 } from '../game/replay/codec';
import { loadSolutions } from '../levels/solutions';
import { LAB, WORLDS } from '../levels';
import { demoItems, runDemo } from './demo';
import { colourHintText } from './format';
import { pick, setLang, t } from '../i18n';
import { ancestors, initialRoute, worldOf, type ShellCtx } from './router';
import { levelTiles, worldCards } from './select';
import { useRoute } from './useRoute';
import { BottomBar } from './hud/BottomBar';
import { Joystick } from './hud/Joystick';
import { MotionPermission } from './hud/MotionPermission';
import { PauseMenu } from './hud/PauseMenu';
import { ResultOverlay } from './hud/ResultOverlay';
import { TopBar } from './hud/TopBar';
import { GoalPanel } from './hud/GoalPanel';
import { LevelGrid } from './screens/LevelGrid';
import { Editor } from './editor/Editor';
import { loadDraft } from '../game/store/draft';
import { Menu } from './screens/Menu';
import { SettingsScreen } from './screens/SettingsScreen';
import { WorldSelect, worldName } from './screens/WorldSelect';
import './hud/hud.css';
import './screens/screens.css';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
/** `?lab`: one level per mechanic, all open, nothing saved. */
const LAB_MODE = params.has('lab') && LAB.length > 0;
/** `?sandbox`: the Sandbox button shows (Plan 9a; 9b opens it to everyone). */
const SANDBOX = params.has('sandbox') && !LAB_MODE;
const storage = safeStorage();
/** The worlds the shell shows: the lab is one world of its own. */
const SHELL_WORLDS: World[] = LAB_MODE ? [{ id: 'w1', levels: LAB }] : WORLDS;

interface Entry {
  level: LevelData;
  world: number;
  code: string;
}

const ENTRIES: Entry[] = SHELL_WORLDS.flatMap((w, wi) =>
  w.levels.map((level, li) => ({ level, world: wi, code: LAB_MODE ? `L-${li + 1}` : `${wi + 1}-${li + 1}` })),
);
const ALL_LEVELS = ENTRIES.map((e) => e.level);

/** `<html data-reduced>`: CSS turns screen transitions and animations off while it is set. */
function markReduced(on: boolean): void {
  document.documentElement.toggleAttribute('data-reduced', on);
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [settings, setSettings] = useState<Settings>(() => {
    const s = loadSettings(storage);
    setLang(s.lang);
    markReduced(s.reducedEffects);
    return s;
  });
  const askMotion = useSignal(false);
  /** A thunk, so a hint on screen follows a language switch. */
  const hint = useSignal<(() => string) | null>(null);
  const hintTimer = useRef(0);
  /** The hint sits above the result panel (a new place, celebrated on the win). */
  const hintOver = useSignal(false);
  const [progress, setProgress] = useState<Progress>(() => loadProgress(storage));
  const progressRef = useRef(progress);
  /** Race trophies and the last difficulty (Plan 7b); never touched in the lab. */
  const [race, setRace] = useState<RaceState>(() => loadRace(storage));
  const changeRace = (next: RaceState) => {
    setRace(next);
    saveRace(storage, next);
  };
  /** The race list opens on the world of the last race. */
  const raceWorldRef = useRef(1);
  useState(() => clearLegacyPlace(storage));
  /** "Sonraki" eases the next level's colours in; any other way into a level shows them at once. */
  const fadeNextRef = useRef(false);
  const ctx = (): ShellCtx => ({ worlds: SHELL_WORLDS, progress: progressRef.current, lab: LAB_MODE });
  const [boot] = useState(() => {
    const initial = initialRoute({ ...ctx(), hash: location.hash, levelParam: params.get('level') });
    return { initial, seed: ancestors(initial, ctx()) };
  });
  const { route, navigate, back } = useRoute(boot.initial, boot.seed, ctx);
  const routeLevelId = route.name === 'level' ? route.id : null;
  /** The level shown in the HUD: the routed one, or the last one played while another screen is up. */
  const [index, setIndex] = useState(() => Math.max(0, ENTRIES.findIndex((e) => e.level.id === routeLevelId)));
  if (routeLevelId && ENTRIES[index]?.level.id !== routeLevelId) {
    const i = ENTRIES.findIndex((e) => e.level.id === routeLevelId);
    if (i >= 0) setIndex(i);
  }
  /** Set by the pause menu's "Ayarlar": coming back to this level keeps the paused run. */
  const resumeRef = useRef<string | null>(null);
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
  const [fell, setFell] = useState(false);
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
  const onLevel = route.name === 'level';
  /** A race (Plan 7b): its own HUD, result and pause menu. */
  const raceEntry = route.name === 'raceLevel' ? ENTRIES.find((e) => e.level.id === route.id) : undefined;
  // The motion card holds a race: its clock and rival must not run while the player reads it.
  useEffect(() => game?.holdRace(askMotion.value), [game, askMotion.value]);

  const showHint = (text: () => string, ms: number, overResult = false) => {
    hintOver.value = overResult;
    hint.value = text;
    clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => (hint.value = null), ms);
  };

  useEffect(() => {
    const g = new Game(canvasRef.current!, rootRef.current!, settings);
    g.inputManager.onPermissionNeeded(() => (askMotion.value = true));
    if (DEBUG) {
      const w = window as unknown as { __tilt: Game; __tiltLevels: LevelData[]; __tiltAudio: Game['audio']; __tiltFeelLog: string[] };
      w.__tilt = g;
      w.__tiltAudio = g.audio;
      w.__tiltFeelLog = g.feel.log;
      w.__tiltLevels = ALL_LEVELS;
    }
    setGame(g);
    return () => g.dispose();
  }, []);

  /** Shows the stored personal-best ghost, unless it is switched off or the solution ghost is playing. */
  const showRecordGhost = (g = game) => {
    if (!g || g.isDemo || solvingRef.current) return;
    if (!settingsRef.current.ghost || LAB_MODE) {
      g.setGhost(null, 'record');
      return;
    }
    const id = level.id;
    void store.load(level).then((ghost) => {
      if (g.level?.id !== id || g.isDemo || solvingRef.current || !settingsRef.current.ghost) return;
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

  // The menu: the demo plays the levels by their solutions behind it (still with reduced effects).
  const demoStill = settings.reducedEffects || prefersReducedMotion();
  useLayoutEffect(() => {
    if (game && route.name === 'menu') game.showCream();
  }, [game, route.name === 'menu']);
  useEffect(() => {
    if (!game || route.name !== 'menu') return;
    const stop = runDemo(
      { loadLevel: (l, o) => game.loadLevel(l, o), on: (cb) => game.on(cb), timeMs: () => game.hud.timeMs.value },
      loadSolutions().then((sol) => demoItems(ALL_LEVELS, sol)),
      { still: demoStill, pauseMs: CONFIG.ui.demoPauseMs, maxMs: CONFIG.ui.demoMaxMs },
    );
    return () => {
      stop();
      game.freeze();
    };
  }, [game, route.name === 'menu', demoStill]);

  // A level: load it (or keep the paused run when coming back from settings) and listen to it.
  useEffect(() => {
    if (!game || !routeLevelId || level.id !== routeLevelId) return;
    const keep = resumeRef.current === level.id && game.level?.id === level.id && !game.isDemo;
    resumeRef.current = null;
    if (!keep) {
      game.loadLevel(level, { fade: fadeNextRef.current });
      fadeNextRef.current = false;
      setResult(null);
      solvingRef.current = false;
      setSolving(false);
      setHasSolution(false);
      setFails(loadFailures(storage, level.id));
      showRecordGhost(game);
      const levelHint = level.hint;
      if (levelHint) showHint(() => pick(levelHint), 4000);
    }
    let colourHintShown = false;
    const off = game.on((e) => {
      if (e.type === 'ballSkimmed' && level.id === 'w1-02') showHint(() => t('hint.skim'), 2000);
      if (e.type === 'ballRejected' && !colourHintShown) {
        const color = level.holes.find((h) => h.id === e.holeId)?.color;
        if (color) {
          colourHintShown = true;
          showHint(() => colourHintText(color), 3000);
        }
      }
      if (e.type === 'levelFailed') {
        setFell(e.reason === 'fall');
        setFails(addFailure(storage, level.id));
      }
      if (e.type === 'levelWon') {
        const stars = starsFor(e, level.par);
        clearFailures(storage, level.id);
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
        // The record run only answers a stored best time beaten (not a first clear, not moves alone).
        if (before !== undefined && e.timeMs < before) game.feel.record();
        progressRef.current = r.progress;
        saveProgress(storage, r.progress);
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
    return () => {
      off();
      // Leaving the level (back, "Çık", another screen): the run stops where it is, nothing is saved.
      game.freeze();
      hint.value = null;
    };
  }, [game, routeLevelId, index]);

  const restart = () => {
    if (game && countsAsFailure('restart', game.status)) setFails(addFailure(storage, level.id));
    game?.restart();
    setResult(null);
    hint.value = null;
  };
  const next = () => {
    if (!nextEntry) return;
    fadeNextRef.current = true;
    if (nextEntry.world === entry.world) navigate({ name: 'level', id: nextEntry.level.id }, { replace: true });
    else {
      // Into the next world: its level grid takes this world's place, so "Seviyeler" and "Çık" lead there.
      navigate({ name: 'world', world: nextEntry.world + 1 }, { replace: true });
      navigate({ name: 'level', id: nextEntry.level.id });
    }
  };
  const changeSettings = (s: Settings) => {
    const ghostChanged = s.ghost !== settingsRef.current.ghost;
    if (s.lang !== settingsRef.current.lang) setLang(s.lang);
    markReduced(s.reducedEffects);
    setSettings(s);
    settingsRef.current = s;
    saveSettings(storage, s);
    game?.setSettings(s);
    // Applies to the player's level even while the settings screen covers it (not to the menu demo).
    if (ghostChanged && game?.level && !game.isDemo) showRecordGhost();
  };
  /** "Nasıl yapılır?": start over with the designer's solution playing alongside. Not a failure. */
  const showHow = async () => {
    const id = level.id;
    const sol = (await loadSolutions())[id];
    const ghost = sol ? await decodeGhost(fromBase64(sol.ghost)) : null;
    if (!game || !ghost || game.level?.id !== id || game.isDemo) return;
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
      if (raceEntry) {
        // Escape pauses a race that is still on; once it is over, it leaves.
        const ph = game.hud.racePhase.value;
        if (e.code !== 'Escape') return;
        if (ph === 'won' || ph === 'lost') back();
        else game.hud.paused.value ? game.resume() : game.pause();
        return;
      }
      if (!onLevel) {
        if (e.code === 'Escape' && route.name !== 'menu') back();
        return;
      }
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
  }, [game, index, canAdvance, route]);

  const hud = game?.hud;
  const status = hud?.status.value;
  const shellCtx = ctx();

  return (
    <>
      <div class="screen play-area" ref={rootRef} style={hud ? { backgroundColor: hud.bg.value } : undefined}>
        {hud && onLevel && (
          <TopBar code={entry.code} name={pick(level.name)} timeMs={hud.timeMs} onPause={() => game!.pause()}>
            <GoalPanel level={level} bestMs={progress.levels[level.id]?.bestTimeMs} />
          </TopBar>
        )}
        <div class="stage">
          <canvas ref={canvasRef} aria-label={t('a11y.board')} />
          {onLevel && hint.value && <div class={hintOver.value ? 'hint over-result' : 'hint'} role="status">{hint.value()}</div>}
        </div>
        {hud && onLevel && (
          <BottomBar
            moves={hud.moves}
            parMoves={level.par?.moves}
            tilt={hud.tiltDeg}
            maxTiltDeg={level.board.maxTiltDeg}
            ghostTilt={hud.ghostTilt}
            onHow={offerHow ? () => void showHow() : undefined}
            onRestart={restart}
          />
        )}
        {game && (onLevel || raceEntry) && <Joystick view={game.joystick} />}
        {game && route.name === 'editor' && <Editor game={game} onBack={back} debug={DEBUG} />}
        {game && raceEntry && (
          <RaceRun
            game={game}
            level={raceEntry.level}
            code={raceEntry.code}
            difficulty={race.last}
            race={race}
            onRace={changeRace}
            onHarder={(d) => changeRace(withLast(race, d))}
            onLevels={back}
          />
        )}

        {hud && onLevel && (status === 'won' || status === 'failed') && (
          <ResultOverlay
            won={status === 'won'}
            fell={fell}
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
            onLevels={back}
          />
        )}
        {onLevel && hud?.paused.value && (
          <PauseMenu
            onResume={() => game!.resume()}
            onRestart={restart}
            onCalibrate={() => { game!.calibrate(); game!.resume(); }}
            onSettings={() => {
              resumeRef.current = level.id;
              navigate({ name: 'settings' });
            }}
            onExit={back}
          />
        )}
        {(onLevel || raceEntry) && askMotion.value && (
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
            {hud.fps.value} fps · {hud.quality.value.tier} ×{hud.quality.value.effectiveDpr}
            {hud.quality.value.fxaa ? ' fxaa' : ''} · {hud.source.value}
            {hud.lastDropFps.value !== null ? ` · ↓${hud.lastDropFps.value}` : ''}
            <br />
            tilt {hud.tiltDeg.value.total.toFixed(1)}° · speed {hud.speed.value.toFixed(2)}
          </div>
        )}
      </div>

      {route.name === 'menu' && (
        <Menu
          onPlay={() => navigate({ name: 'play' })}
          onRace={LAB_MODE ? undefined : () => navigate({ name: 'race' })}
          onSandbox={SANDBOX ? () => navigate({ name: 'editor', id: loadDraft().id }) : undefined}
          onSettings={() => navigate({ name: 'settings' })}
        />
      )}
      {route.name === 'settings' && (
        <SettingsScreen
          settings={settings}
          onChange={changeSettings}
          onBack={back}
          onCalibrate={resumeRef.current && game?.level?.id === resumeRef.current ? () => game.calibrate() : undefined}
          canVibrate={canVibrate()}
          onPreviewSound={() => game?.feel.preview()}
        />
      )}
      {route.name === 'play' && (
        <WorldSelect
          cards={worldCards(shellCtx)}
          lab={LAB_MODE}
          onOpen={(world) => navigate({ name: 'world', world })}
          onBack={back}
        />
      )}
      {route.name === 'race' && (
        <RaceSelect
          ctx={shellCtx}
          race={race}
          world={raceWorldRef.current}
          onDifficulty={(d) => changeRace(withLast(race, d))}
          onOpen={(id) => {
            raceWorldRef.current = worldOf(id, shellCtx) ?? 1;
            navigate({ name: 'raceLevel', id });
          }}
          onBack={back}
        />
      )}
      {route.name === 'world' && (
        <LevelGrid
          title={worldName(route.world, LAB_MODE)}
          tiles={levelTiles(route.world, shellCtx)}
          onOpen={(id) => navigate({ name: 'level', id })}
          onBack={back}
        />
      )}
    </>
  );
}

