import { signal } from '@preact/signals';
import { CONFIG } from './config';
import { Loop } from './engine/loop';
import { QualityGovernor, tierFromUrl, type Tier } from './engine/quality';
import { Renderer } from './engine/renderer';
import { InputManager, type InputSource } from './input/manager';
import type { LevelData } from './level/schema';
import { Simulation, type SimEvent, type SimStatus } from './sim/simulation';
import type { Settings } from './store/settings';
import { ScreenAwake } from './wakeLock';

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
    quality: signal<{ tier: Tier; dprCap: number }>({ tier: 'high', dprCap: 2 }),
  };
  readonly joystick = signal<JoystickView>({ active: false });

  private readonly renderer: Renderer;
  private readonly input: InputManager;
  private readonly loop: Loop;
  private sim: Simulation | null = null;
  private readonly listeners = new Set<(e: SimEvent) => void>();
  private hudAcc = 0;
  private frames = 0;
  private fpsAcc = 0;
  private lastRender = 0;
  private readonly resizeObserver: ResizeObserver;
  private readonly awake = new ScreenAwake();
  /** Null when `?quality=` forces a tier. */
  private readonly governor: QualityGovernor | null;

  constructor(private readonly canvas: HTMLCanvasElement, inputEl: HTMLElement, settings: Settings) {
    const forced = typeof location === 'undefined' ? null : tierFromUrl(location.search);
    this.renderer = new Renderer(canvas, { tier: forced ?? 'high' });
    this.governor = forced ? null : new QualityGovernor('high', window.devicePixelRatio || 1);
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

  loadLevel(level: LevelData): void {
    this.sim?.dispose();
    this.sim = new Simulation(level);
    this.renderer.setLevel(level);
    this.input.setMaxTiltDeg(level.board.maxTiltDeg);
    this.input.calibrate();
    this.hud.paused.value = false;
    this.pushHud();
    this.loop.start();
    void this.awake.enable();
  }

  restart(): void {
    if (!this.sim) return;
    this.sim.restart();
    this.input.calibrate();
    this.hud.paused.value = false;
    if (!this.loop.running) this.loop.start();
    this.pushHud();
  }

  pause(): void {
    if (this.hud.paused.value) return;
    this.hud.paused.value = true;
    this.loop.stop();
    this.awake.disable();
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
  }

  on(cb: (e: SimEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private step(dt: number): void {
    const sim = this.sim;
    if (!sim) return;
    const before = sim.status;
    const events = sim.step(this.input.read(dt));
    for (const e of events) for (const l of this.listeners) l(e);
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
    this.renderer.render(this.sim, now);
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    this.renderer.resize(r.width, r.height, window.devicePixelRatio || 1);
    if (this.sim && !this.loop.running) this.renderer.render(this.sim);
  }

  /** Live GPU resource counts (debug: the memory e2e test checks they stay flat across level loads). */
  debugMemory(): { geometries: number; textures: number } {
    return this.renderer.memory;
  }

  dispose(): void {
    this.loop.stop();
    this.awake.dispose();
    this.resizeObserver.disconnect();
    this.input.dispose();
    this.sim?.dispose();
    this.renderer.dispose();
    this.listeners.clear();
  }
}
