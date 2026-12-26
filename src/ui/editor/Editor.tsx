import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Tool } from '../../game/editor/catalog';
import { Gesture, type GestureEvent, type Pt } from '../../game/editor/gesture';
import { History } from '../../game/editor/history';
import { dragHandle, handlesOf, hitTest, outlineOf, type HandleKind } from '../../game/editor/hit';
import { issues } from '../../game/editor/issues';
import { findRef, moveTo, place, snapV, type Ref } from '../../game/editor/model';
import { clampZoom, type EditorView, type Inset } from '../../game/engine/editorView';
import type { Game } from '../../game/game';
import type { LevelData } from '../../game/level/schema';
import { loadDraft, saveDraft } from '../../game/store/draft';
import type { Vec2 } from '../../game/types';
import { pick, t } from '../../i18n';
import { Icon } from '../Icon';
import { Overlay } from './Overlay';
import './editor.css';

/** Finger reach for handles and small items (CSS px). */
const HANDLE_HIT_PX = 22;
const HIT_SLOP_PX = 14;

type Drag =
  | { kind: 'move'; ref: Ref; start: Vec2; origin: Vec2 }
  | { kind: 'handle'; ref: Ref; handle: HandleKind }
  | { kind: 'pan'; last: Pt };

/** What the editor's panels (Task 6) get to work with. */
export interface EditorApi {
  level: LevelData;
  selected: Ref | null;
  tool: Tool | null;
  snap: boolean;
  commit: (l: LevelData) => void;
  select: (r: Ref | null) => void;
  arm: (t: Tool | null) => void;
  setSnap: (on: boolean) => void;
  reset: (l: LevelData) => void;
}

export function Editor(p: {
  game: Game;
  onBack: () => void;
  debug?: boolean;
  /** Bottom panels (palette, properties); measured so the board fits above them. */
  bottom?: (api: EditorApi) => ComponentChildren;
  /** Extra top-bar buttons (settings, issue list). */
  top?: (api: EditorApi) => ComponentChildren;
}): JSX.Element {
  const { game } = p;
  const history = useRef<History | null>(null);
  history.current ??= new History(loadDraft());
  const [level, setLevel] = useState<LevelData>(history.current.now);
  const [preview, setPreview] = useState<LevelData | null>(null);
  const [selected, setSelected] = useState<Ref | null>(null);
  const [tool, setTool] = useState<Tool | null>(null);
  const [snap, setSnap] = useState(true);
  const [view, setView] = useState<EditorView>({ center: [0, 0], zoom: 1 });
  const [, setTick] = useState(0);
  const inset = useRef<Inset>({ top: 0, bottom: 0 });
  const root = useRef<HTMLDivElement>(null);
  const topBar = useRef<HTMLDivElement>(null);
  const bottomBar = useRef<HTMLDivElement>(null);
  const gesture = useMemo(() => new Gesture(), []);
  const drag = useRef<Drag | null>(null);
  const live = useRef({ level, selected, view });
  live.current = { level, selected, view };

  const canvasRect = () => document.querySelector('.play-area canvas')?.getBoundingClientRect() ?? null;

  const measure = () => {
    const c = canvasRect();
    if (!c || !topBar.current) return;
    const top = Math.max(0, topBar.current.getBoundingClientRect().bottom - c.top);
    const bottom = bottomBar.current ? Math.max(0, c.bottom - bottomBar.current.getBoundingClientRect().top) : 0;
    if (top !== inset.current.top || bottom !== inset.current.bottom) {
      inset.current = { top, bottom };
      game.editorView(live.current.view, inset.current);
      setTick((n) => n + 1);
    }
  };

  useLayoutEffect(() => {
    measure();
    game.showEditor(history.current!.now, view, inset.current);
    setTick((n) => n + 1);
    const ro = new ResizeObserver(() => measure());
    if (root.current) ro.observe(root.current);
    if (bottomBar.current) ro.observe(bottomBar.current);
    return () => {
      ro.disconnect();
      game.leaveEditor();
      game.freeze();
    };
  }, []);

  useEffect(() => {
    game.editorView(view, inset.current);
  }, [view]);

  const show = (l: LevelData) => {
    setLevel(l);
    saveDraft(l);
    game.showEditor(l, live.current.view, inset.current);
  };
  const commit = (l: LevelData) => {
    history.current!.push(l);
    show(history.current!.now);
  };
  const keepSelection = (l: LevelData) => {
    if (live.current.selected && !findRef(l, live.current.selected)) setSelected(null);
  };
  const undo = () => {
    const l = history.current!.undo();
    if (l) {
      show(l);
      keepSelection(l);
    }
  };
  const redo = () => {
    const l = history.current!.redo();
    if (l) {
      show(l);
      keepSelection(l);
    }
  };
  const reset = (l: LevelData) => {
    setSelected(null);
    setTool(null);
    setView({ center: [0, 0], zoom: 1 });
    commit(l);
  };

  const api: EditorApi = { level, selected, tool, snap, commit, select: setSelected, arm: setTool, setSnap, reset };

  useEffect(() => {
    if (!p.debug) return;
    (window as unknown as { __tiltEditor: unknown }).__tiltEditor = {
      arm: (x: Tool) => setTool(x),
      level: () => live.current.level,
      selected: () => live.current.selected,
      set: (l: LevelData) => commit(l),
    };
  }, []);

  const proj = game.editorProjection();
  const c = canvasRect();
  const r = root.current?.getBoundingClientRect();
  const offset = c && r ? { x: c.left - r.left, y: c.top - r.top } : { x: 0, y: 0 };

  const handle = (e: GestureEvent) => {
    const pr = game.editorProjection();
    if (!pr) return;
    const L = live.current.level;
    const units = (px: number) => px / pr.unitPx;
    if (e.type === 'tap') {
      const b = pr.toBoard(e.at.x, e.at.y);
      if (tool) {
        const placed = place(L, tool, snapV(b, snap));
        if (placed) {
          commit(placed.level);
          setSelected(placed.ref);
        }
        setTool(null);
        return;
      }
      setSelected(hitTest(L, b, units(HIT_SLOP_PX)));
      return;
    }
    if (e.type === 'dragStart') {
      const b = pr.toBoard(e.at.x, e.at.y);
      const sel = live.current.selected;
      const item = sel ? findRef(L, sel) : null;
      if (sel && item) {
        for (const h of handlesOf(item)) {
          const v = pr.toScreen(h.at);
          if (Math.hypot(v.x - e.at.x, v.y - e.at.y) <= HANDLE_HIT_PX) {
            drag.current = { kind: 'handle', ref: sel, handle: h.kind };
            return;
          }
        }
      }
      const ref = hitTest(L, b, units(HIT_SLOP_PX));
      const it = ref ? findRef(L, ref) : null;
      if (ref && it) {
        setSelected(ref);
        drag.current = { kind: 'move', ref, start: b, origin: outlineOf(it).c };
        return;
      }
      drag.current = { kind: 'pan', last: e.at };
      return;
    }
    if (e.type === 'drag') {
      const d = drag.current;
      if (!d) return;
      if (d.kind === 'pan') {
        const v = live.current.view;
        const dx = units(e.at.x - d.last.x);
        const dy = units(e.at.y - d.last.y);
        drag.current = { kind: 'pan', last: e.at };
        setView({ ...v, center: [v.center[0] - dx, v.center[1] + dy] });
        return;
      }
      const b = pr.toBoard(e.at.x, e.at.y);
      if (d.kind === 'move') {
        const to = snapV([d.origin[0] + b[0] - d.start[0], d.origin[1] + b[1] - d.start[1]], snap);
        setPreview(moveTo(L, d.ref, to));
      } else setPreview(dragHandle(L, d.ref, d.handle, b, snap));
      return;
    }
    if (e.type === 'dragEnd') {
      drag.current = null;
      setPreview((pv) => {
        if (pv) commit(pv);
        return null;
      });
      return;
    }
    if (e.type === 'cancel') {
      drag.current = null;
      setPreview(null);
      return;
    }
    if (e.type === 'pinch') zoomAbout(e.at, e.scale, e.pan);
  };

  /** Zooms keeping the board point under `at` in place, then pans by `pan` px. */
  const zoomAbout = (at: Pt, scale: number, pan: Pt = { x: 0, y: 0 }) => {
    const pr = game.editorProjection();
    if (!pr) return;
    const v = live.current.view;
    const before = pr.toBoard(at.x, at.y);
    const zoom = clampZoom(v.zoom * scale);
    const u = (pr.unitPx / clampZoom(v.zoom)) * zoom;
    const after: Vec2 = [v.center[0] + (before[0] - v.center[0]) * (pr.unitPx / u), v.center[1] + (before[1] - v.center[1]) * (pr.unitPx / u)];
    const center: Vec2 = [v.center[0] + before[0] - after[0] - pan.x / u, v.center[1] + before[1] - after[1] + pan.y / u];
    const hw = level.board.width / 2;
    const hd = level.board.depth / 2;
    setView({ zoom, center: [Math.max(-hw, Math.min(hw, center[0])), Math.max(-hd, Math.min(hd, center[1]))] });
  };

  const onPointer = (e: PointerEvent) => {
    const cr = canvasRect();
    if (!cr) return;
    const at = { x: e.clientX - cr.left, y: e.clientY - cr.top };
    let out: GestureEvent[] = [];
    if (e.type === 'pointerdown') {
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      out = gesture.down(e.pointerId, at, e.timeStamp);
    } else if (e.type === 'pointermove') out = gesture.move(e.pointerId, at, e.timeStamp);
    else if (e.type === 'pointerup') out = gesture.up(e.pointerId, e.timeStamp);
    else {
      gesture.reset();
      out = [{ type: 'cancel' }];
    }
    out.forEach(handle);
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const cr = canvasRect();
    if (!cr) return;
    zoomAbout({ x: e.clientX - cr.left, y: e.clientY - cr.top }, Math.exp(-e.deltaY / 400));
  };

  const shown = preview ?? level;
  const n = issues(shown).length;
  const h = history.current;
  return (
    <div class="editor" ref={root}>
      {proj && (
        <Overlay level={shown} proj={proj} offset={offset} selected={selected} fine={view.zoom >= 2} onPointer={onPointer} onWheel={onWheel} />
      )}
      <div class="editor-top" ref={topBar} data-ui>
        <button class="btn ghost icon" onClick={p.onBack} aria-label={t('editor.back')}>
          <Icon name="arrowLeft" size={22} />
        </button>
        <span class="editor-name">{pick(level.name)}</span>
        {n > 0 && (
          <span class="editor-issues" aria-label={t('editor.issues', { n })}>
            <Icon name="alert" size={18} /> {n}
          </span>
        )}
        {p.top?.(api)}
        <button class="btn ghost icon" onClick={undo} disabled={!h.canUndo} aria-label={t('editor.undo')}>
          <Icon name="undo" size={22} />
        </button>
        <button class="btn ghost icon" onClick={redo} disabled={!h.canRedo} aria-label={t('editor.redo')}>
          <Icon name="redo" size={22} />
        </button>
      </div>
      <div class="editor-bottom" ref={bottomBar} data-ui>
        {p.bottom?.(api)}
      </div>
    </div>
  );
}
