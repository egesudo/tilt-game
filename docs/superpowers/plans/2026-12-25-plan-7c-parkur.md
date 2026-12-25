# Plan 7c — Parkur Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 4th world "Parkur": 10 one-screen levels on a floating, wall-less wooden path; a ball that leaves the path falls by gravity and fails the level like a trap.

**Architecture:** A new board kind (`board.floor: 'path'`) whose only floor is axis-aligned `path` pieces. Physics builds a box per piece and no tray. The simulation fails a ball that drops below the path. The renderer draws each piece as a wooden beam with a felt top cut for its holes. Everything else (holes, checkpoints, stars, ghosts, bot, places, Sade) is reused unchanged.

**Tech Stack:** TypeScript, three 0.188, Rapier, Preact, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-path-challenge-design.md`

## Global Constraints

- Never any analytics; no backend; push straight to `main`, no pull request.
- Hyper-casual: no time limits. A fall behaves exactly like a trap: `levelFailed`, the same failed panel with one-tap retry, and it counts toward the "show me how" offer.
- `schemaVersion` stays 1. `floor` is optional, default `'board'`. The 30 existing levels, their solutions and saves must not change.
- Don't copy the cited game: no name, blue blocks, gems, auto-running ball, falling tiles or its tracks.
- Values:
  - `CONFIG.path = { thickness: 0.6, fallDepth: 1.5, minWidth: 1.0 }`;
  - path width from about 2.4 down to 1.0;
  - board footprint width 8–12, depth 12–18;
  - `maxTiltDeg` 25–35 on path levels, chosen by bot measurement.
- Copy:
  - world name `'world.name.4'`: TR "Parkur", EN "Path";
  - level names and hints in TR/EN.
- World 4 is open from the start, and its levels open in order. Its stars count toward the total and the place locks.

## Review Focus

1. A ball rolling across the seam where two path pieces touch should not hop, stick or slow down. The test is in Task 2.
2. A fall, then retry, then a win must work. The restarted level should have the ball back on the path, no leftover removed body and a running clock. The test is in Task 2.
3. On a multi-ball path level with `minBalls` below the ball count, losing one ball off the edge should not fail the level, but losing too many should. The test is in Task 2.
4. A ball that falls in the same step another ball sinks into a goal: the fall wins, as a trap does. The test is in Task 2.
5. A paused game or a backgrounded tab mid-fall should not restart the level or fail it twice, and the failure count should rise by exactly one. The test is in Task 4, e2e.

---

### Task 1: Path in the level schema and its validation

**Files:**
- Modify: `src/game/level/schema.ts`
- Modify: `src/game/level/validate.ts`
- Modify: `src/game/config.ts`
- Create: `src/game/level/path.ts`
- Test: `tests/path-level.test.ts`

**Interfaces:**
- Produces:
  - `BoardSpec.floor?: 'board' | 'path'`.
  - `PathObject { id: string; type: 'path'; pos: Vec2; size: Vec2 }`, axis-aligned with no `rotDeg`, added to `LevelObject` and `OBJECT_TYPES`.
  - `isPathBoard(level: LevelData): boolean`.
  - `pathPieces(level: LevelData): PathObject[]`.
  - `pieceAt(level: LevelData, x: number, y: number, r?: number): PathObject | null`: the piece that holds the whole circle, in level coordinates (y is the level's second axis, as in `pos`).
  - `CONFIG.path`.

- [ ] **Step 1: Write the failing tests** in `tests/path-level.test.ts`. The fixture is a small path level (two touching pieces, a ball, a goal hole on the second piece). Tests:
  - `'a path level validates'`
  - `'a hole that hangs over the edge is rejected'`: hole circle not fully inside one piece. The error path is `holes[0].pos`.
  - `'a ball start off the path is rejected'`: `balls[0].pos`.
  - `'a checkpoint or obstacle off the path is rejected'`.
  - `'overlapping pieces are rejected, touching ones are fine'`.
  - `'a piece narrower than 1.0 is rejected'`.
  - `'hills are not allowed on a path board'`.
  - `'a path piece on a normal board is rejected'`.
  - `'a path board needs at least one piece'`.
  - `'old levels still validate'`: every file in `WORLDS` and `LAB` is still `ok`.
- [ ] **Step 2: Run** `npx vitest run tests/path-level.test.ts`. Expected: FAIL (the `path` type is unknown).
- [ ] **Step 3: Implement** the schema fields and `path.ts` helpers.
  - Validation errors use the existing `{ path, message }` form.
  - The overlap check uses open-interval intersection (touching edges do not overlap).
  - A ball's circle uses `CONFIG.ballRadius`; checkpoints use their `radius`; other objects use their centre.
- [ ] **Step 4: Run** `npm test`. Expected: PASS, with all old tests green.
- [ ] **Step 5: Commit** `feat: path pieces in the level schema`.

### Task 2: A floating path in physics, and the fall rule

**Files:**
- Modify: `src/game/physics/world.ts`
- Modify: `src/game/sim/simulation.ts`
- Modify: `src/game/feel/reactions.ts`
- Modify: `src/game/audio/sfx.ts`
- Test: `tests/path-sim.test.ts`

**Interfaces:**
- Consumes: Task 1 `isPathBoard`, `pathPieces`, `CONFIG.path`.
- Produces:
  - `SimEvent` gains `{ type: 'ballFell'; ballId: string }`.
  - `levelFailed.reason` becomes `'trap' | 'fall'`.
  - The ball state gains `fell: boolean`, readable wherever `captured` is read today.
  - Feel cue kind `'fall'`.

- [ ] **Step 1: Write the failing tests** in `tests/path-sim.test.ts`, using the Task 1 fixture:
  - `'a path board has no tray: a ball pushed off the side falls'`: tilt sideways, step about 2 s. Expect events `ballFell` and then `levelFailed` with `reason: 'fall'`. State is `'failed'`.
  - `'a ball on the path does not fall'`: no tilt for 3 s; state stays `'playing'`.
  - `'rolling across a seam does not hop'`: roll the ball along the axis across the touching edge of the two pieces. Max |vel.y| < 0.3, and the speed after the seam is at least 0.9× the speed before.
  - `'fall, retry, then win'` (Review Focus 2): fall, `restart()`, then tilt to the goal. The level is won with `moves` counted from the restart.
  - `'one fall is allowed when minBalls says so'` (Review Focus 3): two balls with `minBalls: 1`. One falls and the state stays `'playing'`; the other wins. A second fixture where both fall gives `'failed'`.
  - `'a fall outranks a goal in the same step'` (Review Focus 4).
  - `'old boards keep their walls'`: `w1-01` still restarts nothing when held at full tilt for 5 s.
  - `'a fall plays its own cue and buzz'`: `reactions` maps `ballFell` to cue `'fall'` and haptic `[60, 40, 60]`.
- [ ] **Step 2: Run** `npx vitest run tests/path-sim.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **`world.ts`:** on a path board, build no floor slab and no walls. Keep the glass lid. Make one static box per piece, `tag 'floor'`, top at y = 0, half-height `thickness/2`.
  - **Seams:** if the seam test fails, use the same `FIX_INTERNAL_EDGES`-style remedy that Rapier offers for this case, or merge pieces that share a full edge into one collider. Ledger it as a ruling.
  - **`simulation.ts`:**
    - When a non-captured ball's y < −`CONFIG.path.fallDepth`, remove its body, set `fell`, and push `ballFell`.
    - Fallen balls count with `inTrap` in `evaluateGoal`.
    - `levelFailed.reason` is `'fall'` when any ball fell this run, otherwise `'trap'`.
    - `anyBallOutside()` is skipped on path boards.
    - `restart()` clears `fell`.
  - **`sfx.ts`:** case `'fall'` is a descending sine whoosh, 520 → 140 Hz over 0.35 s, at the trap voice's gain × 0.8.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: a floating path in physics — off the edge, the ball falls`.

### Task 3: World 4 "Parkur", open from the start

**Files:**
- Modify: `src/game/rules/unlock.ts`
- Modify: `src/levels/index.ts`
- Modify: `src/i18n/strings.ts`
- Create: `src/levels/w4-01.json` … `w4-10.json` (first drafts: valid, solvable by hand, widths from 2.4 down to 1.0)
- Test: `tests/unlock.test.ts` (add), `tests/levels.test.ts` (add), `e2e/path.spec.ts` (create)

**Interfaces:**
- Consumes: Task 1 schema.
- Produces:
  - `World.id: 'w1' | 'w2' | 'w3' | 'w4'`;
  - `World.open?: true`;
  - `isWorldUnlocked` returns true for an `open` world;
  - `WORLD4` and `WORLDS[3] = { id: 'w4', levels: WORLD4, open: true }`.

- [ ] **Step 1: Write the failing tests:**
  - `'world 4 is open on a fresh save, its levels in order'`: `isWorldUnlocked(WORLDS, 3, empty)` is true, `isLevelUnlocked(…, 3, 1, empty)` is false, and it becomes true after finishing `w4-01`.
  - `'world 4 has ten path levels'`: every `w4-*` is a path board and validates.
  - `'path stars count toward the total and place locks'`: progress with 15 stars, all from w4, gives `unlockedPlaces` including `'mountain'`.
  - `'Next from 3-10 leads into Parkur'`: the next entry after `w3-10` is `w4-01` and is not locked.
  - e2e `'the world list shows Parkur open'`: four cards, the 4th named "Parkur" and not `aria-disabled`, and tapping it shows 10 tiles with the first open.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement** the unlock change, the world entry, the strings, and the ten draft levels.
  - Shape: zigzag staircases of touching pieces from the ball at the bottom to the goal at the top.
  - Peaks (`w4-05`, `w4-10`) add trap holes and the narrowest bridges. The breather (`w4-06`) is wider.
- [ ] **Step 4: Run** `npm test`, build, e2e `path` and `smoke`. Expected: PASS. (Until Task 4 the path levels still draw the old tray; physics is already floating.)
- [ ] **Step 5: Commit** `feat: world 4 "Parkur" — ten path levels, open from the start`.

### Task 4: Drawing the path

**Files:**
- Modify: `src/game/engine/renderer.ts`
- Modify: `src/game/objects/board.ts`
- Create: `src/game/objects/path.ts`
- Test: `tests/path-view.test.ts`
- Test: `e2e/path.spec.ts` (add)

**Interfaces:**
- Consumes: Task 1 helpers, Task 2 `fell`, Task 3 level `w4-01`.
- Produces: `createPathView(piece: PathObject, holes: readonly HoleSpec[], mats: Materials): THREE.Group`. It holds a wooden beam (rounded box, `mats.wood`, height `CONFIG.path.thickness`, top at y = 0) and a felt top built with `flatWithHoles` (exported from `board.ts`) over the piece's own rectangle, cut only for the holes inside that piece.

- [ ] **Step 1: Write the failing tests:**
  - `tests/path-view.test.ts`:
    - `'a piece is a beam with a felt top cut for its own holes'`: the felt geometry's triangle area equals piece area minus πr² per hole inside it (±1%), and holes on other pieces are not cut.
    - `'the beam top sits at y = 0'`.
  - `e2e/path.spec.ts` (add), on `#/level/w4-01`:
    - `'a path level draws no tray'`: debug `renderer.boardParts()` returns no `rim` and no `tray`, and one `path` per piece.
    - `'falling off shows the fall, then the failed panel'`: tilt off, see the ball's y go below 0 within 1 s, the failed overlay is visible, and Retry puts the ball back.
    - `'pausing mid-fall fails once'` (Review Focus 5): pause when the ball's y < −0.3, wait 2 s, resume. The failed panel shows once, and `localStorage` failure count +1.
- [ ] **Step 2: Run** the unit test and `npm run build && NODE_PATH=$(npm root -g) npx playwright test e2e/path.spec.ts --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Renderer `setLevel`:** on a path board, skip the tray floor and rim, and add `createPathView` per piece.
  - **Debug:** add `boardParts(): string[]`.
  - **Fallen ball:** keep drawing it at its sim position while falling, and hide it once `fell`.
  - **Shadows:** the beams cast and receive them. On Sade the ground plane catches them.
  - **Look:** screenshot check on a phone in sky, mountain, space and Sade. The path must read clearly against each.
- [ ] **Step 4: Run** `npm test`, build, `e2e/path.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: the path drawn as wooden beams with felt tops`.

### Task 5: Bot-measured difficulty and solutions

**Files:**
- Modify: `src/levels/w4-*.json`, `solver/starts.json`, `src/levels/solutions.json`
- Test: `tests/curve.test.ts` (existing tests now cover world 4)

**Interfaces:**
- Consumes: the existing tools:
  - `LEVELS=w4-01,… npx vitest run --config solver/vitest.config.ts solver/design.run.ts`;
  - `npm run solve` (writes `solutions.json`);
  - `curveProblems`, `roleOf` (world index 3: 4-1 breather, 4-5 and 4-10 peaks, 4-6 breather).

- [ ] **Step 1: Run** `npm test`. Expected: FAIL in `curve.test.ts`, because w4 has no stored solution or tolerance.
- [ ] **Step 2: Tune** each level with the design loop until it is solved and its tolerance sits in its role's band (breather ≥ 0.6, normal ≥ 0.35, peak 0.1–0.35).
  - Tune only the pieces, widths, holes and `maxTiltDeg` (25–35). Set `par` by the bot rule.
  - Ledger every level's measured tolerance.
- [ ] **Step 3: Run** `npm run solve`, then `npm test`. Expected: PASS. The 30 old solutions are unchanged: `git diff src/levels/solutions.json` shows only `w4-*` keys added.
- [ ] **Step 4: Run** build and the full e2e suite. Expected: all pass, and the menu demo plays w4 levels without errors.
- [ ] **Step 5: Commit** `feat: Parkur levels measured by the bot, with solution ghosts`.

### Task 6: Phone test and tuning

No code step; feedback changes only values and assets.

- [ ] **Step 1:** Full e2e: `npm run build && NODE_PATH=$(npm root -g) npx playwright test --trace off`. Expected: all pass.
- [ ] **Step 2:** Push, CI green, and check the live site.
- [ ] **Step 3:** Send the user the phone test (spec §8 a–e).
- [ ] **Step 4:** Feedback may change only:
  - `CONFIG.path`;
  - the w4 level JSON (pieces, widths, holes, `maxTiltDeg`, `par`);
  - the fall sound's values.

  Run `npm test` and the solver for any changed level. Commit `tune: Parkur from device test`.
