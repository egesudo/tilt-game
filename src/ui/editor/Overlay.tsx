import type { JSX } from 'preact';
import type { EditorProjection } from '../../game/engine/editorView';
import { handlesOf, outlineOf } from '../../game/editor/hit';
import { findRef, type Ref } from '../../game/editor/model';
import type { LevelData } from '../../game/level/schema';
import type { Vec2 } from '../../game/types';

/** Handle radius drawn on screen (CSS px); the touch area is larger (Editor's HANDLE_HIT_PX). */
const HANDLE_R = 9;

/** The editor's crisp layer over the board: grid, the selection outline and its handles. */
export function Overlay(p: {
  level: LevelData;
  proj: EditorProjection;
  /** Canvas offset inside the overlay (CSS px). */
  offset: { x: number; y: number };
  selected: Ref | null;
  fine: boolean;
  onPointer: (e: PointerEvent) => void;
  onWheel: (e: WheelEvent) => void;
}): JSX.Element {
  const { level, proj } = p;
  const s = (q: Vec2) => {
    const v = proj.toScreen(q);
    return { x: v.x + p.offset.x, y: v.y + p.offset.y };
  };
  const hw = level.board.width / 2;
  const hd = level.board.depth / 2;
  const step = p.fine ? 0.5 : 1;
  const dots: JSX.Element[] = [];
  for (let x = -hw; x <= hw + 1e-9; x += step) {
    for (let y = -hd; y <= hd + 1e-9; y += step) {
      const v = s([x, y]);
      dots.push(<circle key={`${x},${y}`} cx={v.x} cy={v.y} r={1.4} />);
    }
  }
  const item = p.selected ? findRef(level, p.selected) : null;
  let sel: JSX.Element | null = null;
  if (item) {
    const o = outlineOf(item);
    if (o.kind === 'circle') {
      const c = s(o.c);
      sel = <circle class="sel" cx={c.x} cy={c.y} r={o.r * proj.unitPx + 3} />;
    } else {
      const a = (o.rotDeg * Math.PI) / 180;
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
        const x = (sx! * o.size[0]) / 2;
        const y = (sy! * o.size[1]) / 2;
        const v = s([o.c[0] + x * Math.cos(a) - y * Math.sin(a), o.c[1] + x * Math.sin(a) + y * Math.cos(a)]);
        return `${v.x},${v.y}`;
      });
      sel = <polygon class="sel" points={pts.join(' ')} />;
    }
  }
  const handles = item ? handlesOf(item) : [];
  return (
    <svg
      class="editor-overlay"
      data-ui
      onPointerDown={p.onPointer}
      onPointerMove={p.onPointer}
      onPointerUp={p.onPointer}
      onPointerCancel={p.onPointer}
      onWheel={p.onWheel}
    >
      <g class="grid">{dots}</g>
      {sel}
      {handles.map((h) => {
        const v = s(h.at);
        return <circle key={h.kind} class={`handle handle-${h.kind}`} cx={v.x} cy={v.y} r={HANDLE_R} />;
      })}
    </svg>
  );
}
