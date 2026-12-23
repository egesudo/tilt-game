import { beforeAll, test } from 'vitest';
import { rng } from '../src/game/look/noise';
import { initPhysics } from '../src/game/physics/world';
import { Simulation, type SimEvent } from '../src/game/sim/simulation';
import { inputAt } from '../src/game/replay/autopilot';
import { LAB, WORLD1 } from '../src/levels';
import solutions from '../src/levels/solutions.json';
import type { Solutions } from '../src/levels/solutions';
import type { LevelData } from '../src/game/level/schema';
import type { TiltInput } from '../src/game/types';

/** `npx vitest run --config solver/vitest.config.ts solver/feel.run.ts`: real hit and rolling speeds, to scale the sound. */
beforeAll(() => initPhysics());

const wall: number[] = [];
const land: number[] = [];
const roll: number[] = [];

function run(level: LevelData, input: (ms: number) => TiltInput, sec: number): void {
  const sim = new Simulation(level);
  for (let i = 0; i < sec * 120; i++) {
    const ev: SimEvent[] = sim.step(input((i * 1000) / 120));
    for (const e of ev) if (e.type === 'ballHit') (e.surface === 'floor' ? land : wall).push(e.speed);
    for (const b of sim.feel()) if (b.grounded && b.speed > 0.2) roll.push(b.speed);
    if (sim.status === 'won' || sim.status === 'failed') break;
  }
  sim.dispose();
}

const pct = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  const q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))]?.toFixed(2);
  return `n=${s.length} p50=${q(0.5)} p90=${q(0.9)} p95=${q(0.95)} max=${q(1)}`;
};

test('measure hit, landing and rolling speeds', () => {
  const sols = solutions as unknown as Solutions;
  for (const level of [...WORLD1, ...LAB]) {
    const s = sols[level.id];
    if (!s) continue;
    run(level, (ms) => inputAt(s.keys, ms), 30);
    for (let seed = 1; seed <= 10; seed++) {
      const r = rng(seed);
      let until = 0;
      let cur: TiltInput = { x: 0, y: 0, engaged: false };
      run(level, (ms) => {
        if (ms >= until) {
          const a = r() * Math.PI * 2;
          cur = { x: Math.cos(a), y: Math.sin(a), engaged: true };
          until = ms + 300 + r() * 900;
        }
        return cur;
      }, 10);
    }
  }
  console.log(`wall ${pct(wall)}`);
  console.log(`land ${pct(land)}`);
  console.log(`roll ${pct(roll)}`);
});
