# Plan 9a — Sandbox editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-first level editor for tray and Parkur levels: the board drawn by the game itself from straight above, with a crisp overlay for the grid, selection and handles, a palette, a properties panel, level settings, undo/redo, live errors and an autosaved draft.

**Architecture:** The editor's state is a plain `LevelData` changed only by pure functions in `src/game/editor/` (model, history, hit-testing, gestures, issues), all unit-tested without a browser. The game renders that level still (`loadLevel(…, { still: true })`) through a new top-down orthographic editor view in the renderer; an SVG overlay in `src/ui/editor/` maps board ↔ screen with the renderer's projection and draws everything interactive. During a drag only the overlay moves; the 3B board is rebuilt when the finger lifts.

**Tech Stack:** TypeScript, Preact + signals, three 0.188, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-26-sandbox-design.md` (§5 and §7; §6 is Plan 9b).

## Global Constraints

- Never any analytics, tracking or outbound request. No backend.
- No new dependency in 9a (`lz-string` arrives in 9b).
- The editor produces exactly the `LevelData` the game loads (`schemaVersion: 1`) and checks it with `validateLevel`.
- Grid snap 0.5 units (toggle); rotation in 15° steps; undo/redo at least 50 steps; draft autosaves.
- Board size in the editor: width 6–14, depth 8–20, step 1. At most 120 objects. Name: one text, max 40 characters, written to `name.tr` and `name.en`.
- A new level: 10×16 board, one ball, one goal; on Parkur also a short path piece under them.
- Palette groups: Top ve delikler · Duvar ve engeller · Zeminler · Hareketliler · Parkur (Parkur only on a path floor).
- All checkpoints go to `goal.checkpoints` automatically; `minBalls` is shown only with more than one ball. Path pieces never rotate. Mover `from`/`to` are two handles.
- No par field in the editor (par comes from the verification run in 9b).
- The Sandbox button shows only with `?sandbox` in the address (9b opens it to everyone); hidden in `?lab`.
- Touch targets at least 44×44 CSS px. TR/EN for every new string.
- Work on `main`, test-first, every ruling in the ledger.

## Review Focus

1. Stored draft is corrupt, from an older shape, or storage is blocked → the editor opens a fresh draft and never crashes (Task 2 test `loadDraft falls back on junk`).
2. A two-finger pinch that starts on an object → zoom/pan only; the object is neither moved nor selected (Task 3 test `pinch never moves or selects`).
3. Switching the floor with objects on the board (Tepsi ↔ Parkur) → path pieces go when leaving Parkur, a starter piece appears under the balls when entering it, and the switch is one undo step (Task 1 test `floor switch`).
4. Undo/redo that removes the selected object → selection clears, no handles for a missing object (Task 6 e2e `undo clears a vanished selection`).
5. A full board (120 objects) → placing is refused and the palette dims; the 3B rebuild after a drop stays under 100 ms on desktop CI (Task 1 test `object cap`; Task 4 test `rebuild time`).

---

### Task 1: Editor model — catalog and pure edits

**Files:**
- Create: `src/game/editor/catalog.ts`, `src/game/editor/model.ts`
- Test: `tests/editor-model.test.ts`

**Interfaces:**
- Produces:
  - `type Tool = 'ball' | 'goal' | 'trap' | ObjectType`
  - `type Ref = { kind: 'ball' | 'hole' | 'object'; id: string }`
  - `PALETTE: readonly { key: 'pieces' | 'obstacles' | 'floors' | 'moving' | 'path'; tools: Tool[] }[]` — pieces: ball, goal, trap · obstacles: wall, block, pillar, bumper, ramp · floors: zone, booster, hill, checkpoint · moving: mover, spinner · path: path
  - `EDITOR = { snap: 0.5, rotStep: 15, maxObjects: 120, width: [6, 14], depth: [8, 20], nameMax: 40 }`
  - `newDraft(floor: 'board' | 'path', id?: string): LevelData` (id defaults to `u-` + 8 random [a-z0-9])
  - `snapV(p: Vec2, on: boolean): Vec2`
  - `place(l: LevelData, tool: Tool, at: Vec2): { level: LevelData; ref: Ref } | null` (null at the cap, or `path` on a board floor)
  - `moveTo(l, ref, at: Vec2): LevelData`, `rotate(l, ref, stepDeg: 15 | -15): LevelData`, `remove(l, ref): LevelData`
  - `setFields(l, ref, patch: Record<string, unknown>): LevelData`
  - `setSettings(l, s: Partial<{ name: string; width: number; depth: number; maxTiltDeg: number; gravityScale: number; floor: 'board' | 'path'; minBalls: number }>): LevelData`
  - `findRef(l, ref): BallSpec | HoleSpec | LevelObject | null`
  - `count(l): number` (objects + balls + holes)
- Every function returns a new level and never mutates its input. Every result has `goal.checkpoints` equal to all checkpoint ids in object order (or no field when there are none), and `minBalls` dropped when there is one ball or it exceeds the ball count.

Defaults placed by `place` (centred on `at`; `rotDeg` 0 where the type has it):

| Tool | Default |
|---|---|
| ball | colour silver |
| goal / trap | radius 0.6 |
| wall | size [3, 0.4] |
| block | size [1.5, 1.5], height 0.8 |
| pillar | radius 0.4 |
| bumper | radius 0.4 |
| ramp | size [3, 3], height 0.45 |
| hill | radius 1.5, height 0.5 |
| mover | from at−[1.5,0], to at+[1.5,0], size [1.2, 0.8], periodSec 4 |
| spinner | length 3.8, speedDeg 60 |
| zone | material ice, size [2, 2] |
| booster | size [1.6, 1.4] |
| checkpoint | radius 0.6 |
| path | size [2, 4] |

- [ ] **Step 1: Write the failing tests** in `tests/editor-model.test.ts`:
  - `new draft is a valid 10×16 level`: for `'board'` and `'path'`, `validateLevel(newDraft(f)).ok === true`, width 10, depth 16, one ball, one goal; `'path'` has exactly one `path` object under the ball and the goal, and `board.floor === 'path'`.
  - `place adds the default object, snapped`: `place(newDraft('board'), 'wall', [1.2, 0.3])` → ref kind `object`; the wall's `pos` is `[1, 0.5]` after `snapV(…, true)` is applied by the caller (test both `snapV([1.2,0.3],true)` = `[1, 0.5]` and `snapV(p,false)` = p), `size` `[3, 0.4]`; the input level is unchanged (deep-equal to a clone taken before).
  - `rotate steps 15° and wraps`: 24 calls of `rotate(…, 15)` bring `rotDeg` back to 0; `rotate` on a `path` returns the level unchanged.
  - `mover moves as a whole`: `moveTo` shifts `from` and `to` by the same offset as their midpoint.
  - `floor switch`: `setSettings(l, { floor: 'board' })` on a path draft removes every `path` object; `setSettings(boardDraft, { floor: 'path' })` adds one `path` piece covering every ball; both results validate.
  - `checkpoints follow the board`: placing two checkpoints gives `goal.checkpoints` with both ids; removing one leaves one; removing both removes the field.
  - `object cap`: a level with `count === 120` → `place` returns null.
  - `settings clamp`: width 20 → 14, depth 5 → 8, name of 50 chars → 40 chars in both `name.tr` and `name.en`.
- [ ] **Step 2: Run** `npx vitest run tests/editor-model.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `catalog.ts` (palette, `EDITOR`, defaults table) and `model.ts` (the functions above). New ids are the type name plus the lowest free number (`wall-1`, `wall-2`, …; balls `b1`, holes `g1`/`t1`). `structuredClone` the level once per edit.
- [ ] **Step 4: Run** `npx vitest run tests/editor-model.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(editor): level model for the sandbox editor`.

### Task 2: History, draft storage and issues

**Files:**
- Create: `src/game/editor/history.ts`, `src/game/editor/issues.ts`, `src/game/store/draft.ts`
- Modify: `src/i18n/strings.ts`
- Test: `tests/editor-history.test.ts`, `tests/editor-issues.test.ts`, `tests/draft-store.test.ts`

**Interfaces:**
- Consumes: `newDraft`, `Ref` (Task 1); `validateLevel` (`src/game/level/validate.ts`); `safeStorage` (`src/game/store/safe-storage.ts`).
- Produces:
  - `class History { constructor(start: LevelData, limit = 100); get now(): LevelData; push(l: LevelData): void; undo(): LevelData | null; redo(): LevelData | null; get canUndo(): boolean; get canRedo(): boolean }` — `push` of a level deep-equal to `now` is ignored; `push` clears the redo side; beyond `limit` the oldest step drops.
  - `interface Issue { ref: Ref | null; field: string; key: string }` and `issues(l: LevelData): Issue[]` — maps each `validateLevel` error path `balls[i]…`, `holes[i]…`, `objects[i]…` to the item's `Ref`, `board.*`/`goal.*`/other to `ref: null`; `key` is an i18n key: a known message maps to its own key (`editor.err.outside`, `editor.err.overlap`, `editor.err.pathGap`, `editor.err.noGoal`, `editor.err.noBall`, …), anything else to `editor.err.other`.
  - `DRAFT_KEY = 'tilt.sandbox.draft.v1'`; `loadDraft(s?: Storage): LevelData` (stored draft when it parses and validates, else `newDraft('board')`); `saveDraft(l: LevelData, s?: Storage): void` (try/catch, silent on quota or blocked storage).
- Ruling recorded in the plan: the single 9a draft lives in localStorage through `safeStorage` (a level is a few KB and the save is synchronous); 9b moves levels to IndexedDB.

- [ ] **Step 1: Write the failing tests**:
  - `editor-history`: 60 pushes then 60 undos reach the start (limit ≥ 50); `redo` after `undo` returns the undone level; a push after an undo empties `canRedo`; pushing an equal level does not add a step.
  - `editor-issues`: a draft with its goal moved outside the board gives an issue whose `ref` is `{ kind: 'hole', id: 'g1' }` and whose `key` is `editor.err.outside`; a draft with two overlapping path pieces gives issues pointing at `object` refs; a valid draft gives `[]`; every `key` returned for these levels exists in both TR and EN strings.
  - `draft-store`: `loadDraft falls back on junk` — for stored values `'{'`, `'null'`, `JSON.stringify({ schemaVersion: 2 })` and a storage whose `getItem` throws, `loadDraft` returns a valid new draft; a saved draft round-trips deep-equal; `saveDraft` with a `setItem` that throws does not throw.
- [ ] **Step 2: Run** `npx vitest run tests/editor-history.test.ts tests/editor-issues.test.ts tests/draft-store.test.ts`. Expected: FAIL (modules not found).
- [ ] **Step 3: Implement** the three modules and the TR/EN error strings (read each `err(…)` message in `validate.ts` once and give the common ones their own key).
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(editor): undo history, draft storage and readable level errors`.

### Task 3: Hit-testing, handles and gestures

**Files:**
- Create: `src/game/editor/hit.ts`, `src/game/editor/gesture.ts`
- Test: `tests/editor-hit.test.ts`, `tests/editor-gesture.test.ts`

**Interfaces:**
- Consumes: `Ref`, `findRef`, `moveTo`, `setFields` (Task 1).
- Produces:
  - `hitTest(l: LevelData, p: Vec2, slop: number): Ref | null` — balls, then holes, then objects from last to first (topmost wins). Rectangles honour `rotDeg`; circles use `radius`; a spinner is its bar at rest; a mover is its box at the midpoint of `from`/`to`. `slop` (board units) widens every shape so small items can be hit by a finger.
  - `type HandleKind = 'size' | 'radius' | 'from' | 'to' | 'length'`; `interface Handle { kind: HandleKind; at: Vec2 }`; `handlesOf(item): Handle[]` — `size`: the corner at local (+x,+y), rotated; `radius`/`length`: on the +x edge; mover: `from`, `to`, and `size`.
  - `dragHandle(l, ref, kind: HandleKind, to: Vec2, snap: boolean): LevelData` — `size` keeps the opposite corner fixed and has a minimum of 0.4 per side; `radius` min 0.2 (holes min `CONFIG.ballRadius`, max 3); `from`/`to` move one end.
  - `class Gesture` — pure pointer bookkeeping: `down(id: number, at: {x:number;y:number}, t: number)`, `move(id, at, t)`, `up(id, t)`; returns events `{ type: 'tap'; at } | { type: 'dragStart'; at } | { type: 'drag'; at } | { type: 'dragEnd'; at } | { type: 'pinch'; scale: number; pan: {x:number;y:number} } | { type: 'cancel' }`. A tap is a down-up within 10 CSS px and 400 ms. A second pointer turns the gesture into a pinch: it emits `cancel` for any drag in progress and never a `tap`.

- [ ] **Step 1: Write the failing tests**:
  - `editor-hit`: on a wall at [0,0] size [4,0.4] rotated 90°, the point [0,1.5] hits and [1.5,0] misses; a ball on top of a zone wins; `slop` 0.3 lets [0, 0.45] hit a 0.4-radius pillar at [0,0]; a mover with `from` [-2,0] and `to` [2,0] is hit at [0,0].
  - `dragHandle`: dragging the `size` handle of an unrotated block from its corner to [3,3] with snap gives the opposite corner unchanged; a hole's radius never goes below 0.3 or above 3.
  - `editor-gesture`: down/up 4 px apart in 200 ms → one `tap`; down, move 30 px → `dragStart` then `drag`; `pinch never moves or selects` — down(1) on any point, down(2), moves apart → `pinch` events with scale > 1 and no `tap`/`dragStart`; a drag in progress when the second finger lands gets `cancel`.
- [ ] **Step 2: Run** `npx vitest run tests/editor-hit.test.ts tests/editor-gesture.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** both modules.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(editor): hit-testing, handles and touch gestures`.

### Task 4: Top-down editor view in the renderer

**Files:**
- Create: `src/game/engine/editorView.ts`
- Modify: `src/game/engine/renderer.ts`, `src/game/game.ts`
- Test: `tests/editor-view.test.ts`, `tests/editor-rebuild.test.ts`

**Interfaces:**
- Produces:
  - `interface EditorView { center: Vec2; zoom: number }` (zoom 1 = the whole board plus a margin of 0.6 units fits the canvas; clamp 1–4)
  - `editorProjection(board: BoardSpec, view: EditorView, size: { w: number; h: number }): { toScreen(p: Vec2): { x: number; y: number }; toBoard(x: number, y: number): Vec2; unitPx: number }` — pure; board +y is screen up (the game draws board y as world −z).
  - `Renderer.setEditorView(view: EditorView | null): void` — non-null switches drawing to an `OrthographicCamera` looking straight down (no tilt, no camera move, no shake) framed by `editorProjection`; null returns to the play camera.
  - `Renderer.editorProjection(): ReturnType<typeof editorProjection> | null` (canvas-relative CSS px).
  - `Game.showEditor(level: LevelData, view: EditorView): void` — `loadLevel(level, { still: true })` with the editor view, cream look (`CREAM_LOOK`), no ghost.
  - `Game.editorView(view: EditorView): void` — re-renders the still board with a new view (no rebuild).
  - `Game.editorProjection()` — passes the renderer's through.

- [ ] **Step 1: Write the failing tests**:
  - `editor-view`: for a 10×16 board on a 400×800 canvas at zoom 1, `toScreen([0,0])` is the canvas centre; `toScreen([0, 8])` is above `toScreen([0, -8])`; `toBoard(toScreen(p))` returns p within 1e-9 for five points; zoom 2 doubles `unitPx`; the whole board plus margin fits inside the canvas at zoom 1 on 400×800 and on 800×400.
  - `editor-rebuild` (`rebuild time`): building a renderer scene for a valid generated level with 120 objects (walls, zones, pillars spread on a grid) through `Renderer.setLevel` under the existing test GL setup takes under 100 ms after one warm-up build. If the existing tests cannot construct a `Renderer` without WebGL, put this check in Task 6's e2e instead (`window.__tilt` timing around `showEditor`) and ledger the move.
- [ ] **Step 2: Run** `npx vitest run tests/editor-view.test.ts tests/editor-rebuild.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `editorView.ts`, then the renderer and game methods above.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(editor): top-down editor view of the board`.

### Task 5: Route, entry and the editor screen with the board overlay

**Files:**
- Create: `src/ui/editor/Editor.tsx`, `src/ui/editor/Overlay.tsx`, `src/ui/editor/editor.css`
- Modify: `src/ui/router.ts`, `src/ui/App.tsx`, `src/ui/screens/Menu.tsx`, `src/ui/Icon.tsx`, `src/i18n/strings.ts`
- Test: `tests/router.test.ts`, `e2e/sandbox.spec.ts`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces:
  - Route `{ name: 'editor'; id: string }` ↔ `#/sandbox/<id>`; `resolveRoute`: in the lab → MENU; `ancestors` → `[MENU]` (9b adds the list in between).
  - `Menu` prop `onSandbox?: () => void` (button "Sandbox"/"Sandbox", icon `pencil`), passed by App only when `?sandbox` is in the address and not in the lab.
  - `Editor` props `{ game: Game; onBack: () => void }`; it keeps `level`, `history`, `selected: Ref | null`, `tool: Tool | null`, `snap: boolean`, `view: EditorView` in signals; every committed edit goes `history.push` → `saveDraft` → `game.showEditor`.
  - Overlay (SVG over the canvas, `data-ui`): grid dots every 1 unit (0.5 at zoom ≥ 2), selection outline, handles (44 px touch circles), and during a drag the outline of the dragged item at its new place.
  - Top bar: back, title (level name), issue count `⚠ n` (hidden at 0), undo, redo. No "Dene" in 9a.
- Behaviour: tool armed + tap on board → `place` at the snapped point, select it, disarm; tap on item → select; tap on empty → deselect; drag a selected item → outline follows, `moveTo` on `dragEnd`; drag a handle → `dragHandle` on `dragEnd`; pinch → `view` zoom/pan (clamped); desktop wheel → zoom about the pointer; drag on empty → pan.

- [ ] **Step 1: Write the failing tests**:
  - `router.test.ts`: `parseHash('#/sandbox/u-abc12345')` → `{ name: 'editor', id: 'u-abc12345' }`; `routeHash` round-trips; in the lab `resolveRoute` gives MENU; `ancestors` is `[MENU]`.
  - `e2e/sandbox.spec.ts` (phone viewport 390×844, `hasTouch`):
    - `the Sandbox button shows only with ?sandbox`: without it, no "Sandbox" button; with it, the button opens the editor and the canvas shows a board.
    - `tap places and selects, drag moves`: arm "Duvar" via a test hook `window.__tilt.editor.arm('wall')` (the palette arrives in Task 6), tap the board centre → the level (read via `window.__tilt.editor.level()`) has one wall at [0, 0] and it is selected; drag it 2 units right → its `pos` is [2, 0].
    - `the draft survives a reload`: after placing, `page.reload()` → the wall is still there.
- [ ] **Step 2: Run** `npx vitest run tests/router.test.ts` and `npm run build && NODE_PATH=$(npm root -g) npx playwright test e2e/sandbox.spec.ts --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement** route, Menu button, `Editor`, `Overlay`, the `window.__tilt.editor` hook (only `?sandbox`/debug, like the existing debug hooks), CSS.
- [ ] **Step 4: Run** the same commands. Expected: PASS.
- [ ] **Step 5: Commit** `feat(editor): sandbox editor screen with board overlay`.

### Task 6: Palette, properties, level settings and the error list

**Files:**
- Create: `src/ui/editor/Palette.tsx`, `src/ui/editor/Inspector.tsx`, `src/ui/editor/LevelSettings.tsx`, `src/ui/editor/IssueList.tsx`
- Modify: `src/ui/editor/Editor.tsx`, `src/ui/editor/editor.css`, `src/i18n/strings.ts`
- Test: `e2e/sandbox.spec.ts`

**Interfaces:**
- Consumes: Tasks 1–5 (`PALETTE`, `setFields`, `setSettings`, `rotate`, `remove`, `issues`).
- Produces:
  - Palette: bottom drawer on phones (portrait or width < 900 px), side panel otherwise; group tabs in `PALETTE` order, the Parkur group only when `board.floor === 'path'`; each tool a labelled button with `aria-pressed`; dims and disables every tool at `count === 120`.
  - Inspector (shown when something is selected): name of the item, ⟲15° / ⟳15° (absent for path pieces, balls, holes and round items), delete, and only that item's fields: ball colour; hole colour; `material` (wall/block/pillar/ramp/mover: default/rubber/metal; zone: ice/sand/rubber); `height` (block, ramp, hill, with a "çukur/tepe" sign for hill); `periodSec` and `phase` (mover); `speedDeg` with direction (spinner). Numbers are steppers with fixed steps (0.1 for heights, 0.5 s for periods, 10°/s for speeds).
  - Level settings (a sheet from a gear button in the top bar): name, width, depth, max tilt (15–60°, step 5), gravity scale (0.5–1.5, step 0.1), floor Tepsi/Parkur, `minBalls` (only with 2+ balls), snap on/off, "Yeni bölüm" (asks to confirm, then `newDraft` with the current floor).
  - IssueList: opens from `⚠ n`; each row the item's name and the translated `key`; tapping a row selects its `ref` (rows with `ref: null` open the settings).

- [ ] **Step 1: Write the failing tests** in `e2e/sandbox.spec.ts`:
  - `palette places every type`: for each tool in the board floor's palette, select it and tap a free point → `count` grows by one and `validateLevel` of the level (via the hook) has no error caused by an unknown field.
  - `Parkur tools only on a path floor`: no "Yol" button on Tepsi; switching the floor to Parkur in settings shows it and keeps the level valid.
  - `rotate and delete`: select a wall, ⟳15° twice → `rotDeg` 30; delete → no walls; undo → the wall is back with `rotDeg` 30.
  - `undo clears a vanished selection`: place a pillar (selected), undo → no pillar, no selection, no handle in the overlay.
  - `tapping an error selects its item`: move the goal off the board through the hook, open `⚠`, tap the row → the goal is selected.
  - `Yeni bölüm resets after confirming`: with items placed, "Yeni bölüm" → confirm → the level equals a new draft shape (one ball, one goal, no objects).
- [ ] **Step 2: Run** `npm run build && NODE_PATH=$(npm root -g) npx playwright test e2e/sandbox.spec.ts --trace off`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the four components and their wiring.
- [ ] **Step 4: Run** the same command, then `npm test` and the full e2e. Expected: all pass.
- [ ] **Step 5: Commit** `feat(editor): palette, properties, level settings and errors`.

### Task 7: Phone test

- [ ] Push, wait for CI "Test and deploy" success, then send the user the link with `?sandbox` and the checklist from spec §8 (9a, a–e). Their feedback may change only `EDITOR`, the defaults table, steppers' steps, handle sizes and editor CSS; run `npm test` after each change and commit `tune: sandbox editor from device test`.

## Final checks

- `npm test` → all pass; `npm run build` → no errors; full e2e → all pass.
- `grep -rn "fetch(\|sendBeacon\|XMLHttpRequest" src/game/editor src/ui/editor` → no output.
