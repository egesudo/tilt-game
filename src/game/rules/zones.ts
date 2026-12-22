import type { ZoneMaterial, ZoneObject } from '../level/schema';
import type { Vec2 } from '../types';

/** Is level point p inside the rectangle (rotDeg counter-clockwise, like every rotated object)? */
export function pointInRect(p: Vec2, rect: { pos: Vec2; size: Vec2; rotDeg: number }): boolean {
  const a = (-rect.rotDeg * Math.PI) / 180;
  const dx = p[0] - rect.pos[0];
  const dy = p[1] - rect.pos[1];
  const lx = dx * Math.cos(a) - dy * Math.sin(a);
  const ly = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(lx) <= rect.size[0] / 2 && Math.abs(ly) <= rect.size[1] / 2;
}

/** Floor material under p; with overlaps the zone listed later wins. */
export function zoneAt(zones: readonly ZoneObject[], p: Vec2): ZoneMaterial | null {
  for (let i = zones.length - 1; i >= 0; i--) if (pointInRect(p, zones[i])) return zones[i].material;
  return null;
}
