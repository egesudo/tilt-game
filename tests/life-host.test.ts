import { expect, test } from 'vitest';
import * as THREE from 'three';
import { LifeHost, LIFE_NEAR } from '../src/game/engine/lifeHost';
import { registerLife, type LifeLayer } from '../src/game/places/life/layer';

const log: string[] = [];
const fake = (id: string) => (): LifeLayer => ({
  id,
  object: new THREE.Group(),
  update: () => {},
  trigger: (t) => log.push(`trigger:${id}:${t}`),
  dispose: () => log.push(`dispose:${id}`),
});
registerLife('sky', 'birds', fake('birds'));
registerLife('sky', 'cloudBanks', fake('cloudBanks'));
registerLife('space', 'meteor', fake('meteor'));

test('the host builds registered layers and frees them on a place change', () => {
  const h = new LifeHost();
  h.setPlace('sky', 'high', false);
  expect(h.ids().sort()).toEqual(['birds', 'cloudBanks']);
  expect(h.object.children).toHaveLength(2);
  log.length = 0;
  h.setPlace('space', 'high', false);
  expect(h.ids()).toEqual(['meteor']);
  expect(log.sort()).toEqual(['dispose:birds', 'dispose:cloudBanks']);
  expect(h.object.children).toHaveLength(1);
  h.dispose();
});

test('reduced effects build no layers', () => {
  const h = new LifeHost();
  h.setPlace('sky', 'high', true);
  expect(h.ids()).toEqual([]);
});

test('clock events trigger their layer and come back as heard kinds', () => {
  const h = new LifeHost();
  h.setPlace('space', 'high', false);
  const cam = new THREE.Vector3();
  const heard: string[] = [];
  log.length = 0;
  for (let t = 0; t <= 60_000; t += 16) heard.push(...h.update(t, cam, 0, 50));
  expect(heard.length).toBeGreaterThanOrEqual(2);
  expect(new Set(heard)).toEqual(new Set(['meteor']));
  expect(log.filter((l) => l.startsWith('trigger:meteor')).length).toBe(heard.length);
});

test('the layer band starts just behind the board', () => {
  const h = new LifeHost();
  h.update(0, new THREE.Vector3(1, 2, 3), 0, 75);
  expect(h.object.position.toArray()).toEqual([1, 2, 3]);
  expect(h.object.scale.x * LIFE_NEAR).toBeCloseTo(75, 9);
});
