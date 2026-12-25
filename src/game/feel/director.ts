import { CONFIG } from '../config';
import type { LevelData } from '../level/schema';
import type { LifeEventKind } from '../places/life/life';
import type { RollFloor } from '../sim/hits';
import type { BallFeel, SimEvent } from '../sim/simulation';
import { defaultSettings, type Settings } from '../store/settings';
import { rollLevel } from './levels';
import { type Cue, react } from './reactions';
import type { Backdrop, PlaceId } from '../places/places';

export interface FeelOut {
  unlock(): void;
  suspend(): void;
  resume(): void;
  setVolumes(sfx: number, music: number): void;
  play(c: Cue): void;
  roll(v: { floor: RollFloor; level: number }[]): void;
  setMusic(on: boolean): void;
  /** The place's sound bed; it plays on the music bus, so it follows the music rule. */
  /** null: no ambience (the plain backdrop). */
  setAmbience(id: PlaceId | null): void;
  /** A faint distant sound for a place's life event, on the music bus. */
  ambienceCue(kind: LifeEventKind): void;
  readonly state: string;
}

export interface FeelFx {
  shake(strength: number): void;
  burst(at: [number, number]): void;
}

const LOG_MAX = 500;
const cueName = (c: Cue): string =>
  c.kind === 'knock' ? `knock:${c.surface}` : c.kind === 'land' ? `land:${c.floor}` : c.kind === 'win' ? `win:${c.stars}` : c.kind;

/** Sends the game's events to sound, vibration and effects, following the settings, the demo and the tab. */
export class FeelDirector {
  /** Names of the cues played, newest last (debug and e2e). */
  readonly log: string[] = [];
  private s: Settings = defaultSettings('en');
  private level: LevelData | null = null;
  private demo = false;
  private unlocked = false;
  private hidden = false;
  private musicOn = false;

  constructor(
    private readonly out: FeelOut,
    private fx: FeelFx,
    private readonly haptic: (p: number[]) => void,
  ) {}

  setFx(fx: FeelFx): void {
    this.fx = fx;
  }

  setSettings(s: Settings): void {
    this.s = s;
    this.out.setVolumes(s.sfxVolume, s.musicVolume);
    this.syncMusic();
  }

  setLevel(level: LevelData | null, demo: boolean): void {
    this.level = level;
    this.demo = demo;
  }

  onStep(events: SimEvent[]): void {
    if (!this.level || this.demo || events.length === 0) return;
    const r = react(events, this.level);
    for (const c of r.cues) this.play(c);
    if (r.haptic && this.s.vibration) this.haptic(r.haptic);
    if (this.s.reducedEffects) return;
    if (r.shake > 0) this.fx.shake(r.shake);
    if (r.burstAt) this.fx.burst(r.burstAt);
  }

  frame(balls: BallFeel[] | null): void {
    if (!balls || this.demo || !this.unlocked) {
      this.out.roll([]);
      return;
    }
    const v = balls
      .filter((b) => b.grounded)
      .map((b) => ({ floor: b.floor, level: rollLevel(b.speed) }))
      .filter((b) => b.level > 0)
      .sort((a, b) => b.level - a.level)
      .slice(0, CONFIG.audio.rollVoices);
    this.out.roll(v);
  }

  record(): void {
    if (!this.demo) this.play({ kind: 'record', delayS: CONFIG.audio.recordDelayS });
  }

  preview(): void {
    this.play({ kind: 'knock', surface: 'wood', strength: 0.55 });
  }

  /** The place the toy is in: its ambience plays whenever music may; the plain backdrop has none. */
  setPlace(id: Backdrop): void {
    this.out.setAmbience(id === 'plain' ? null : id);
  }

  /** A place's life event: heard only while music may play, and never a rock (too far). */
  ambienceCue(kind: LifeEventKind): void {
    if (!this.musicOn || kind === 'rock') return;
    this.out.ambienceCue(kind);
  }

  unlock(): void {
    this.unlocked = true;
    this.out.unlock();
    this.syncMusic();
  }

  visibility(hidden: boolean): void {
    this.hidden = hidden;
    if (!this.unlocked) return;
    if (hidden) {
      this.syncMusic();
      this.out.suspend();
    } else {
      this.out.resume();
      this.syncMusic();
    }
  }

  private play(c: Cue): void {
    if (!this.unlocked || this.s.sfxVolume <= 0) return;
    this.out.play(c);
    this.log.push(cueName(c));
    if (this.log.length > LOG_MAX) this.log.splice(0, this.log.length - LOG_MAX);
  }

  private syncMusic(): void {
    const on = this.unlocked && this.s.musicVolume > 0 && !this.hidden;
    if (on === this.musicOn) return;
    this.musicOn = on;
    this.out.setMusic(on);
  }
}
