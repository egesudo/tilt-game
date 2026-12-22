import { beforeAll, expect, test } from 'vitest';
import { CONFIG } from '../src/game/config';
import type { HillObject, LevelData } from '../src/game/level/schema';
import { initPhysics } from '../src/game/physics/world';
import { terrainHeight } from '../src/game/objects/terrain';
import { Simulation } from '../src/game/sim/simulation';

beforeAll(() => initPhysics());

const R = CONFIG.ballRadius;

function level(hills: HillObject[], ball: [number, number]): LevelData {
  return {
    schemaVersion: 1,
    id: 'terrain',
    name: { tr: 'T', en: 'T' },
    board: { width: 10, depth: 16, wallHeight: 1, maxTiltDeg: 45 },
    balls: [{ id: 'b', pos: ball }],
    holes: [{ id: 'g', pos: [0, 7.2], radius: 0.5, kind: 'goal' }],
    objects: hills,
    goal: { type: 'allBallsInGoals' },
  };
}

const hill = (pos: [number, number], radius: number, height: number, id = 'h'): HillObject => ({ id, type: 'hill', pos, radius, height });

/** Runs `sec` seconds with a constant input; `move` true makes the first step a real move so the board tilts. */
function run(sim: Simulation, sec: number, x = 0, y = 0, onStep?: () => void) {
  for (let i = 0; i < sec * 120; i++) {
    sim.step({ x, y, engaged: x !== 0 || y !== 0 });
    onStep?.();
  }
}

test('terrain height peaks at the hill centre and is zero outside', () => {
  const hs = [hill([2, 0], 1.5, 0.8)];
  expect(terrainHeight(hs, 2, 0)).toBeCloseTo(0.8, 6);
  expect(terrainHeight(hs, 2 + 0.75, 0)).toBeCloseTo(0.4, 6);
  expect(terrainHeight(hs, 4, 0)).toBe(0);
  expect(terrainHeight([hill([0, 0], 2, -1)], 0, 0)).toBeCloseTo(-1, 6);
});

test('ball on a hill slope rolls away from the peak', () => {
  // Ball on the left flank of a hill centred at x = 2: gravity alone must roll it toward −x.
  const sim = new Simulation(level([hill([2, 0], 2, 1)], [1, 0]));
  const startY = sim.balls()[0].pos.y;
  expect(startY).toBeGreaterThan(R + 0.3); // spawned on the slope, not inside it
  // The board stays flat until the first move: nudge with a tiny real move, then let go.
  run(sim, 0.05, 0, 0.1);
  run(sim, 1.5);
  expect(sim.balls()[0].pos.x).toBeLessThan(0.3);
  sim.dispose();
});

test('ball rests inside a pit on a flat board', () => {
  const sim = new Simulation(level([hill([0, 0], 2, -0.8)], [0.4, 0]));
  run(sim, 0.05, 0, 0.1);
  run(sim, 4);
  const p = sim.balls()[0].pos;
  expect(Math.hypot(p.x, p.z)).toBeLessThan(0.3);
  expect(p.y).toBeLessThan(-0.8 + R + 0.1);
  sim.dispose();
});

test('full tilt across a pit never tunnels below the floor', () => {
  const sim = new Simulation(level([hill([0, 0], 2.5, -1.5), hill([4, -3], 1, -1.2, 'edge')], [0, -6]));
  let minY = Infinity;
  run(sim, 5, 0.7, 1, () => (minY = Math.min(minY, sim.balls()[0].pos.y)));
  run(sim, 3, 1, -1, () => (minY = Math.min(minY, sim.balls()[0].pos.y)));
  expect(minY).toBeGreaterThan(-1.5 - 0.1);
  const p = sim.balls()[0].pos;
  expect(Math.abs(p.x)).toBeLessThan(5);
  expect(Math.abs(p.z)).toBeLessThan(8);
  sim.dispose();
});

test('a pit against the wall does not let the ball escape under the wall', () => {
  const sim = new Simulation(level([hill([4, 0], 1.5, -1.5)], [0, 0]));
  run(sim, 6, 1, 0);
  const p = sim.balls()[0].pos;
  expect(p.x).toBeLessThan(5);
  expect(p.y).toBeGreaterThan(-1.6);
  sim.dispose();
});

test('level without hills keeps the box floor', () => {
  const sim = new Simulation(level([], [0, 0]));
  expect(sim.physics.hasTerrain).toBe(false);
  sim.dispose();
});

test('terrain mesh shades hills lighter and pits darker than flat floor', async () => {
  const THREE = await import('three');
  const { createTerrainMesh } = await import('../src/game/objects/terrain');
  const hills = [
    { id: 'h', type: 'hill' as const, pos: [-2, 0] as [number, number], radius: 1.5, height: 0.6 },
    { id: 'p', type: 'hill' as const, pos: [2, 0] as [number, number], radius: 1.5, height: -0.6 },
  ];
  const mesh = createTerrainMesh(10, 16, hills, 4, new THREE.MeshBasicMaterial());
  const pos = mesh.geometry.attributes.position;
  const col = mesh.geometry.attributes.color;
  expect(col).toBeDefined();
  const lum = (x: number, y: number) => {
    let best = 0;
    let d = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const dd = Math.hypot(pos.getX(i) - x, -pos.getZ(i) - y);
      if (dd < d) { d = dd; best = i; }
    }
    return col.getX(best) + col.getY(best) + col.getZ(best);
  };
  expect(lum(-2, 0)).toBeGreaterThan(lum(0, 5) + 0.05);
  expect(lum(2, 0)).toBeLessThan(lum(0, 5) - 0.05);
});

test('contourShade draws lines at multiples of step and none on flat floor', async () => {
  const { contourShade } = await import('../src/game/objects/terrain');
  const step = CONFIG.look.contourStep;
  expect(step).toBe(0.15);
  const w = 0.02;
  // Flat floor and anything rounding to 0: no line.
  for (const h of [0, 0.004, -0.004, 0.05, -0.07]) expect(contourShade(h, step, w)).toBe(1);
  // On a line: 0, hills and pits alike.
  for (const k of [1, 2, 3, -1, -2]) expect(contourShade(k * step, step, w)).toBe(0);
  // Between lines: 1; half a line width away: half shade.
  expect(contourShade(1.5 * step, step, w)).toBe(1);
  expect(contourShade(step + w / 4, step, w)).toBeCloseTo(0.5, 5);
  expect(contourShade(-2 * step - w / 4, step, w)).toBeCloseTo(0.5, 5);
});

test('terrain material draws contour lines from the surface height', async () => {
  const THREE = await import('three');
  const { createMaterials } = await import('../src/game/objects/materials');
  const mats = createMaterials();
  const m = mats.terrain as InstanceType<typeof THREE.MeshStandardMaterial>;
  expect(m.vertexColors).toBe(true);
  expect(m.map).toBeTruthy();
  const shader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  };
  m.onBeforeCompile(shader as never, undefined as never);
  expect(shader.uniforms.contourStep.value).toBe(CONFIG.look.contourStep);
  expect(shader.vertexShader).toMatch(/vTerrainH\s*=/);
  expect(shader.fragmentShader).toMatch(/vTerrainH/);
  expect(shader.fragmentShader).toMatch(/fwidth/);
  // Only the terrain gets the lines.
  expect(mats.felt.onBeforeCompile.toString()).not.toMatch(/contour/);
  mats.dispose();
});
