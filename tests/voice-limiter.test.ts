import { expect, test } from 'vitest';
import { VoiceLimiter } from '../src/game/audio/limiter';
import { rng } from '../src/game/look/noise';

test('the voice limiter never holds more than its size', () => {
  const l = new VoiceLimiter(8);
  const r = rng(3);
  for (let i = 0; i < 100; i++) l.admit(r(), 2, 0);
  expect(l.live(0)).toBeLessThanOrEqual(8);
});

test('a louder voice replaces the quietest', () => {
  const l = new VoiceLimiter(2);
  expect(l.admit(0.2, 2, 0)).toBe(true);
  expect(l.admit(0.5, 2, 0)).toBe(true);
  expect(l.admit(0.1, 2, 0)).toBe(false);
  expect(l.admit(0.9, 2, 0)).toBe(true);
  expect(l.admit(0.3, 2, 0)).toBe(false);
});

test('expired voices free their slot', () => {
  const l = new VoiceLimiter(1);
  l.admit(1, 0.5, 0);
  expect(l.admit(0.1, 2, 0.2)).toBe(false);
  expect(l.admit(0.1, 2, 0.6)).toBe(true);
});

import { cueLength, cuePriority } from '../src/game/audio/sfx';

test('event cues outrank even the hardest knock', () => {
  for (const kind of ['goal', 'trap', 'bumper', 'checkpoint', 'goalsUnlocked', 'record'] as const) {
    expect(cuePriority({ kind })).toBeGreaterThan(cuePriority({ kind: 'knock', surface: 'wood', strength: 1 }));
  }
  expect(cuePriority({ kind: 'win', stars: 3 })).toBeGreaterThan(cuePriority({ kind: 'bumper' }));
});

test('a pool full of hard knocks still lets the goal and the win tune in', () => {
  const l = new VoiceLimiter(24);
  const knock = { kind: 'knock', surface: 'metal', strength: 1 } as const;
  for (let i = 0; i < 24; i++) l.admit(cuePriority(knock), cueLength(knock), 0);
  expect(l.admit(cuePriority({ kind: 'goal' }), 2, 0)).toBe(true);
  expect(l.admit(cuePriority({ kind: 'win', stars: 3 }), 3, 0)).toBe(true);
});

test('knocks hold their slot only as long as they sound', () => {
  expect(cueLength({ kind: 'knock', surface: 'wood', strength: 1 })).toBeLessThan(1);
  expect(cueLength({ kind: 'knock', surface: 'metal', strength: 1 })).toBeLessThan(1);
});
