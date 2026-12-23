import { expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import { react } from '../src/game/feel/reactions';
import type { LevelData } from '../src/game/level/schema';
import type { SimEvent } from '../src/game/sim/simulation';

const LV = {
  schemaVersion: 1, id: 'r', name: { tr: 'R', en: 'R' },
  board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
  balls: [{ id: 'b', pos: [0, 0] }],
  holes: [{ id: 'g', pos: [2, 3], radius: 0.5, kind: 'goal' }, { id: 't', pos: [-2, 3], radius: 0.5, kind: 'trap' }],
  objects: [], goal: { type: 'allBallsInGoals' }, par: { timeSec: 4, moves: 1 },
} as LevelData;
const A = CONFIG.audio;
const hit = (surface: 'wood' | 'metal' | 'rubber' | 'ball' | 'floor', speed: number): SimEvent =>
  ({ type: 'ballHit', ballId: 'b', surface, speed, floor: 'ice' });

test('a wall hit knocks with its strength', () => {
  const r = react([hit('metal', A.hitFullSpeed / 2)], LV);
  expect(r.cues).toEqual([{ kind: 'knock', surface: 'metal', strength: expect.closeTo(0.5, 5) }]);
  expect(r.haptic).toBeNull();
});

test('a hit below the threshold is silent', () => {
  expect(react([hit('wood', A.hitMinSpeed / 2)], LV).cues).toEqual([]);
});

test('a floor hit lands on its floor', () => {
  expect(react([hit('floor', A.landFullSpeed)], LV).cues).toEqual([{ kind: 'land', floor: 'ice', strength: 1 }]);
  expect(react([hit('floor', A.landMinSpeed / 2)], LV).cues).toEqual([]);
});

test('bumper, skim, reject, trap and goal', () => {
  expect(react([{ type: 'bumperHit', objectId: 'p', ballId: 'b' }], LV)).toMatchObject({ cues: [{ kind: 'bumper' }], haptic: [10] });
  expect(react([{ type: 'ballSkimmed', ballId: 'b', holeId: 'g' }], LV)).toMatchObject({ cues: [{ kind: 'skim' }], haptic: null });
  expect(react([{ type: 'ballRejected', ballId: 'b', holeId: 'g' }], LV)).toMatchObject({ cues: [{ kind: 'reject' }], haptic: null });
  expect(react([{ type: 'ballCaptured', ballId: 'b', holeId: 't', kind: 'trap' }], LV)).toMatchObject({ cues: [{ kind: 'trap' }], haptic: [60, 40, 60], burstAt: null });
  expect(react([{ type: 'ballCaptured', ballId: 'b', holeId: 'g', kind: 'goal' }], LV)).toMatchObject({ cues: [{ kind: 'goal' }], haptic: [20], burstAt: [2, 3] });
});

test('checkpoint and goals unlocked', () => {
  expect(react([{ type: 'checkpointCollected', objectId: 'c', remaining: 1 }], LV).cues).toEqual([{ kind: 'checkpoint' }]);
  expect(react([{ type: 'goalsUnlocked' }], LV).cues).toEqual([{ kind: 'goalsUnlocked' }]);
});

test('the last checkpoint plays goalsUnlocked only', () => {
  expect(react([{ type: 'checkpointCollected', objectId: 'c', remaining: 0 }, { type: 'goalsUnlocked' }], LV).cues).toEqual([{ kind: 'goalsUnlocked' }]);
});

test('goal capture and win in one batch play goal, then win after winDelayS, with the win haptic', () => {
  const r = react([{ type: 'ballCaptured', ballId: 'b', holeId: 'g', kind: 'goal' }, { type: 'levelWon', timeMs: 3000, moves: 1 }], LV);
  expect(r.cues).toEqual([{ kind: 'goal' }, { kind: 'win', stars: 3, delayS: A.winDelayS }]);
  expect(r.haptic).toEqual([30, 60, 30, 60, 90]);
});

test('win stars follow par', () => {
  expect(react([{ type: 'levelWon', timeMs: 60_000, moves: 9 }], LV).cues[0]).toMatchObject({ kind: 'win', stars: 1 });
});

test('fail and auto-restart are silent', () => {
  expect(react([{ type: 'levelFailed', reason: 'trap', timeMs: 1, moves: 1 }, { type: 'autoRestart' }], LV).cues).toEqual([]);
});

test('the largest wall hit sets the shake, small ones none', () => {
  expect(react([hit('wood', A.hitFullSpeed * 0.3)], LV).shake).toBe(0);
  expect(react([hit('wood', A.hitFullSpeed * 0.7), hit('wood', A.hitFullSpeed)], LV).shake).toBe(1);
});

test('floor hits never shake', () => {
  expect(react([hit('floor', 99)], LV).shake).toBe(0);
});
