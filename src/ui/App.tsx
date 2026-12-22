import { useSignal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Game } from '../game/game';
import type { LevelData } from '../game/level/schema';
import { starsFor } from '../game/rules/scoring';
import { isWorldUnlocked } from '../game/rules/unlock';
import { loadProgress, recordResult, saveProgress, type Progress } from '../game/store/progress';
import { loadSettings, saveSettings, type Settings } from '../game/store/settings';
import { LAB, WORLDS } from '../levels';
import { colourHintText } from './format';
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
  const [settings, setSettings] = useState<Settings>(() => loadSettings(localStorage));
  const askMotion = useSignal(false);
  const hint = useSignal<string | null>(null);
  const hintTimer = useRef(0);
  const [progress, setProgress] = useState<Progress>(() => loadProgress(localStorage));
  const progressRef = useRef(progress);
  const [result, setResult] = useState<{ stars: 1 | 2 | 3; record: boolean } | null>(null);
  const entry = ENTRIES[index];
  const level = entry.level;
  const nextEntry = ENTRIES[index + 1];
  const nextLocked = !!nextEntry && nextEntry.world !== entry.world && !LAB_MODE && !isWorldUnlocked(WORLDS, nextEntry.world, progress);
  const canAdvance = !!nextEntry && !nextLocked;

  const showHint = (text: string, ms: number) => {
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

  useEffect(() => {
    if (!game) return;
    game.loadLevel(level);
    setResult(null);
    if (level.hint) showHint(level.hint.tr, 4000);
    let colourHintShown = false;
    return game.on((e) => {
      if (e.type === 'ballSkimmed' && level.id === 'w1-02') showHint('Yavaşla! Deliğe yaklaşınca masayı geri eğ.', 2000);
      if (e.type === 'ballRejected' && !colourHintShown) {
        const color = level.holes.find((h) => h.id === e.holeId)?.color;
        if (color) {
          colourHintShown = true;
          showHint(colourHintText(color), 3000);
        }
      }
      if (e.type === 'levelWon') {
        const stars = starsFor(e, level.par);
        if (LAB_MODE) {
          setResult({ stars, record: false });
          return;
        }
        const r = recordResult(progressRef.current, level.id, { timeMs: e.timeMs, moves: e.moves, stars });
        progressRef.current = r.progress;
        saveProgress(localStorage, r.progress);
        setProgress(r.progress);
        setResult({ stars, record: r.improved.stars || r.improved.time || r.improved.moves });
      }
    });
  }, [game, index]);

  const restart = () => {
    game?.restart();
    setResult(null);
    hint.value = null;
  };
  const next = () => setIndex((i) => Math.min(i + 1, ENTRIES.length - 1));
  const changeSettings = (s: Settings) => {
    setSettings(s);
    saveSettings(localStorage, s);
    game?.setSettings(s);
  };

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
        <TopBar code={entry.code} name={level.name.tr} timeMs={hud.timeMs} onPause={() => game!.pause()} />
      )}
      <div class="stage">
        <canvas ref={canvasRef} aria-label="Oyun masası" />
        {hint.value && <div class="hint" role="status">{hint.value}</div>}
      </div>
      {hud && <BottomBar moves={hud.moves} parMoves={level.par?.moves} tilt={hud.tiltDeg} maxTiltDeg={level.board.maxTiltDeg} />}
      {game && <Joystick view={game.joystick} />}

      {hud && (status === 'won' || status === 'failed') && (
        <ResultOverlay
          won={status === 'won'}
          timeMs={hud.timeMs.value}
          moves={hud.moves.value}
          stars={result?.stars}
          record={result?.record}
          hint={level.hint?.tr}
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
          eğim {hud.tiltDeg.value.total.toFixed(1)}° · hız {hud.speed.value.toFixed(2)}
        </div>
      )}
    </div>
  );
}
