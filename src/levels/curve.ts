import type { World } from '../game/rules/unlock';
import type { Solutions } from './solutions';

export type Role = 'tutorial' | 'normal' | 'peak' | 'breather';

/** Levels 1-1…1-3 teach; x-5 and x-10 are peaks; the level after each peak is a breather (spec §3). Both 0-based. */
export function roleOf(world: number, index: number): Role {
  if (world === 0 && index < 3) return 'tutorial';
  if (index === 4 || index === 9) return 'peak';
  if (index === 5 || (index === 0 && world > 0)) return 'breather';
  return 'normal';
}

const BAND: Record<Role, { min: number; max: number; sec: number }> = {
  // 0.60: anchored on the three tutorials, confirmed easy on the phone (they measure 0.62–0.96).
  tutorial: { min: 0.6, max: 1, sec: 10 },
  breather: { min: 0.6, max: 1, sec: 10 },
  normal: { min: 0.35, max: 1, sec: 12 },
  peak: { min: 0.1, max: 0.35, sec: 18 },
};
/** A breather is this much more tolerant than the peak before it. */
const RELIEF = 0.2;

/** Every broken difficulty-curve rule, one line each, naming the level. Empty = the curve holds. */
export function curveProblems(worlds: World[], sols: Solutions): string[] {
  const out: string[] = [];
  const tol = (id: string | undefined) => (id === undefined ? undefined : sols[id]?.tolerance);
  worlds.forEach((w, wi) => {
    const known = w.levels.map((l) => tol(l.id)).filter((t): t is number => typeof t === 'number').sort((a, b) => a - b);
    w.levels.forEach((l, li) => {
      const e = sols[l.id];
      const role = roleOf(wi, li);
      if (!e || typeof e.tolerance !== 'number') {
        out.push(`${l.id}: no stored solution with a tolerance`);
        return;
      }
      const b = BAND[role];
      const t = e.tolerance;
      if (t < b.min || t > b.max) out.push(`${l.id} (${role}): tolerance ${t.toFixed(2)} outside ${b.min}–${b.max}`);
      if (e.timeMs > b.sec * 1000) out.push(`${l.id} (${role}): bot time ${(e.timeMs / 1000).toFixed(1)} s over ${b.sec} s`);
      if (role !== 'peak') return;
      if (known.length >= 2 && t > known[1]) out.push(`${l.id} (peak): not among the two hardest of its world`);
      const nextId = li + 1 < w.levels.length ? w.levels[li + 1].id : li === 9 ? worlds[wi + 1]?.levels[0]?.id : undefined;
      const nt = tol(nextId);
      if (nextId && typeof nt === 'number' && nt < t + RELIEF) {
        out.push(`${nextId} (breather): tolerance ${nt.toFixed(2)} is not ${RELIEF} above the peak ${l.id} (${t.toFixed(2)})`);
      }
    });
  });
  return out;
}
