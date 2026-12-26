import { beforeAll, expect, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { WORLD1 } from '../src/levels';
import solutions from '../src/levels/solutions.json';
import type { Solutions } from '../src/levels/solutions';
import { makeRival } from '../src/game/race/rival';
import { requestRival } from '../src/game/race/rivalClient';

beforeAll(() => initPhysics());

test('without a worker the client computes the same run inline', async () => {
  expect(typeof Worker).toBe('undefined');
  const keys = (solutions as unknown as Solutions)['w1-01']!.keys;
  expect(await requestRival(WORLD1[0]!, keys, 'easy', 7)).toEqual(makeRival(WORLD1[0]!, keys, 'easy', 7));
});
