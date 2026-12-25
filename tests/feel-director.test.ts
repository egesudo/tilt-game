import { expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import { FeelDirector, type FeelOut } from '../src/game/feel/director';
import type { Cue } from '../src/game/feel/reactions';
import type { LevelData } from '../src/game/level/schema';
import type { BallFeel, SimEvent } from '../src/game/sim/simulation';
import { defaultSettings } from '../src/game/store/settings';

const LV = {
  schemaVersion: 1, id: 'd', name: { tr: 'D', en: 'D' },
  board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
  balls: [{ id: 'b', pos: [0, 0] }], holes: [{ id: 'g', pos: [2, 3], radius: 0.5, kind: 'goal' }],
  objects: [], goal: { type: 'allBallsInGoals' },
} as LevelData;
const GOAL: SimEvent[] = [{ type: 'ballCaptured', ballId: 'b', holeId: 'g', kind: 'goal' }];
const HARD: SimEvent[] = [{ type: 'ballHit', ballId: 'b', surface: 'wood', speed: 99, floor: 'felt' }];

function rig(settings = defaultSettings('tr')) {
  const calls: string[] = [];
  const played: Cue[] = [];
  const rolled: { floor: string; level: number }[][] = [];
  const out: FeelOut = {
    unlock: () => calls.push('unlock'), suspend: () => calls.push('suspend'), resume: () => calls.push('resume'),
    setVolumes: (s, m) => calls.push(`vol:${s}:${m}`), play: (c) => played.push(c), roll: (v) => rolled.push(v),
    setMusic: (on) => calls.push(`music:${on}`), setAmbience: (id) => calls.push(`amb:${id}`), ambienceCue: () => {}, state: 'running',
  };
  const fx = { shakes: [] as number[], bursts: [] as [number, number][] };
  const haptics: number[][] = [];
  const d = new FeelDirector(out, { shake: (s) => fx.shakes.push(s), burst: (a) => fx.bursts.push(a) }, (p) => haptics.push(p));
  d.setSettings(settings);
  d.setLevel(LV, false);
  return { d, calls, played, rolled, fx, haptics };
}
const lastMusic = (calls: string[]) => calls.filter((c) => c.startsWith('music:')).at(-1);

test('nothing plays before unlock, music starts on unlock', () => {
  const r = rig();
  r.d.onStep(GOAL);
  expect(r.played).toEqual([]);
  expect(lastMusic(r.calls) ?? 'music:false').toBe('music:false');
  r.d.unlock();
  expect(lastMusic(r.calls)).toBe('music:true');
  r.d.onStep(GOAL);
  expect(r.played).toEqual([{ kind: 'goal' }]);
});

test('demo mode plays no cue, haptic or fx but keeps music', () => {
  const r = rig();
  r.d.unlock();
  r.d.setLevel(LV, true);
  r.d.onStep([...GOAL, ...HARD]);
  expect(r.played).toEqual([]);
  expect(r.haptics).toEqual([]);
  expect(r.fx).toEqual({ shakes: [], bursts: [] });
  expect(lastMusic(r.calls)).toBe('music:true');
});

test('music volume 0 keeps music off; raising it turns music on', () => {
  const r = rig({ ...defaultSettings('tr'), musicVolume: 0 });
  r.d.unlock();
  expect(lastMusic(r.calls) ?? 'music:false').toBe('music:false');
  r.d.setSettings({ ...defaultSettings('tr'), musicVolume: 0.5 });
  expect(lastMusic(r.calls)).toBe('music:true');
});

test('sfx volume 0 silences cues but keeps haptics', () => {
  const r = rig({ ...defaultSettings('tr'), sfxVolume: 0 });
  r.d.unlock();
  r.d.onStep(GOAL);
  expect(r.played).toEqual([]);
  expect(r.haptics).toEqual([[20]]);
});

test('vibration off sends no haptics', () => {
  const r = rig({ ...defaultSettings('tr'), vibration: false });
  r.d.unlock();
  r.d.onStep(GOAL);
  expect(r.haptics).toEqual([]);
});

test('reduced effects sends no shake or burst', () => {
  const r = rig({ ...defaultSettings('tr'), reducedEffects: true });
  r.d.unlock();
  r.d.onStep([...GOAL, ...HARD]);
  expect(r.fx).toEqual({ shakes: [], bursts: [] });
  expect(r.played.length).toBe(2);
});

test('shake and burst reach the fx', () => {
  const r = rig();
  r.d.unlock();
  r.d.onStep([...GOAL, ...HARD]);
  expect(r.fx).toEqual({ shakes: [1], bursts: [[2, 3]] });
});

test('hiding the tab suspends and showing it resumes', () => {
  const r = rig();
  r.d.unlock();
  r.d.visibility(true);
  expect(r.calls.at(-1)).toBe('suspend');
  expect(lastMusic(r.calls)).toBe('music:false');
  r.d.visibility(false);
  expect(r.calls).toContain('resume');
  expect(lastMusic(r.calls)).toBe('music:true');
});

test('rolling keeps the three fastest grounded balls', () => {
  const r = rig();
  r.d.unlock();
  const F = CONFIG.audio.rollFullSpeed;
  const balls: BallFeel[] = [
    { id: 'a', speed: F * 0.1, grounded: true, floor: 'felt' },
    { id: 'b', speed: F * 0.9, grounded: true, floor: 'ice' },
    { id: 'c', speed: F * 2, grounded: false, floor: 'felt' },
    { id: 'd', speed: F * 0.5, grounded: true, floor: 'sand' },
    { id: 'e', speed: F * 0.3, grounded: true, floor: 'wood' },
  ];
  r.d.frame(balls);
  expect(r.rolled.at(-1)!.map((v) => v.floor)).toEqual(['ice', 'sand', 'wood']);
});

test('frame(null) silences rolling', () => {
  const r = rig();
  r.d.unlock();
  r.d.frame(null);
  expect(r.rolled.at(-1)).toEqual([]);
});

test('record plays after recordDelayS', () => {
  const r = rig();
  r.d.unlock();
  r.d.record();
  expect(r.played).toEqual([{ kind: 'record', delayS: CONFIG.audio.recordDelayS }]);
});

test('preview plays a medium wood knock', () => {
  const r = rig();
  r.d.unlock();
  r.d.preview();
  expect(r.played).toEqual([{ kind: 'knock', surface: 'wood', strength: 0.55 }]);
});

test('played cues are logged by name', () => {
  const r = rig();
  r.d.unlock();
  r.d.onStep([...HARD, { type: 'levelWon', timeMs: 1, moves: 1 }]);
  expect(r.d.log).toEqual(['knock:wood', 'win:3']);
});
