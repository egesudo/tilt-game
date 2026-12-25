import type { LevelData, PathObject } from './schema';

/** A Parkur level: the floor is its path pieces, with no tray and no walls. */
export const isPathBoard = (level: LevelData): boolean => level.board.floor === 'path';

export const pathPieces = (level: LevelData): PathObject[] => level.objects.filter((o): o is PathObject => o.type === 'path');

/** Whether the circle at (x, y) with radius r lies wholly on the piece (level coordinates). */
export const pieceHolds = (p: { pos: readonly number[]; size: readonly number[] }, x: number, y: number, r = 0): boolean =>
  Math.abs(x - p.pos[0]!) <= p.size[0]! / 2 - r + 1e-9 && Math.abs(y - p.pos[1]!) <= p.size[1]! / 2 - r + 1e-9;

/** The piece that holds the whole circle at (x, y), or null. */
export function pieceAt(level: LevelData, x: number, y: number, r = 0): PathObject | null {
  return pathPieces(level).find((p) => pieceHolds(p, x, y, r)) ?? null;
}
