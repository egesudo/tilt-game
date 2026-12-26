import { describe, expect, test } from 'vitest';
import { emptyProgress } from '../src/game/store/progress';
import { ancestors, initialRoute, parseHash, resolveRoute, routeHash, type Route } from '../src/ui/router';
import { done, fake, lab, real } from './shell-fixtures';

const MENU: Route = { name: 'menu' };
const PLAY: Route = { name: 'play' };
const SAMPLES: [string, Route][] = [
  ['#/', MENU],
  ['#/play', PLAY],
  ['#/world/2', { name: 'world', world: 2 }],
  ['#/level/w1-03', { name: 'level', id: 'w1-03' }],
  ['#/settings', { name: 'settings' }],
];

test('parseHash reads every route and rejects junk', () => {
  for (const [h, r] of SAMPLES) expect(parseHash(h), h).toEqual(r);
  for (const h of ['', '#/level/', '#/world/0', '#/world/abc', '#/level/%E0%A4%A', '#//', '#/play/x', '#level/w1-01'])
    expect(parseHash(h), h).toBeNull();
});

test('routeHash and parseHash round-trip', () => {
  for (const [h, r] of SAMPLES) {
    expect(routeHash(r)).toBe(h);
    expect(parseHash(routeHash(r))).toEqual(r);
  }
});

describe('initialRoute', () => {
  const start = (ctx: ReturnType<typeof real>, hash = '', levelParam: string | null = null) =>
    initialRoute({ ...ctx, hash, levelParam });

  test('empty storage opens level 1; a finished level opens the menu', () => {
    expect(start(real())).toEqual({ name: 'level', id: 'w1-01' });
    expect(start(real(done(emptyProgress(), ['w1-01', 2])))).toEqual(MENU);
  });

  test('?level= opens any level, locked or not', () => {
    expect(start(real(), '', 'w1-03')).toEqual({ name: 'level', id: 'w1-03' });
    expect(start(real(), '#/play', 'w1-03')).toEqual({ name: 'level', id: 'w1-03' });
    expect(start(real(), '', 'nope')).toEqual({ name: 'level', id: 'w1-01' });
  });

  test('a hash beats the first-open rule', () => {
    expect(start(real(), '#/settings')).toEqual({ name: 'settings' });
    expect(start(real(), '#/')).toEqual(MENU);
  });

  test('a locked level link goes to its world grid; an unknown one to the menu', () => {
    expect(start(real(), '#/level/w1-03')).toEqual({ name: 'world', world: 1 });
    expect(start(real(), '#/level/zz')).toEqual(MENU);
  });

  test('lab with no hash opens its first level; everything is open in the lab', () => {
    expect(start(lab())).toEqual({ name: 'level', id: 'lab-01' });
    expect(start(lab(), '#/level/lab-07')).toEqual({ name: 'level', id: 'lab-07' });
  });
});

test('a world without levels or still locked goes to the world select', () => {
  expect(resolveRoute({ name: 'world', world: 2 }, real())).toEqual(PLAY);
  expect(resolveRoute({ name: 'world', world: 99 }, real())).toEqual(PLAY);
  expect(resolveRoute({ name: 'world', world: 1 }, real())).toEqual({ name: 'world', world: 1 });
  expect(resolveRoute({ name: 'world', world: 2 }, fake())).toEqual(PLAY);
  expect(resolveRoute({ name: 'world', world: 2 }, fake(done(emptyProgress(), ['a1', 1], ['a2', 1])))).toEqual({ name: 'world', world: 2 });
});

test('ancestors climb one screen at a time', () => {
  const ctx = real();
  expect(ancestors({ name: 'level', id: 'w1-02' }, ctx)).toEqual([MENU, PLAY, { name: 'world', world: 1 }]);
  expect(ancestors({ name: 'world', world: 1 }, ctx)).toEqual([MENU, PLAY]);
  expect(ancestors(PLAY, ctx)).toEqual([MENU]);
  expect(ancestors({ name: 'settings' }, ctx)).toEqual([MENU]);
  expect(ancestors(MENU, ctx)).toEqual([]);
});

describe('race routes', () => {
  const RACE: Route = { name: 'race' };
  test('race hashes parse and round-trip', () => {
    expect(parseHash('#/race')).toEqual(RACE);
    expect(parseHash('#/race/w1-01')).toEqual({ name: 'raceLevel', id: 'w1-01' });
    expect(parseHash('#/race/W1!')).toBeNull();
    for (const r of [RACE, { name: 'raceLevel', id: 'w4-02' } as Route]) expect(parseHash(routeHash(r))).toEqual(r);
  });
  test('only a finished level can be raced', () => {
    expect(resolveRoute({ name: 'raceLevel', id: 'w1-02' }, real())).toEqual(RACE);
    expect(resolveRoute({ name: 'raceLevel', id: 'w1-02' }, real(done(emptyProgress(), ['w1-02', 2])))).toEqual({ name: 'raceLevel', id: 'w1-02' });
    expect(resolveRoute({ name: 'raceLevel', id: 'nope' }, real())).toEqual(RACE);
    expect(resolveRoute({ name: 'raceLevel', id: 'w1-01' }, lab())).toEqual(MENU);
    expect(resolveRoute(RACE, lab())).toEqual(MENU);
    expect(resolveRoute(RACE, real())).toEqual(RACE);
  });
  test('race screens sit under the menu', () => {
    expect(ancestors(RACE, real())).toEqual([MENU]);
    expect(ancestors({ name: 'raceLevel', id: 'w1-01' }, real())).toEqual([MENU, RACE]);
  });
});

test('the sandbox editor route', () => {
  const r: Route = { name: 'editor', id: 'u-abc12345' };
  expect(parseHash('#/sandbox/u-abc12345')).toEqual(r);
  expect(parseHash(routeHash(r))).toEqual(r);
  expect(parseHash('#/sandbox/Bad Id')).toBeNull();
  expect(resolveRoute(r, real())).toEqual(r);
  expect(resolveRoute(r, lab())).toEqual({ name: 'menu' });
  expect(ancestors(r, real())).toEqual([{ name: 'menu' }]);
});
