import { expect, test } from 'vitest';
import { fadeIn } from '../src/game/audio/fade';

test('a fade-in starts from silence now, not from the context start', () => {
  const calls: string[] = [];
  const p = {
    value: 0.7,
    cancelScheduledValues: (t: number) => calls.push(`cancel:${t}`),
    setValueAtTime: (v: number, t: number) => calls.push(`set:${v}:${t}`),
    linearRampToValueAtTime: (v: number, t: number) => calls.push(`ramp:${v}:${t}`),
  };
  fadeIn(p as unknown as AudioParam, 300, 2);
  expect(calls).toEqual(['cancel:300', 'set:0:300', 'ramp:1:302']);
});
