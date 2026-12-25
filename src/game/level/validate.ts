import { CONFIG } from '../config';
import { terrainHeight } from '../objects/terrain';
import { BALL_COLORS, OBJECT_TYPES, SURFACE_MATERIALS, ZONE_MATERIALS, type LevelData } from './schema';
import { onPathArea, onPathCircle, pieceHolds } from './path';

/** Upper bounds so a shared level can never exhaust the device. */
export const LIMITS = { maxObjects: 200, maxBalls: 5, maxHoles: 12 } as const;

export interface ValidationError {
  path: string;
  message: string;
}

export type ValidationResult = { ok: true; level: LevelData } | { ok: false; errors: ValidationError[] };

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
/** Safe in messages: never calls a hostile toString. */
const show = (v: unknown): string => (typeof v === 'string' ? v : typeof v);
const isVec2 = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]);

/** Validates untrusted level data and returns readable errors (never throws). */
export function validateLevel(data: unknown): ValidationResult {
  const errors: ValidationError[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });

  if (!isObj(data)) return { ok: false, errors: [{ path: '', message: 'Level must be an object' }] };
  if (data.schemaVersion !== 1) err('schemaVersion', 'Unsupported schema version');
  if (!isStr(data.id)) err('id', 'Missing id');
  if (!isObj(data.name) || typeof data.name.tr !== 'string' || typeof data.name.en !== 'string') {
    err('name', 'Name needs tr and en');
  }

  const board = data.board;
  let halfW = 0;
  let halfD = 0;
  if (!isObj(board)) {
    err('board', 'Missing board');
  } else {
    if (!isNum(board.width) || board.width < 2 || board.width > 40) err('board.width', 'Width must be 2–40');
    if (!isNum(board.depth) || board.depth < 2 || board.depth > 40) err('board.depth', 'Depth must be 2–40');
    if (!isNum(board.wallHeight) || board.wallHeight <= 0) err('board.wallHeight', 'Wall height must be > 0');
    if (!isNum(board.maxTiltDeg) || board.maxTiltDeg <= 0 || board.maxTiltDeg > CONFIG.hardMaxTiltDeg) {
      err('board.maxTiltDeg', `Max tilt must be 1–${CONFIG.hardMaxTiltDeg}`);
    }
    if (board.gravityScale !== undefined && (!isNum(board.gravityScale) || board.gravityScale <= 0)) {
      err('board.gravityScale', 'Gravity scale must be > 0');
    }
    if (board.floor !== undefined && board.floor !== 'board' && board.floor !== 'path') err('board.floor', "Floor must be 'board' or 'path'");
    halfW = isNum(board.width) ? board.width / 2 : 0;
    halfD = isNum(board.depth) ? board.depth / 2 : 0;
  }

  const inside = (p: [number, number], margin = 0) => Math.abs(p[0]) <= halfW - margin && Math.abs(p[1]) <= halfD - margin;
  const ids = new Set<string>();
  const checkId = (v: unknown, path: string) => {
    if (!isStr(v)) err(path, 'Missing id');
    else if (ids.has(v)) err(path, `Duplicate id "${v}"`);
    else ids.add(v);
  };

  const balls: { id: string; pos: [number, number]; color?: unknown }[] = [];
  if (!Array.isArray(data.balls) || data.balls.length === 0) {
    err('balls', 'Level needs at least one ball');
  } else if (data.balls.length > LIMITS.maxBalls) {
    err('balls', `At most ${LIMITS.maxBalls} balls`);
  } else {
    data.balls.forEach((b: unknown, i: number) => {
      const p = `balls[${i}]`;
      if (!isObj(b)) return err(p, 'Ball must be an object');
      checkId(b.id, `${p}.id`);
      if (b.color !== undefined && !BALL_COLORS.includes(b.color as never)) err(`${p}.color`, 'Unknown colour');
      if (!isVec2(b.pos)) return err(`${p}.pos`, 'Position must be [x, y]');
      if (!inside(b.pos, CONFIG.ballRadius)) return err(`${p}.pos`, 'Ball is outside the board');
      if (isStr(b.id)) balls.push({ id: b.id, pos: b.pos, color: b.color });
    });
  }

  const holes: { pos: [number, number]; r: number; kind: unknown; color: unknown }[] = [];
  if (!Array.isArray(data.holes) || !data.holes.some((h: unknown) => isObj(h) && h.kind === 'goal')) {
    err('holes', 'Level needs at least one goal hole');
  }
  if (Array.isArray(data.holes) && data.holes.length > LIMITS.maxHoles) {
    err('holes', `At most ${LIMITS.maxHoles} holes`);
  } else if (Array.isArray(data.holes)) {
    data.holes.forEach((h: unknown, i: number) => {
      const p = `holes[${i}]`;
      if (!isObj(h)) return err(p, 'Hole must be an object');
      checkId(h.id, `${p}.id`);
      if (h.kind !== 'goal' && h.kind !== 'trap') err(`${p}.kind`, 'Kind must be goal or trap');
      if (!isNum(h.radius) || h.radius < CONFIG.ballRadius || h.radius > 3) err(`${p}.radius`, 'Radius out of range');
      if (h.color !== undefined && !BALL_COLORS.includes(h.color as never)) err(`${p}.color`, 'Unknown colour');
      if (!isVec2(h.pos)) return err(`${p}.pos`, 'Position must be [x, y]');
      const r = isNum(h.radius) ? h.radius : 0;
      if (!inside(h.pos, r)) return err(`${p}.pos`, 'Hole is outside the board');
      const pos = h.pos;
      if (holes.some((o) => Math.hypot(o.pos[0] - pos[0], o.pos[1] - pos[1]) < o.r + r)) {
        err(`${p}.pos`, 'Hole overlaps another hole');
      }
      holes.push({ pos, r, kind: h.kind, color: h.color });
    });
  }

  // Footprints that a ball may not spawn inside (grown by the ball radius).
  const solids: ((p: [number, number]) => boolean)[] = [];
  const hills: { pos: [number, number]; r: number }[] = [];
  const hillObjs: { id: string; type: 'hill'; pos: [number, number]; radius: number; height: number }[] = [];
  /** Corners of a rotated rectangle, for containment checks. */
  const corners = (c: [number, number], size: [number, number], rotDeg: number): [number, number][] => {
    const a = (rotDeg * Math.PI) / 180;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
      const x = (sx * size[0]) / 2;
      const y = (sy * size[1]) / 2;
      return [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)];
    });
  };
  const checkpointIds = new Set<string>();
  const isPath = isObj(board) && board.floor === 'path';
  /** Parkur: the path pieces, and every other thing that must stand on one: [path, centre, radius]. */
  const pieces: { i: number; pos: [number, number]; size: [number, number] }[] = [];
  const onPath: { path: string; pos: [number, number]; r: number; o: Obj }[] = [];
  /** Flat pads that must not sit on a hill: [path, footprint as circle-ish bounds]. */
  const flatPads: { path: string; pos: [number, number]; reach: number }[] = [];
  const range = (o: Obj, key: string, min: number, max: number, path: string, optional = false) => {
    const v = o[key];
    if (v === undefined && optional) return;
    if (!isNum(v) || v < min || v > max) err(`${path}.${key}`, `${key} must be ${min}–${max}`);
  };
  const rectFootprint = (pos: [number, number], size: [number, number], rotDeg: number) => (q: [number, number]) => {
    const a = (-rotDeg * Math.PI) / 180;
    const dx = q[0] - pos[0];
    const dy = q[1] - pos[1];
    const lx = dx * Math.cos(a) - dy * Math.sin(a);
    const ly = dx * Math.sin(a) + dy * Math.cos(a);
    return Math.abs(lx) < size[0] / 2 + CONFIG.ballRadius && Math.abs(ly) < size[1] / 2 + CONFIG.ballRadius;
  };
  const circleFootprint = (pos: [number, number], r: number) => (q: [number, number]) =>
    Math.hypot(q[0] - pos[0], q[1] - pos[1]) < r + CONFIG.ballRadius;

  if (!Array.isArray(data.objects)) {
    err('objects', 'Objects must be a list');
  } else if (data.objects.length > LIMITS.maxObjects) {
    err('objects', `At most ${LIMITS.maxObjects} objects`);
  } else {
    data.objects.forEach((o: unknown, i: number) => {
      const p = `objects[${i}]`;
      if (!isObj(o)) return err(p, 'Object must be an object');
      checkId(o.id, `${p}.id`);
      if (!OBJECT_TYPES.includes(o.type as never)) return err(`${p}.type`, `Unknown object type "${show(o.type)}"`);
      const posKey = o.type === 'mover' ? 'from' : 'pos';
      const pos = o[posKey];
      if (!isVec2(pos)) return err(`${p}.${posKey}`, 'Position must be [x, y]');
      if (!inside(pos)) return err(`${p}.${posKey}`, 'Object is outside the board');
      if (o.type === 'path') {
        if (!isPath) return err(`${p}.type`, "Path pieces need board.floor 'path'");
        const s = o.size;
        if (!isVec2(s) || Math.min(s[0], s[1]) < CONFIG.path.minWidth || Math.max(s[0], s[1]) > 40) {
          return err(`${p}.size`, `Path pieces are at least ${CONFIG.path.minWidth} wide`);
        }
        if (!inside([Math.abs(pos[0]) + s[0] / 2, Math.abs(pos[1]) + s[1] / 2])) return err(`${p}.pos`, 'Path piece leaves the board');
        pieces.push({ i, pos, size: s });
        return;
      }
      if (isPath && o.type === 'hill') return err(`${p}.type`, 'Hills need a floor: not on a path board');
      if (isPath) onPath.push({ path: `${p}.${posKey}`, pos, r: o.type === 'checkpoint' && isNum(o.radius) ? o.radius : 0, o });
      const hasSize = ['wall', 'block', 'ramp', 'mover', 'zone', 'booster'].includes(o.type as string);
      const size = o.size;
      if (hasSize) {
        if (!isVec2(size) || size[0] <= 0 || size[1] <= 0 || size[0] > 40 || size[1] > 40) {
          return err(`${p}.size`, 'Size must be positive [w, d]');
        }
        if (!isNum(o.rotDeg)) return err(`${p}.rotDeg`, 'Rotation must be a number');
      }
      if ('material' in o && o.type !== 'zone' && o.material !== undefined && !SURFACE_MATERIALS.includes(o.material as never)) {
        err(`${p}.material`, 'Unknown material');
      }
      const rotDeg = isNum(o.rotDeg) ? o.rotDeg : 0;
      switch (o.type) {
        case 'wall':
          range(o, 'height', 0.05, 5, p, true);
          solids.push(rectFootprint(pos, size as [number, number], rotDeg));
          break;
        case 'block':
          range(o, 'height', 0.05, 5, p);
          solids.push(rectFootprint(pos, size as [number, number], rotDeg));
          break;
        case 'pillar':
          range(o, 'radius', 0.2, 2, p);
          range(o, 'height', 0.05, 5, p, true);
          if (isNum(o.radius)) solids.push(circleFootprint(pos, o.radius));
          break;
        case 'bumper':
          range(o, 'radius', 0.3, 1.5, p);
          if (isNum(o.radius)) solids.push(circleFootprint(pos, o.radius));
          break;
        case 'ramp':
          range(o, 'height', 0.1, 2, p);
          solids.push(rectFootprint(pos, size as [number, number], rotDeg));
          break;
        case 'hill':
          range(o, 'radius', 1, 4, p);
          if (!isNum(o.height) || o.height === 0 || Math.abs(o.height) > 1.5) err(`${p}.height`, 'height must be non-zero, at most 1.5');
          if (isNum(o.radius)) hills.push({ pos, r: o.radius });
          if (isNum(o.radius) && o.radius >= 1 && o.radius <= 4 && isNum(o.height) && o.height !== 0 && Math.abs(o.height) <= 1.5) {
            hillObjs.push({ id: '', type: 'hill', pos, radius: o.radius, height: o.height });
          }
          break;
        case 'mover':
          if (!isVec2(o.to)) err(`${p}.to`, 'Position must be [x, y]');
          else if (!inside(o.to)) err(`${p}.to`, 'Object is outside the board');
          range(o, 'periodSec', 1, 20, p);
          range(o, 'phase', 0, 1, p, true);
          range(o, 'height', 0.05, 5, p, true);
          // The whole box must stay on the board at both ends of its path.
          if (isVec2(o.to) && isVec2(size)) {
            for (const end of ['from', 'to'] as const) {
              if (!corners(o[end] as [number, number], size as [number, number], rotDeg).every((q) => inside(q))) {
                err(`${p}.${end}`, 'Mover box leaves the board');
              }
            }
          }
          break;
        case 'spinner':
          range(o, 'length', 1, 8, p);
          range(o, 'width', 0.1, 1, p, true);
          range(o, 'height', 0.05, 5, p, true);
          if (isNum(o.length) && o.length >= 1 && o.length <= 8) {
            const reach = o.length / 2 + (isNum(o.width) ? o.width : CONFIG.spinnerWidth) / 2;
            if (!inside(pos, reach)) err(`${p}.length`, 'Spinner sweeps into a wall');
          }
          if (!isNum(o.speedDeg) || Math.abs(o.speedDeg) < 10 || Math.abs(o.speedDeg) > 360) err(`${p}.speedDeg`, 'speedDeg must be 10–360 (either sign)');
          break;
        case 'zone':
          if (!ZONE_MATERIALS.includes(o.material as never)) err(`${p}.material`, 'Unknown zone material');
          flatPads.push({ path: `${p}.pos`, pos, reach: Math.hypot((size as [number, number])[0], (size as [number, number])[1]) / 2 });
          break;
        case 'booster':
          flatPads.push({ path: `${p}.pos`, pos, reach: Math.hypot((size as [number, number])[0], (size as [number, number])[1]) / 2 });
          break;
        case 'checkpoint':
          range(o, 'radius', 0.4, 1.5, p);
          if (isStr(o.id)) checkpointIds.add(o.id);
          break;
      }
    });
  }

  // Overlapping hills add up: the combined floor must stay above the wall foot and below the lid.
  if (hillObjs.length && halfW > 0 && halfD > 0 && isObj(board) && isNum(board.wallHeight)) {
    let lo = 0;
    let hi = 0;
    const step = 1 / CONFIG.terrainCellsPerUnit;
    for (let x = -halfW; x <= halfW + 1e-9; x += step) {
      for (let y = -halfD; y <= halfD + 1e-9; y += step) {
        const h = terrainHeight(hillObjs, x, y);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
    }
    if (lo < CONFIG.minFloorY) err('objects', `Pits overlap too deep (floor ${lo.toFixed(2)}, lowest allowed ${CONFIG.minFloorY})`);
    if (hi + 2 * CONFIG.ballRadius + 0.05 > board.wallHeight + CONFIG.lidGap) err('objects', 'Hills rise into the lid');
  }

  for (const f of flatPads) {
    if (hills.some((k) => Math.hypot(k.pos[0] - f.pos[0], k.pos[1] - f.pos[1]) < k.r + f.reach)) {
      err(f.path, 'Floor zones and boosters must lie on flat floor, away from hills');
    }
  }

  if (isPath) {
    if (!pieces.length) err('objects', 'A path board needs at least one path piece');
    // Pieces may touch edge to edge but never overlap (overlapping felt would flicker).
    pieces.forEach((a, k) => {
      for (const b of pieces.slice(0, k)) {
        const ox = Math.min(a.pos[0] + a.size[0] / 2, b.pos[0] + b.size[0] / 2) - Math.max(a.pos[0] - a.size[0] / 2, b.pos[0] - b.size[0] / 2);
        const oy = Math.min(a.pos[1] + a.size[1] / 2, b.pos[1] + b.size[1] / 2) - Math.max(a.pos[1] - a.size[1] / 2, b.pos[1] - b.size[1] / 2);
        if (ox > 1e-6 && oy > 1e-6) return err(`objects[${a.i}].pos`, 'Path pieces overlap');
        // Meeting at a single point with nothing else round it: the ball would roll across a pinch (Plan 8).
        if (Math.abs(ox) < 1e-6 && Math.abs(oy) < 1e-6) {
          const cx = a.pos[0] < b.pos[0] ? a.pos[0] + a.size[0] / 2 : a.pos[0] - a.size[0] / 2;
          const cy = a.pos[1] < b.pos[1] ? a.pos[1] + a.size[1] / 2 : a.pos[1] - a.size[1] / 2;
          const e = 0.01;
          const filled = [[-e, -e], [e, -e], [e, e], [-e, e]].filter(([dx, dy]) => pieces.some((pc) => pieceHolds(pc, cx + dx!, cy + dy!, 0))).length;
          if (filled === 2) return err(`objects[${a.i}].pos`, 'Path pieces may not meet only at a corner');
        }
        // Apart but closer than a path width: a ball rolls straight across the slit, a shortcut.
        const gap = Math.hypot(Math.max(0, -ox), Math.max(0, -oy));
        if (gap > 1e-6 && gap < CONFIG.path.minWidth - 1e-6) return err(`objects[${a.i}].pos`, `Path pieces that do not touch must be at least ${CONFIG.path.minWidth} apart`);
      }
    });
    const held = (q: [number, number], r: number) => pieces.some((pc) => pieceHolds(pc, q[0], q[1], r));
    balls.forEach((b, i) => {
      if (!held(b.pos, CONFIG.ballRadius)) err(`balls[${i}].pos`, 'Ball starts off the path');
    });
    holes.forEach((h, i) => {
      if (!held(h.pos, h.r)) err(`holes[${i}].pos`, 'Hole must lie wholly on one path piece');
    });
    const vec = (v: unknown): v is [number, number] => isVec2(v);
    const rect = (o: Obj, at: [number, number]) =>
      vec(o.size) && isNum(o.rotDeg) ? onPathArea(pieces, { pos: at, size: o.size, rotDeg: o.rotDeg }) : true;
    for (const t of onPath) {
      const o = t.o;
      // Plan 8: an obstacle's whole footprint stands on the path; a spinner only its hub (its arm may sweep the void).
      if (o.type === 'checkpoint' || o.type === 'spinner') {
        if (!held(t.pos, t.r)) err(t.path, 'Must stand on the path');
      } else if (o.type === 'bumper' || o.type === 'pillar') {
        if (!onPathCircle(pieces, t.pos, isNum(o.radius) ? o.radius : 0)) err(t.path, 'Must stand wholly on the path');
      } else if (o.type === 'mover') {
        if (!rect(o, t.pos)) err(t.path, 'The mover must stay on the path');
        else if (vec(o.to)) {
          const [f, to] = [t.pos, o.to];
          const sweepOk = [0.25, 0.5, 0.75, 1].every((k) => rect(o, [f[0] + (to[0] - f[0]) * k, f[1] + (to[1] - f[1]) * k]));
          if (!sweepOk) err(t.path.replace(/\.from$/, '.to'), 'The mover must stay on the path');
        }
      } else if (['zone', 'booster', 'wall', 'block', 'ramp'].includes(o.type as string)) {
        if (!rect(o, t.pos)) err(t.path, 'Must lie wholly on the path');
      } else if (!held(t.pos, t.r)) err(t.path, 'Must stand on the path');
    }
  }
  balls.forEach((b, i) => {
    const inHole = holes.some((h) => Math.hypot(h.pos[0] - b.pos[0], h.pos[1] - b.pos[1]) < h.r + 0.05);
    if (inHole || solids.some((f) => f(b.pos))) err(`balls[${i}].pos`, 'Ball starts inside a hole or an obstacle');
  });
  holes.forEach((h, i) => {
    if (hills.some((k) => Math.hypot(k.pos[0] - h.pos[0], k.pos[1] - h.pos[1]) < k.r + h.r)) {
      err(`holes[${i}].pos`, 'Hole sits on a hill or pit');
    }
  });

  const goal = data.goal;
  if (!isObj(goal) || goal.type !== 'allBallsInGoals') {
    err('goal', 'Unknown goal type');
  } else {
    for (const key of Object.keys(goal)) {
      if (!['type', 'minBalls', 'checkpoints'].includes(key)) err(`goal.${key}`, `Unknown goal option "${key}"`);
    }
    if (goal.minBalls !== undefined && (!Number.isInteger(goal.minBalls) || (goal.minBalls as number) < 1 || (goal.minBalls as number) > balls.length)) {
      err('goal.minBalls', 'minBalls must be 1…number of balls');
    }
    if (goal.checkpoints !== undefined) {
      const c = goal.checkpoints;
      if (
        !Array.isArray(c) ||
        c.length === 0 ||
        !c.every((id) => typeof id === 'string' && checkpointIds.has(id)) ||
        new Set(c).size !== c.length
      ) {
        err('goal.checkpoints', 'checkpoints must list each checkpoint object once');
      }
    }
  }
  // Every ball needs a goal hole that takes it (a coloured hole only takes its own colour).
  balls.forEach((b, i) => {
    const colour = b.color ?? 'silver';
    if (!holes.some((h) => h.kind === 'goal' && (h.color === undefined || h.color === colour))) {
      err(`balls[${i}].color`, `No goal hole accepts a ${String(colour)} ball`);
    }
  });

  return errors.length ? { ok: false, errors } : { ok: true, level: data as unknown as LevelData };
}
