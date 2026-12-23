import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { encodeGhost, toBase64 } from '../src/game/replay/codec';
import { LAB, WORLD1 } from '../src/levels';
import type { Solutions } from '../src/levels/solutions';
import { playKeys, searchSolution, suggestPar } from './solve';

const FILE = fileURLToPath(new URL('../src/levels/solutions.json', import.meta.url));
const SEED = 1;
const TRIES = 400;

beforeAll(() => initPhysics());

test('solve every level and record its solution ghost', async () => {
  let current: Solutions = {};
  try {
    current = JSON.parse(readFileSync(FILE, 'utf8')) as Solutions;
  } catch {
    // First run: start from nothing.
  }
  const out: Solutions = {};
  const failed: string[] = [];
  for (const level of [...WORLD1, ...LAB]) {
    const found = searchSolution(level, { seed: SEED, tries: TRIES, start: current[level.id]?.keys });
    if (!found) {
      failed.push(level.id);
      console.log(`${level.id}: NO SOLUTION`);
      continue;
    }
    const run = playKeys(level, found.keys);
    out[level.id] = { keys: found.keys, timeMs: run.timeMs, moves: run.moves, ghost: toBase64(await encodeGhost(run.ghost!, { compress: false })) };
    const par = suggestPar(run.timeMs, run.moves);
    console.log(
      `${level.id}: ${(run.timeMs / 1000).toFixed(2)} s, ${run.moves} moves — suggested par ${par.timeSec} s / ${par.moves}` +
        ` (current ${level.par ? `${level.par.timeSec} s / ${level.par.moves}` : 'none'})`,
    );
  }
  const sorted = Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k]]));
  writeFileSync(FILE, JSON.stringify(sorted, null, 2) + '\n');
  if (failed.length) throw new Error(`No solution for: ${failed.join(', ')}`);
});
