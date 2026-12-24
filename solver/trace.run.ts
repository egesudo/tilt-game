import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, test } from 'vitest';
import { validateLevel } from '../src/game/level/validate';
import { initPhysics } from '../src/game/physics/world';
import { inputAt } from '../src/game/replay/autopilot';
import { Simulation } from '../src/game/sim/simulation';
import type { Keyframes } from '../src/levels/solutions';
import starts from './starts.json';

/** `LEVEL=w1-10 npx vitest run --config solver/vitest.config.ts solver/trace.run.ts`: ball path of the start keys, every 250 ms. */
beforeAll(() => initPhysics());
test.skipIf(!process.env.LEVELS && !process.env.LEVEL)('trace', () => {
  const id = process.env.LEVEL ?? '';
  const file = fileURLToPath(new URL(`../src/levels/${id}.json`, import.meta.url));
  const r = validateLevel(JSON.parse(readFileSync(file, 'utf8')));
  if (!r.ok) throw new Error('invalid');
  const keys = (process.env.KEYS ? JSON.parse(process.env.KEYS) : (starts as unknown as Record<string, Keyframes>)[id]) as Keyframes;
  const sim = new Simulation(r.level);
  const out: string[] = [];
  for (let ms = 0, n = 0; ms < 15000 && sim.status !== 'won' && sim.status !== 'failed'; ms += 1000 / 120, n++) {
    sim.step(inputAt(keys, ms));
    if (n % 30 === 0) out.push(`${(ms / 1000).toFixed(2)}:${sim.balls().map((b) => `${b.pos.x.toFixed(1)},${(-b.pos.z).toFixed(1)}`).join('|')}`);
  }
  console.log(`TRACE ${sim.status} ${out.join(' ')}`);
});
