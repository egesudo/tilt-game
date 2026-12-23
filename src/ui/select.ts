import type { LocalizedText } from '../game/level/schema';
import { isLevelUnlocked, isWorldUnlocked } from '../game/rules/unlock';
import type { ShellCtx } from './router';

export type WorldState = 'open' | 'locked' | 'soon';

export interface WorldCard {
  world: number;
  state: WorldState;
  stars: number;
  maxStars: number;
}

export type TileState = 'done' | 'open' | 'locked';

export interface LevelTile {
  id: string;
  code: string;
  name: LocalizedText;
  state: TileState;
  stars?: 1 | 2 | 3;
}

/** One card per world: "soon" while it has no levels yet. Stars are for display only. */
export function worldCards(ctx: ShellCtx): WorldCard[] {
  return ctx.worlds.map((w, i) => ({
    world: i + 1,
    state: w.levels.length === 0 ? 'soon' : ctx.lab || isWorldUnlocked(ctx.worlds, i, ctx.progress) ? 'open' : 'locked',
    stars: w.levels.reduce((n, l) => n + (ctx.progress.levels[l.id]?.stars ?? 0), 0),
    maxStars: w.levels.length * 3,
  }));
}

/** The tiles of a 1-based world: finished ones with their stars, open ones, locked ones. */
export function levelTiles(world: number, ctx: ShellCtx): LevelTile[] {
  const w = ctx.worlds[world - 1];
  if (!w) return [];
  return w.levels.map((l, i) => {
    const rec = ctx.lab ? undefined : ctx.progress.levels[l.id];
    const open = ctx.lab || isLevelUnlocked(ctx.worlds, world - 1, i, ctx.progress);
    return {
      id: l.id,
      code: ctx.lab ? `L-${i + 1}` : `${world}-${i + 1}`,
      name: l.name,
      state: rec ? 'done' : open ? 'open' : 'locked',
      ...(rec ? { stars: rec.stars } : {}),
    };
  });
}
