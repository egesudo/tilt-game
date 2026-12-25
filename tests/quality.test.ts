import { expect, test } from 'vitest';
import { QualityGovernor, needsFxaa, startTier, tierFromUrl } from '../src/game/engine/quality';

test('tierFromUrl reads quality=low|high and ignores the rest', () => {
  expect(tierFromUrl('?quality=low')).toBe('low');
  expect(tierFromUrl('?lab&quality=high&debug')).toBe('high');
  expect(tierFromUrl('?quality=ultra')).toBeNull();
  expect(tierFromUrl('')).toBeNull();
  expect(tierFromUrl('?lab')).toBeNull();
});

/** Feeds `ms` of samples at `fps`, 500 ms apart, and returns every change reported. */
function feed(g: QualityGovernor, fps: number, ms: number) {
  const out = [];
  for (let t = 0; t < ms; t += 500) {
    const c = g.sample(fps, 500);
    if (c) out.push(c);
  }
  return out;
}

test('the ladder steps 3 → 2.5 → 2 → 1.75 → 1.5 on the high tier, then low 1.5 → 1.25', () => {
  const g = new QualityGovernor('high', 3);
  expect(g.state).toEqual({ tier: 'high', dprCap: 3 });
  expect(feed(g, 30, 1500)).toEqual([]);
  const seen = [...feed(g, 30, 500), ...feed(g, 30, 2000), ...feed(g, 30, 2000), ...feed(g, 30, 2000), ...feed(g, 30, 2000), ...feed(g, 30, 2000)];
  expect(seen).toEqual([
    { tier: 'high', dprCap: 2.5 },
    { tier: 'high', dprCap: 2 },
    { tier: 'high', dprCap: 1.75 },
    { tier: 'high', dprCap: 1.5 },
    { tier: 'low', dprCap: 1.5 },
    { tier: 'low', dprCap: 1.25 },
  ]);
});

test('a sharp-screen phone never drops below 1.25', () => {
  const g = new QualityGovernor('high', 3);
  feed(g, 10, 40000);
  expect(g.state).toEqual({ tier: 'low', dprCap: 1.25 });
});

test('a screen under 2× may reach 1', () => {
  // A 1.5× screen: the 1.25 floor is only for sharp (≥ 2×) screens.
  const g = new QualityGovernor('high', 1.5);
  feed(g, 10, 40000);
  expect(g.state.dprCap).toBe(1);
});

test('fxaa only on the low tier below 2×', () => {
  expect(needsFxaa('low', 1.5)).toBe(true);
  expect(needsFxaa('low', 2)).toBe(false);
  expect(needsFxaa('high', 1.5)).toBe(false);
});

test('the last drop remembers its fps', () => {
  const g = new QualityGovernor('high', 3);
  expect(g.lastDropFps).toBeNull();
  feed(g, 30, 2000);
  expect(g.lastDropFps).toBe(30);
});

test('steps that change nothing on this device are skipped', () => {
  const g = new QualityGovernor('high', 1);
  expect(g.state).toEqual({ tier: 'high', dprCap: 3 });
  expect(feed(g, 30, 2000)).toEqual([{ tier: 'low', dprCap: 1.5 }]);
});

test('governor never oscillates', () => {
  const g = new QualityGovernor('high', 2);
  for (let i = 0; i < 40; i++) expect(g.sample(i % 2 ? 45 : 55, 500)).toBeNull();
  feed(g, 20, 40000);
  expect(g.state).toEqual({ tier: 'low', dprCap: 1.25 });
  expect(feed(g, 120, 20000)).toEqual([]);
  expect(g.state).toEqual({ tier: 'low', dprCap: 1.25 });
});

test('brief dips under 2 s do nothing', () => {
  const g = new QualityGovernor('high', 2);
  for (let i = 0; i < 10; i++) {
    expect(feed(g, 30, 1500)).toEqual([]);
    expect(feed(g, 60, 500)).toEqual([]);
  }
  expect(g.state).toEqual({ tier: 'high', dprCap: 3 });
});

test('a long gap (tab hidden, paused) does not count as slow', () => {
  const g = new QualityGovernor('high', 2);
  expect(g.sample(1, 60000)).toBeNull();
  expect(feed(g, 30, 1500)).toEqual([]);
  expect(g.state).toEqual({ tier: 'high', dprCap: 3 });
});

test('startTier: a forced tier wins, else reduced effects pick low', () => {
  expect(startTier('high', true)).toBe('high');
  expect(startTier('low', false)).toBe('low');
  expect(startTier(null, true)).toBe('low');
  expect(startTier(null, false)).toBe('high');
});
