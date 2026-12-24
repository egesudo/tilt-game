import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, test } from 'vitest';
import { validateLevel } from '../src/game/level/validate';
import { initPhysics } from '../src/game/physics/world';
import type { Keyframes } from '../src/levels/solutions';
import { playKeys } from './solve';
import { measureTolerance } from './tolerance';

/** Scratch: KEYS with "T" placeholders for one switch time, scanned 500–6000 ms; prints the winning window and its middle's tolerance. */
beforeAll(() => initPhysics());
test.skipIf(!process.env.LEVELS && !process.env.LEVEL)('scan', () => {
  for (const id of (process.env.LEVELS ?? '').split(',')) {
    const file = fileURLToPath(new URL(`../src/levels/${id}.json`, import.meta.url));
    const r = validateLevel(JSON.parse(readFileSync(file, 'utf8')));
    if (!r.ok) { console.log(`SCAN ${id} invalid ${JSON.stringify(r.errors)}`); continue; }
    const make = (t: number) => JSON.parse((process.env.KEYS ?? '').replaceAll('"T"', String(t))) as Keyframes;
    const wins: number[] = [];
    for (let t = Number(process.env.TMIN ?? 500); t <= Number(process.env.TMAX ?? 6000); t += 50) if (playKeys(r.level, make(t), 25).result === 'won') wins.push(t);
    if (!wins.length) { console.log(`SCAN ${id}: none`); continue; }
    const mid = wins[Math.floor(wins.length / 2)];
    console.log(`SCAN ${id}: wins ${wins[0]}–${wins[wins.length - 1]} (${wins.length}), mid ${mid} tol ${measureTolerance(r.level, make(mid)).toFixed(2)}, edge tol ${measureTolerance(r.level, make(wins[0])).toFixed(2)}`);
  }
});
