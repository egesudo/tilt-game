import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { encodeGhost, toBase64 } from '../src/game/replay/codec';
import { LAB, WORLDS } from '../src/levels';
import type { Keyframes } from '../src/levels/solutions';
import { centre, measureTolerance } from './tolerance';
import starts from './starts.json';
import type { Solutions } from '../src/levels/solutions';
import { playKeys, searchSolution, suggestPar } from './solve';
import { isPathBoard } from '../src/game/level/path';
import { fly, pathTolerance, type PathPlan } from './pilot';
import paths from './paths.json';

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
  const worldIds = new Set(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
  // `ONLY=w4-` re-solves just the levels whose id starts so; every other stored solution is kept as it is.
  const only = process.env.ONLY;
  for (const level of [...WORLDS.flatMap((w) => w.levels), ...LAB]) {
    if (only && !level.id.startsWith(only) && current[level.id]) {
      out[level.id] = current[level.id]!;
      continue;
    }
    // Parkur: the closed-loop pilot's clean flight is the solution, and its noisy flights the tolerance (pilot.ts).
    const plan = isPathBoard(level) ? (paths as unknown as Record<string, PathPlan>)[level.id] : undefined;
    // A stored solution that no longer wins (the level changed) gives way to the designer's start keys.
    const prev = current[level.id]?.keys;
    const start = prev && playKeys(level, prev).result === 'won' ? prev : (starts as unknown as Record<string, Keyframes>)[level.id];
    const flown = plan ? fly(level, { ...plan.fast, route: plan.route }) : null;
    const found = plan ? (flown!.result === 'won' ? flown : null) : searchSolution(level, { seed: SEED, tries: TRIES, start });
    if (!found) {
      failed.push(level.id);
      console.log(`${level.id}: NO SOLUTION`);
      continue;
    }
    const run = playKeys(level, found.keys);
    out[level.id] = { keys: found.keys, timeMs: run.timeMs, moves: run.moves, ghost: toBase64(await encodeGhost(run.ghost!, { compress: false })) };
    if (worldIds.has(level.id)) out[level.id].tolerance = plan ? pathTolerance(level, { ...plan.steady, route: plan.route }) : measureTolerance(level, centre(level, found.keys));
    const par = suggestPar(run.timeMs, run.moves);
    console.log(
      `${level.id}: ${(run.timeMs / 1000).toFixed(2)} s, ${run.moves} moves, tolerance ${out[level.id].tolerance ?? '-'} — suggested par ${par.timeSec} s / ${par.moves}` +
        ` (current ${level.par ? `${level.par.timeSec} s / ${level.par.moves}` : 'none'})`,
    );
  }
  const sorted = Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k]]));
  writeFileSync(FILE, JSON.stringify(sorted, null, 2) + '\n');
  if (failed.length) throw new Error(`No solution for: ${failed.join(', ')}`);
});
