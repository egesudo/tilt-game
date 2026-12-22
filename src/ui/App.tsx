import { useSignal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Game } from '../game/game';
import { loadSettings, saveSettings, type Settings } from '../game/store/settings';
import { WORLD1 } from '../levels';
import { BottomBar } from './hud/BottomBar';
import { Joystick } from './hud/Joystick';
import { MotionPermission } from './hud/MotionPermission';
import { PauseMenu } from './hud/PauseMenu';
import { ResultOverlay } from './hud/ResultOverlay';
import { TopBar } from './hud/TopBar';
import './hud/hud.css';

const DEBUG = new URLSearchParams(location.search).has('debug');

function initialLevelIndex(): number {
  const id = new URLSearchParams(location.search).get('level');
  const i = WORLD1.findIndex((l) => l.id === id);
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
  const level = WORLD1[index];

  const showHint = (text: string, ms: number) => {
    hint.value = text;
    clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => (hint.value = null), ms);
  };

  useEffect(() => {
    const g = new Game(canvasRef.current!, rootRef.current!, settings);
    g.inputManager.onPermissionNeeded(() => (askMotion.value = true));
    if (DEBUG) (window as unknown as { __tilt: Game }).__tilt = g;
    setGame(g);
    return () => g.dispose();
  }, []);

  useEffect(() => {
    if (!game) return;
    game.loadLevel(level);
    if (level.hint) showHint(level.hint.tr, 4000);
    return game.on((e) => {
      if (e.type === 'ballSkimmed' && level.id === 'w1-02') showHint('Yavaşla! Deliğe yaklaşınca masayı geri eğ.', 2000);
    });
  }, [game, index]);

  const restart = () => {
    game?.restart();
    hint.value = null;
  };
  const next = () => setIndex((i) => Math.min(i + 1, WORLD1.length - 1));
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
      else if (e.code === 'Enter' && game.hud.status.value === 'won' && index < WORLD1.length - 1) next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game, index]);

  const hud = game?.hud;
  const status = hud?.status.value;

  return (
    <div class="screen play-area" ref={rootRef}>
      {hud && (
        <TopBar code={`1-${index + 1}`} name={level.name.tr} timeMs={hud.timeMs} onPause={() => game!.pause()} />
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
          hint={level.hint?.tr}
          hasNext={index < WORLD1.length - 1}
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
          {hud.fps.value} fps · {hud.source.value}
          <br />
          eğim {hud.tiltDeg.value.total.toFixed(1)}° · hız {hud.speed.value.toFixed(2)}
        </div>
      )}
    </div>
  );
}
