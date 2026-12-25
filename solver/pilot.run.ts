import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, test } from 'vitest';
import { initPhysics } from '../src/game/physics/world';
import { validateLevel } from '../src/game/level/validate';
import { fly, pathTolerance, pickStyles, type PathPlan, type RouteStep } from './pilot';
import { suggestPar } from './solve';

/**
 * Parkur design loop: `LEVELS=w4-01,w4-02 npx vitest run --config solver/vitest.config.ts solver/pilot.run.ts`.
 * Picks each named path level's pilot style and writes it into solver/paths.json (solutions.json is untouched).
 */
const FILE = fileURLToPath(new URL('./paths.json', import.meta.url));
beforeAll(() => initPhysics());
test.skipIf(!process.env.LEVELS)('pilot design', () => {
  const paths = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, Partial<PathPlan> & { route: RouteStep[] }>;
  for (const id of process.env.LEVELS!.split(',').filter(Boolean)) {
    const r = validateLevel(JSON.parse(readFileSync(fileURLToPath(new URL(`../src/levels/${id}.json`, import.meta.url)), 'utf8')));
    if (!r.ok) {
      console.log(`PILOT ${id}: INVALID ${r.errors.map((e) => `${e.path}: ${e.message}`).join('; ')}`);
      continue;
    }
    const route = paths[id]!.route;
    const best = pickStyles(r.level, route);
    if (!best) {
      console.log(`PILOT ${id}: NO SOLUTION`);
      continue;
    }
    const run = fly(r.level, { ...best.fast, route });
    const tol = pathTolerance(r.level, { ...best.steady, route });
    const par = suggestPar(run.timeMs, run.moves);
    console.log(`PILOT ${id}: ${(run.timeMs / 1000).toFixed(1)} s, tol ${tol.toFixed(2)}, fast ${JSON.stringify(best.fast)}, steady ${JSON.stringify(best.steady)}, par ${par.timeSec}/${par.moves}`);
    paths[id] = { route, fast: best.fast, steady: best.steady };
  }
  writeFileSync(FILE, JSON.stringify(paths, null, 1) + '\n');
});
