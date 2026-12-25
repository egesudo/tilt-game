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

type Piece = { pos: readonly number[]; size: readonly number[] };
const onSome = (pieces: readonly Piece[], x: number, y: number) => pieces.some((p) => pieceHolds(p, x, y, 0));

/** Points round a rotated rectangle: its corners and its edges every 0.25. */
export function rectOutline(rect: { pos: readonly number[]; size: readonly number[]; rotDeg: number }): [number, number][] {
  const a = (rect.rotDeg * Math.PI) / 180;
  const [hw, hd] = [rect.size[0]! / 2, rect.size[1]! / 2];
  const at = (lx: number, ly: number): [number, number] => [rect.pos[0]! + lx * Math.cos(a) - ly * Math.sin(a), rect.pos[1]! + lx * Math.sin(a) + ly * Math.cos(a)];
  const out: [number, number][] = [];
  const steps = (len: number) => Math.max(1, Math.ceil(len / 0.25));
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    const n = steps(Math.hypot(x1 - x0, y1 - y0));
    for (let k = 0; k <= n; k++) out.push(at(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n));
  };
  edge(-hw, -hd, hw, -hd);
  edge(hw, -hd, hw, hd);
  edge(hw, hd, -hw, hd);
  edge(-hw, hd, -hw, -hd);
  return out;
}

/** Whether the rectangle lies on the path: its corners and edge points all on some piece (Plan 8). */
export function onPathArea(pieces: readonly Piece[], rect: { pos: readonly number[]; size: readonly number[]; rotDeg: number }): boolean {
  return rectOutline(rect).every(([x, y]) => onSome(pieces, x, y));
}

/** Whether the circle lies on the path (it may span touching pieces). */
export function onPathCircle(pieces: readonly Piece[], pos: readonly number[], r: number): boolean {
  const pts: [number, number][] = [[pos[0]!, pos[1]!]];
  for (let k = 0; k < 16; k++) pts.push([pos[0]! + r * Math.cos((k * Math.PI) / 8), pos[1]! + r * Math.sin((k * Math.PI) / 8)]);
  return pts.every(([x, y]) => onSome(pieces, x, y));
}
