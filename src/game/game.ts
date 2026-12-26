import { signal } from '@preact/signals';
import { CONFIG } from './config';
import { Loop } from './engine/loop';
import { QualityGovernor, startTier, tierFromUrl, type Tier } from './engine/quality';
import type { GhostKind } from './engine/ghostView';
import { Renderer, type RenderQuality } from './engine/renderer';
import { AudioEngine } from './audio/engine';
import { FeelDirector } from './feel/director';
import { vibrate } from './feel/haptics';
import { UNLOCK_EVENTS } from './feel/unlock';
import { InputManager, type InputSource } from './input/manager';
import type { LevelData } from './level/schema';
import { inputAt, type LoadOptions } from './replay/autopilot';
import type { Ghost } from './replay/ghost';
import { ghostClockMs, ghostPoseAt, type GhostPose } from './replay/pose';
import { GhostRecorder } from './replay/recorder';
import { Simulation, type SimEvent, type SimStatus } from './sim/simulation';
import { setReducedEffects } from './look/motion';
import type { EditorProjection, EditorView, Inset } from './engine/editorView';
import { CREAM, CREAM_LOOK, levelLook, type Look } from './look/levelLook';
import type { Settings } from './store/settings';
import type { Keyframes } from '../levels/solutions';
import { ScreenAwake } from './wakeLock';
import { RaceReferee, type RacePhase, type RaceSignal } from './race/referee';
import type { RivalRun } from './race/rival';

const rad2deg = (r: number) => (r * 180) / Math.PI;

export interface JoystickView {
  active: boolean;
  origin?: { x: number; y: number };
  pos?: { x: number; y: number };
}

/** Wires Simulation + Renderer + Input + Loop and exposes HUD signals. */
export class Game {
  readonly hud = {
    status: signal<SimStatus>('ready'),
    timeMs: signal(0),
    moves: signal(0),
    tiltDeg: signal({ x: 0, y: 0, total: 0 }),
    source: signal<InputSource>('touch'),
    paused: signal(false),
    fps: signal(0),
    speed: signal(0),
    quality: signal<RenderQuality>({ tier: 'high', dprCap: 3, effectiveDpr: 1, fxaa: false }),
    /** The fps that caused the latest quality step down (debug line). */
    lastDropFps: signal<number | null>(null),
    /** The solution or race ghost's tilt in degrees (second dot on the gauge); null otherwise. */
    ghostTilt: signal<{ x: number; y: number } | null>(null),
    /** The backdrop as drawn now (the play screen's page colour follows it). */
    bg: signal<string>(CREAM),
    /** Race (Plan 7b): the race clock, the countdown beat on screen and the phase; null outside a race. */
    raceMs: signal(0),
    countdown: signal<3 | 2 | 1 | 0 | null>(null),
    racePhase: signal<RacePhase | null>(null),
  };
  readonly joystick = signal<JoystickView>({ active: false });

  private readonly renderer: Renderer;
  private target: Look = CREAM_LOOK;
  /** Live sound synthesis (silent until the first gesture). */
  readonly audio = new AudioEngine();
  /** Events → sound, vibration and effects. */
  readonly feel: FeelDirector;
  private readonly onGesture = (): void => this.feel.unlock();
  private readonly onVisibility = (): void => this.feel.visibility(document.hidden);
  private readonly input: InputManager;
  private readonly loop: Loop;
  private sim: Simulation | null = null;
  private recorder: GhostRecorder | null = null;
  private won: Ghost | null = null;
  /** Mirrors the sim's board clock (movers and spinners): ms since the level (re)started. */
  private boardClock = 0;
  private ghost: { ghost: Ghost; kind: GhostKind; pose: GhostPose } | null = null;
  private readonly listeners = new Set<(e: SimEvent) => void>();
  private referee: RaceReferee | null = null;
  /** The race stands still (a prompt such as the motion card is up). */
  private raceHeld = false;
  private rival: RivalRun | null = null;
  private readonly raceListeners = new Set<(s: RaceSignal) => void>();
  private hudAcc = 0;
  private frames = 0;
  private fpsAcc = 0;
  private lastRender = 0;
  private readonly resizeObserver: ResizeObserver;
  private readonly awake = new ScreenAwake();
  /** Null when `?quality=` forces a tier. */
  private governor: QualityGovernor | null;
  private readonly forcedTier: Tier | null;
  private reduced: boolean;
  /** Menu demo: input comes from this script on the board clock; nothing is recorded. */
  private autopilot: Keyframes | null = null;

  constructor(private readonly canvas: HTMLCanvasElement, inputEl: HTMLElement, settings: Settings) {
    const forced = typeof location === 'undefined' ? null : tierFromUrl(location.search);
    this.forcedTier = forced;
    this.reduced = settings.reducedEffects;
    setReducedEffects(settings.reducedEffects);
    const tier = startTier(forced, settings.reducedEffects);
    this.renderer = new Renderer(canvas, { tier });
    this.feel = new FeelDirector(this.audio, this.renderer, (p) => vibrate(p));
    this.feel.setSettings(settings);
    // Sound may only start on a gesture: the first tap or key anywhere (menu buttons, the motion card, the board).
    for (const e of UNLOCK_EVENTS) window.addEventListener(e, this.onGesture, true);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.governor = forced ? null : new QualityGovernor(tier, window.devicePixelRatio || 1);
    this.hud.quality.value = this.renderer.quality;
    this.input = new InputManager(inputEl, settings);
    this.loop = new Loop((dt) => this.step(dt), () => this.draw());
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  get inputManager(): InputManager {
    return this.input;
  }

  get level(): LevelData | null {
    return this.sim?.level ?? null;
  }

  /** The menu's look: cream at once, so a level's colour never shows behind the menu (even before or without the demo). */
  showCream(): void {
    this.target = CREAM_LOOK;
    this.renderer.setLook(CREAM_LOOK, false);
    if (this.sim && !this.loop.running) this.renderer.render(this.sim, performance.now(), this.ghostPose());
    this.syncBg();
  }

  /** Starts a level; with `autopilot` it plays itself (the menu demo), with `still` it only shows it. */
  loadLevel(level: LevelData, opts: LoadOptions = {}): void {
    this.sim?.dispose();
    this.sim = new Simulation(level);
    this.autopilot = opts.autopilot ?? null;
    this.feel.setLevel(level, this.autopilot !== null);
    this.feel.frame(null);
    this.referee = opts.race ? new RaceReferee() : null;
    this.rival = null;
    this.recorder = this.autopilot || opts.race ? null : new GhostRecorder(level);
    this.boardClock = 0;
    this.recorder?.sample(this.sim, 0);
    this.won = null;
    this.renderer.setLevel(level);
    this.target = opts.menu ? CREAM_LOOK : levelLook(level.id);
    this.renderer.setLook(this.target, !!opts.fade);
    // A level the player opens flies in from the place; the demo and still boards do not.
    this.renderer.startCameraMove(this.autopilot || opts.still ? 'restart' : 'open', this.reduced);
    this.setGhost(null, 'record');
    this.input.setMaxTiltDeg(level.board.maxTiltDeg);
    this.input.calibrate();
    this.hud.paused.value = false;
    this.pushHud();
    this.pushRace();
    if (opts.still) {
      this.loop.stop();
      this.awake.disable();
      this.renderer.render(this.sim, performance.now(), null);
      this.syncBg();
      this.settleLook();
      return;
    }
    this.loop.start();
    if (!this.autopilot) void this.awake.enable();
  }

  /** Sandbox editor: draws `level` still, from straight above (Plan 9a). A new level rebuilds the board. */
  showEditor(level: LevelData, view: EditorView, inset?: Inset): void {
    this.renderer.setEditorView(view, inset);
    this.loadLevel(level, { still: true });
  }

  /** Sandbox editor: new zoom or pan; the board is only redrawn, not rebuilt. */
  editorView(view: EditorView, inset?: Inset): void {
    this.renderer.setEditorView(view, inset);
    if (this.sim) this.renderer.render(this.sim, performance.now(), null);
  }

  /** Leaves the editor view (back to the play camera). */
  leaveEditor(): void {
    this.renderer.setEditorView(null);
  }

  editorProjection(): EditorProjection | null {
    return this.renderer.editorProjection();
  }

  /** True while the menu demo drives the board. */
  get isDemo(): boolean {
    return this.autopilot !== null;
  }

  /** Stops the loop and releases the screen without pausing the run (screens draw over the last frame). */
  freeze(): void {
    this.loop.stop();
    this.feel.frame(null);
    this.awake.disable();
  }

  restart(): void {
    if (!this.sim) return;
    this.sim.restart();
    this.renderer.startCameraMove('restart', this.reduced);
    this.recorder?.reset();
    this.boardClock = 0;
    this.recorder?.sample(this.sim, 0);
    this.input.calibrate();
    this.hud.paused.value = false;
    if (!this.loop.running) this.loop.start();
    this.pushHud();
  }

  /** Live sim status (the HUD signal lags by up to one HUD tick). */
  get status(): SimStatus {
    return this.sim?.status ?? 'ready';
  }

  get ghostKind(): GhostKind | null {
    return this.ghost?.kind ?? null;
  }

  /** Plays a recorded run alongside the player, on the sim clock; null removes it. */
  setGhost(ghost: Ghost | null, kind: GhostKind): void {
    this.ghost = ghost ? { ghost, kind, pose: ghostPoseAt(ghost, 0) } : null;
    this.renderer.setGhost(ghost, kind);
    this.hud.ghostTilt.value = null;
    if (this.sim && !this.loop.running) this.renderer.render(this.sim, performance.now(), this.ghostPose());
  }

  /** The race's rival (after loadLevel with `race`): its tape plays as the race ghost. */
  setRival(run: RivalRun): void {
    if (!this.referee) return;
    this.rival = run;
    this.referee.setRival(run);
    this.setGhost(run.ghost, 'race');
  }

  /** Holds the race where it is (intro, countdown or clock) while a prompt waits for an answer. */
  holdRace(held: boolean): void {
    this.raceHeld = held;
  }

  /** Leaves race mode: no referee, no rival ghost. */
  endRace(): void {
    this.referee = null;
    this.rival = null;
    if (this.ghost?.kind === 'race') this.setGhost(null, 'record');
    this.pushRace();
  }

  onRace(cb: (s: RaceSignal) => void): () => void {
    this.raceListeners.add(cb);
    return () => this.raceListeners.delete(cb);
  }

  /** e2e: the race as the referee sees it; null outside a race. */
  debugRace(): { phase: RacePhase; clockMs: number; finishMs: number | null } | null {
    if (!this.referee) return null;
    return { phase: this.referee.phase, clockMs: this.referee.clockMs, finishMs: this.rival?.finishMs ?? null };
  }

  private raceSignals(signals: RaceSignal[]): void {
    for (const s of signals) {
      if (s.type === 'count') this.feel.cue({ kind: 'count', go: s.n === 0 });
      else if (s.type === 'rivalGoal') this.feel.cue({ kind: 'rivalGoal' });
      else if (s.type === 'raceLost') this.feel.cue({ kind: 'raceLost' });
      else if (s.type === 'playerRestart' && this.sim) {
        // Only the player starts over, at once: no camera move, no panel, the race clock runs on.
        this.sim.restart();
        this.boardClock = 0;
      }
      for (const l of this.raceListeners) l(s);
    }
    if (signals.length) this.pushRace();
  }

  private pushRace(): void {
    const r = this.referee;
    this.hud.raceMs.value = r?.clockMs ?? 0;
    this.hud.countdown.value = r?.countdown ?? null;
    this.hud.racePhase.value = r?.phase ?? null;
  }

  /** Recording of the last won run (null until a win on this level). */
  lastWin(): Ghost | null {
    return this.won;
  }

  pause(): void {
    if (this.hud.paused.value) return;
    this.hud.paused.value = true;
    this.loop.stop();
    this.feel.frame(null);
    this.awake.disable();
    this.settleLook();
  }

  /** The level's look (where a fade is heading). */
  get look(): Look {
    return this.target;
  }

  /** Debug: the look as drawn now. */
  debugLook(): Look & { moving: boolean } {
    return this.renderer.lookAt(performance.now());
  }

  private syncBg(): void {
    const bg = this.renderer.lookAt(performance.now()).bg;
    if (bg !== this.hud.bg.value) this.hud.bg.value = bg;
  }

  /** A fade still running while the loop is stopped (paused, a still board) is drawn to its end. */
  private settleLook(): void {
    const tick = () => {
      if (!this.sim || this.loop.running) return;
      this.renderer.render(this.sim, performance.now(), this.ghostPose());
      this.syncBg();
      if (this.renderer.lookAt(performance.now()).moving) requestAnimationFrame(tick);
    };
    if (this.renderer.lookAt(performance.now()).moving) requestAnimationFrame(tick);
  }

  resume(): void {
    if (!this.hud.paused.value) return;
    this.hud.paused.value = false;
    this.loop.start();
    void this.awake.enable();
  }

  calibrate(): void {
    this.input.calibrate();
  }

  setSettings(s: Settings): void {
    this.input.setSettings(s);
    this.feel.setSettings(s);
    if (s.reducedEffects === this.reduced) return;
    this.reduced = s.reducedEffects;
    // Board animations read this when a board is built, so they follow from the next level.
    setReducedEffects(s.reducedEffects);
    if (this.forcedTier) return;
    const tier = startTier(null, s.reducedEffects);
    this.governor = new QualityGovernor(tier, window.devicePixelRatio || 1);
    const q = this.governor.state;
    this.renderer.setQuality(q.tier, q.dprCap);
    this.hud.quality.value = this.renderer.quality;
  }

  on(cb: (e: SimEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private step(dt: number): void {
    const sim = this.sim;
    if (!sim) return;
    const before = sim.status;
    const input = this.autopilot ? inputAt(this.autopilot, this.boardClock) : this.input.read(dt);
    const tapped = this.input.takeTap();
    if (!this.autopilot && (input.engaged || tapped)) this.renderer.cameraInput();
    const referee = this.referee;
    if (referee) {
      if (this.raceHeld) return;
      this.raceSignals(referee.tick(dt * 1000, !this.renderer.cameraMoving));
      // Before "Başla" and after the result the board holds still (the input is read and dropped).
      if (referee.phase !== 'running') return;
    }
    const events = sim.step(input);
    // The board clock stands still once the run is over, like the sim's own.
    if (events.some((e) => e.type === 'autoRestart')) this.boardClock = 0;
    else if (before !== 'won' && before !== 'failed') this.boardClock += dt * 1000;
    this.recorder?.sample(sim, this.boardClock);
    if (events.some((e) => e.type === 'levelWon')) {
      this.won = this.recorder?.finish(sim) ?? null;
      if (!this.autopilot) this.renderer.startCameraMove('won', this.reduced);
    }
    this.feel.onStep(events);
    for (const e of events) for (const l of this.listeners) l(e);
    if (referee) this.raceSignals(referee.onSim(events));
    if (sim.status !== before) this.pushHud();
    this.hudAcc += dt;
    if (this.hudAcc >= 1 / CONFIG.hudHz) {
      this.hudAcc = 0;
      this.pushHud();
    }
  }

  private pushHud(): void {
    const sim = this.sim;
    if (!sim) return;
    this.hud.status.value = sim.status;
    this.hud.timeMs.value = sim.timeMs;
    this.hud.moves.value = sim.moves;
    const t = sim.tilt;
    const next = { x: rad2deg(t.x), y: rad2deg(t.y), total: rad2deg(Math.hypot(t.x, t.y)) };
    const prev = this.hud.tiltDeg.value;
    if (Math.abs(prev.x - next.x) > 0.2 || Math.abs(prev.y - next.y) > 0.2) this.hud.tiltDeg.value = next;
    this.hud.source.value = this.input.activeSource;
    this.hud.speed.value = sim.maxBallSpeed();
    if (this.referee) this.pushRace();
  }

  private draw(): void {
    if (!this.sim) return;
    const now = performance.now();
    if (this.lastRender) {
      this.fpsAcc += now - this.lastRender;
      this.frames++;
      if (this.fpsAcc >= 500) {
        this.hud.fps.value = Math.round((this.frames * 1000) / this.fpsAcc);
        const change = this.governor?.sample(this.hud.fps.value, this.fpsAcc);
        if (change) {
          this.renderer.setQuality(change.tier, change.dprCap);
          this.hud.quality.value = this.renderer.quality;
          this.hud.lastDropFps.value = this.governor?.lastDropFps ?? null;
        }
        this.fpsAcc = 0;
        this.frames = 0;
      }
    }
    this.lastRender = now;
    const j = this.input.readJoystick();
    const cur = this.joystick.value;
    if (j.active || cur.active) {
      this.joystick.value = j.active && this.input.activeSource === 'touch' ? { active: true, origin: j.origin, pos: j.pos } : { active: false };
    }
    const pose = this.ghostPose();
    if ((this.ghost?.kind === 'solution' || this.ghost?.kind === 'race') && pose) {
      const next = { x: rad2deg(pose.tilt.x), y: rad2deg(pose.tilt.y) };
      const prev = this.hud.ghostTilt.value;
      if (!prev || Math.abs(prev.x - next.x) > 0.2 || Math.abs(prev.y - next.y) > 0.2) this.hud.ghostTilt.value = next;
    }
    const st = this.sim.status;
    this.feel.frame(this.hud.paused.value || st === 'won' || st === 'failed' ? null : this.sim.feel());
    this.renderer.render(this.sim, now, pose);
    this.syncBg();
  }

  private ghostPose(): GhostPose | null {
    if (!this.ghost || !this.sim) return null;
    const { ghost, kind, pose } = this.ghost;
    return ghostPoseAt(ghost, ghostClockMs(ghost, kind, this.sim.timeMs, this.boardClock, this.referee?.clockMs ?? 0), pose);
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    this.renderer.resize(r.width, r.height, window.devicePixelRatio || 1);
    this.hud.quality.value = this.renderer.quality; // the DPR in use is known only once sized
    if (this.sim && !this.loop.running) this.renderer.render(this.sim, performance.now(), this.ghostPose());
  }

  /** Live GPU resource counts (debug: the memory e2e test checks they stay flat across level loads). */
  debugMemory(): { geometries: number; textures: number } {
    return this.renderer.memory;
  }

  /** Debug (e2e): which ghost is shown and how many of its balls are visible. */
  debugGhost(): { kind: GhostKind | null; visibleBalls: number } {
    return { kind: this.ghostKind, visibleBalls: this.renderer.ghostVisibleBalls() };
  }

  /** Debug (e2e): each ball's height, whether it fell off a path, and whether it is drawn. */
  debugBalls(): { id: string; y: number; fell: boolean; visible: boolean }[] {
    return (this.sim?.balls() ?? []).map((b) => ({ id: b.id, y: b.pos.y, fell: b.fell, visible: this.renderer.ballVisible(b.id) }));
  }

  dispose(): void {
    for (const e of UNLOCK_EVENTS) window.removeEventListener(e, this.onGesture, true);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.audio.dispose();
    this.loop.stop();
    this.awake.dispose();
    this.resizeObserver.disconnect();
    this.input.dispose();
    this.sim?.dispose();
    this.renderer.dispose();
    this.listeners.clear();
  }
}
