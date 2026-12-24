import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, test } from 'vitest';
import { validateLevel } from '../src/game/level/validate';
import { initPhysics } from '../src/game/physics/world';
import type { Keyframes } from '../src/levels/solutions';
import { searchSolution, suggestPar } from './solve';
import { centre, measureTolerance } from './tolerance';
import starts from './starts.json';
import solutions from '../src/levels/solutions.json';

/**
 * Level design loop: `LEVELS=w1-04,w1-05 npx vitest run --config solver/vitest.config.ts solver/design.run.ts`.
 * Solves and measures the named level files without touching solutions.json.
 */
beforeAll(() => initPhysics());
test.skipIf(!process.env.LEVELS && !process.env.LEVEL)('design', () => {
  for (const id of (process.env.LEVELS ?? '').split(',').filter(Boolean)) {
    const file = fileURLToPath(new URL(`../src/levels/${id}.json`, import.meta.url));
    const r = validateLevel(JSON.parse(readFileSync(file, 'utf8')));
    if (!r.ok) {
      console.log(`DESIGN ${id}: INVALID ${r.errors.map((e) => `${e.path}: ${e.message}`).join('; ')}`);
      continue;
    }
    const found = searchSolution(r.level, { seed: 1, tries: Number(process.env.TRIES ?? 400), start: (solutions as unknown as Record<string, { keys: Keyframes }>)[id]?.keys ?? (starts as unknown as Record<string, Keyframes>)[id] });
    if (!found) {
      console.log(`DESIGN ${id}: NO SOLUTION`);
      continue;
    }
    const tol = measureTolerance(r.level, centre(r.level, found.keys));
    const par = suggestPar(found.timeMs, found.moves);
    console.log(`DESIGN ${id}: ${(found.timeMs / 1000).toFixed(1)} s, ${found.moves} moves, tol ${tol.toFixed(2)}, par ${par.timeSec}/${par.moves} keys ${JSON.stringify(found.keys)}`);
  }
});
