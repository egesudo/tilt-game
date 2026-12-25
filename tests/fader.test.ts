import { afterEach, describe, expect, it } from 'vitest';
import { LookFader } from '../src/game/look/fader';
import { setReducedEffects } from '../src/game/look/motion';

const A = { bg: '#202020', path: null };
const B = { bg: '#e0e0e0', path: null };
const P1 = '#ff0000';
const P2 = '#0000ff';
const ch = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const between = (x: string, a: string, b: string) =>
  ch(x).every((v, k) => v > Math.min(ch(a)[k], ch(b)[k]) || ch(a)[k] === ch(b)[k]) &&
  ch(x).every((v, k) => v < Math.max(ch(a)[k], ch(b)[k]) || ch(a)[k] === ch(b)[k]) &&
  x !== a && x !== b;

afterEach(() => setReducedEffects(false));

describe('LookFader', () => {
  it('no fade jumps', () => {
    const f = new LookFader();
    f.show(A, false, 0);
    f.show(B, false, 0);
    expect(f.at(0)).toEqual({ ...B, moving: false });
  });

  it('next fades the backdrop over about 0.4 s', () => {
    const f = new LookFader();
    f.show(A, false, 0);
    f.show(B, true, 0);
    expect(between(f.at(200).bg, A.bg, B.bg)).toBe(true);
    expect(f.at(200).moving).toBe(true);
    expect(f.at(450).bg).toBe(B.bg);
    expect(f.at(900).moving).toBe(false);
  });

  it('a path fades only from a path', () => {
    const f = new LookFader();
    f.show({ bg: B.bg, path: null }, false, 0);
    f.show({ bg: B.bg, path: P1 }, true, 0);
    expect(f.at(0).path).toBe(P1);
    f.show({ bg: B.bg, path: P2 }, true, 1000);
    expect(between(f.at(1400).path!, P1, P2)).toBe(true);
    expect(f.at(1850).path).toBe(P2);
    expect(f.at(1850).moving).toBe(false);
  });

  it('reduced motion jumps', () => {
    setReducedEffects(true);
    const f = new LookFader();
    f.show(A, false, 0);
    f.show(B, true, 0);
    expect(f.at(0)).toEqual({ ...B, moving: false });
  });
});
