import { expect, test } from 'vitest';
import { QualityGovernor, startTier, tierFromUrl } from '../src/game/engine/quality';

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

test('governor drops dpr, then tier, then dpr after 2 s under 50 fps each', () => {
  const g = new QualityGovernor('high', 3);
  expect(g.state).toEqual({ tier: 'high', dprCap: 2 });
  expect(feed(g, 30, 1500)).toEqual([]);
  expect(feed(g, 30, 500)).toEqual([{ tier: 'high', dprCap: 1.5 }]);
  expect(feed(g, 30, 2000)).toEqual([{ tier: 'low', dprCap: 1.5 }]);
  expect(feed(g, 30, 2000)).toEqual([{ tier: 'low', dprCap: 1 }]);
  expect(feed(g, 10, 10000)).toEqual([]); // nothing lower
});

test('steps that change nothing on this device are skipped', () => {
  const g = new QualityGovernor('high', 1);
  expect(g.state).toEqual({ tier: 'high', dprCap: 2 });
  expect(feed(g, 30, 2000)).toEqual([{ tier: 'low', dprCap: 1.5 }]);
  expect(feed(g, 30, 10000)).toEqual([]);
});

test('governor never oscillates', () => {
  const g = new QualityGovernor('high', 2);
  for (let i = 0; i < 40; i++) expect(g.sample(i % 2 ? 45 : 55, 500)).toBeNull();
  feed(g, 20, 6000);
  expect(g.state).toEqual({ tier: 'low', dprCap: 1 });
  expect(feed(g, 120, 20000)).toEqual([]);
  expect(g.state).toEqual({ tier: 'low', dprCap: 1 });
});

test('brief dips under 2 s do nothing', () => {
  const g = new QualityGovernor('high', 2);
  for (let i = 0; i < 10; i++) {
    expect(feed(g, 30, 1500)).toEqual([]);
    expect(feed(g, 60, 500)).toEqual([]);
  }
  expect(g.state).toEqual({ tier: 'high', dprCap: 2 });
});

test('a long gap (tab hidden, paused) does not count as slow', () => {
  const g = new QualityGovernor('high', 2);
  expect(g.sample(1, 60000)).toBeNull();
  expect(feed(g, 30, 1500)).toEqual([]);
  expect(g.state).toEqual({ tier: 'high', dprCap: 2 });
});

test('startTier: a forced tier wins, else reduced effects pick low', () => {
  expect(startTier('high', true)).toBe('high');
  expect(startTier('low', false)).toBe('low');
  expect(startTier(null, true)).toBe('low');
  expect(startTier(null, false)).toBe('high');
});
