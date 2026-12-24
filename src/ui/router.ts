import { isLevelUnlocked, isWorldUnlocked, type World } from '../game/rules/unlock';
import type { Progress } from '../game/store/progress';

/** One screen of the app. `world` is 1-based. */
export type Route =
  | { name: 'menu' }
  | { name: 'play' }
  | { name: 'world'; world: number }
  | { name: 'level'; id: string }
  | { name: 'settings' }
  | { name: 'places' };

export interface ShellCtx {
  worlds: readonly World[];
  progress: Progress;
  /** `?lab`: one world of lab levels, all open. */
  lab: boolean;
}

const MENU: Route = { name: 'menu' };
const PLAY: Route = { name: 'play' };

/** Reads the shape of a hash only; whether the level or world exists is resolveRoute's job. */
export function parseHash(hash: string): Route | null {
  if (hash === '#/') return MENU;
  if (hash === '#/play') return PLAY;
  if (hash === '#/settings') return { name: 'settings' };
  if (hash === '#/places') return { name: 'places' };
  const world = /^#\/world\/([1-9]\d{0,2})$/.exec(hash);
  if (world) return { name: 'world', world: Number(world[1]) };
  const level = /^#\/level\/([^/]+)$/.exec(hash);
  if (!level) return null;
  let id: string;
  try {
    id = decodeURIComponent(level[1]);
  } catch {
    return null;
  }
  return /^[a-z0-9-]{1,40}$/.test(id) ? { name: 'level', id } : null;
}

export function routeHash(r: Route): string {
  switch (r.name) {
    case 'menu': return '#/';
    case 'play': return '#/play';
    case 'settings': return '#/settings';
    case 'places': return '#/places';
    case 'world': return `#/world/${r.world}`;
    case 'level': return `#/level/${encodeURIComponent(r.id)}`;
  }
}

/** 1-based world holding the level, or null when no world has it. */
export function worldOf(id: string, ctx: ShellCtx): number | null {
  const i = ctx.worlds.findIndex((w) => w.levels.some((l) => l.id === id));
  return i < 0 ? null : i + 1;
}

/** Sends a route to the nearest screen that exists and is open. */
export function resolveRoute(r: Route, ctx: ShellCtx): Route {
  if (r.name === 'level') {
    const w = worldOf(r.id, ctx);
    if (w === null) return MENU;
    if (ctx.lab) return r;
    const li = ctx.worlds[w - 1].levels.findIndex((l) => l.id === r.id);
    return isLevelUnlocked(ctx.worlds, w - 1, li, ctx.progress) ? r : resolveRoute({ name: 'world', world: w }, ctx);
  }
  if (r.name === 'world') {
    const world = ctx.worlds[r.world - 1];
    if (!world || world.levels.length === 0) return PLAY;
    if (!ctx.lab && !isWorldUnlocked(ctx.worlds, r.world - 1, ctx.progress)) return PLAY;
  }
  return r;
}

/**
 * The first screen: `?level=` (any level, locked or not) wins, then a parsable hash, then the
 * first-open rule — straight into the first level until one is finished (always in the lab).
 */
export function initialRoute(ctx: ShellCtx & { hash: string; levelParam: string | null }): Route {
  if (ctx.levelParam && worldOf(ctx.levelParam, ctx) !== null) return { name: 'level', id: ctx.levelParam };
  const fromHash = parseHash(ctx.hash);
  if (fromHash) return resolveRoute(fromHash, ctx);
  const first = ctx.worlds[0]?.levels[0];
  if (first && (ctx.lab || Object.keys(ctx.progress.levels).length === 0)) return { name: 'level', id: first.id };
  return MENU;
}

/** The screens above `r`, from the menu down to its parent. */
export function ancestors(r: Route, ctx: ShellCtx): Route[] {
  switch (r.name) {
    case 'menu': return [];
    case 'play':
    case 'places':
    case 'settings': return [MENU];
    case 'world': return [MENU, PLAY];
    case 'level': {
      const w = worldOf(r.id, ctx);
      return w === null ? [MENU] : [MENU, PLAY, { name: 'world', world: w }];
    }
  }
}
