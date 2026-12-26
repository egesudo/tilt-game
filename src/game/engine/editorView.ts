import type { BoardSpec } from '../level/schema';
import type { Vec2 } from '../types';

/** The editor's camera: which board point sits mid-screen, and how far in (1 = the whole board fits). */
export interface EditorView {
  center: Vec2;
  zoom: number;
}

/** CSS pixels the editor's bars cover at the top and bottom of the canvas. */
export interface Inset {
  top: number;
  bottom: number;
  /** A side panel on wide screens. */
  right?: number;
}

export interface EditorProjection {
  toScreen(p: Vec2): { x: number; y: number };
  toBoard(x: number, y: number): Vec2;
  /** CSS pixels per board unit. */
  unitPx: number;
}

/** Space kept around the board at zoom 1 (board units; covers the tray rim). */
export const EDITOR_MARGIN = 0.6;
export const ZOOM: readonly [number, number] = [1, 4];

export const clampZoom = (z: number) => Math.min(ZOOM[1], Math.max(ZOOM[0], z));

/**
 * Board ↔ canvas mapping for the straight-down editor view (canvas-relative CSS px).
 * Board +y is screen up; at zoom 1 the board plus a margin fits the area between the insets.
 */
export function editorProjection(board: BoardSpec, view: EditorView, size: { w: number; h: number }, inset: Inset = { top: 0, bottom: 0 }): EditorProjection {
  const areaH = Math.max(1, size.h - inset.top - inset.bottom);
  const areaW = Math.max(1, size.w - (inset.right ?? 0));
  const fit = Math.min(areaW / (board.width + 2 * EDITOR_MARGIN), areaH / (board.depth + 2 * EDITOR_MARGIN));
  const u = fit * clampZoom(view.zoom);
  const cx = areaW / 2;
  const cy = inset.top + areaH / 2;
  const [bx, by] = view.center;
  return {
    unitPx: u,
    toScreen: (p) => ({ x: cx + (p[0] - bx) * u, y: cy - (p[1] - by) * u }),
    toBoard: (x, y) => [bx + (x - cx) / u, by - (y - cy) / u],
  };
}
