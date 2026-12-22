import RAPIER from '@dimforge/rapier3d-compat';
import { CONFIG } from '../config';
import type { SurfaceMaterial } from '../level/schema';

export interface SurfaceProps {
  friction: number;
  restitution: number;
  frictionRule: RAPIER.CoefficientCombineRule;
  restitutionRule: RAPIER.CoefficientCombineRule;
}

/**
 * Collider values per surface. Rubber uses Max so the ball really bounces at 0.85;
 * metal uses Min so the contact really slides at 0.15 (spec 5.3).
 */
export function surfaceProps(m: SurfaceMaterial = 'default'): SurfaceProps {
  const Rule = RAPIER.CoefficientCombineRule;
  switch (m) {
    case 'rubber':
      return { friction: CONFIG.ballFriction, restitution: CONFIG.rubberRestitution, frictionRule: Rule.Average, restitutionRule: Rule.Max };
    case 'metal':
      return { friction: CONFIG.metalFriction, restitution: CONFIG.wallRestitution, frictionRule: Rule.Min, restitutionRule: Rule.Average };
    default:
      return { friction: CONFIG.ballFriction, restitution: CONFIG.wallRestitution, frictionRule: Rule.Average, restitutionRule: Rule.Average };
  }
}
