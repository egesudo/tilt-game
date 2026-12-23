import { expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import { hitStrength, landStrength, rollLevel } from '../src/game/feel/levels';

const A = CONFIG.audio;

test('hit strength: zero below the threshold, one at full speed, clamped', () => {
  expect(hitStrength(0)).toBe(0);
  expect(hitStrength(A.hitMinSpeed * 0.99)).toBe(0);
  expect(hitStrength(A.hitFullSpeed)).toBe(1);
  expect(hitStrength(A.hitFullSpeed * 3)).toBe(1);
});

test('hit strength rises monotonically', () => {
  let last = -1;
  for (let i = 0; i <= 20; i++) {
    const v = hitStrength((A.hitFullSpeed * i) / 20);
    expect(v).toBeGreaterThanOrEqual(last);
    last = v;
  }
});

test('landing strength: zero below the threshold, one at full speed, clamped', () => {
  expect(landStrength(0)).toBe(0);
  expect(landStrength(A.landMinSpeed * 0.99)).toBe(0);
  expect(landStrength(A.landFullSpeed)).toBe(1);
  expect(landStrength(A.landFullSpeed * 3)).toBe(1);
  let last = -1;
  for (let i = 0; i <= 20; i++) {
    const v = landStrength((A.landFullSpeed * i) / 20);
    expect(v).toBeGreaterThanOrEqual(last);
    last = v;
  }
});

test('rolling level: zero at rest, one at full speed', () => {
  expect(rollLevel(0)).toBe(0);
  expect(rollLevel(A.rollFullSpeed)).toBe(1);
  expect(rollLevel(A.rollFullSpeed * 2)).toBe(1);
});
