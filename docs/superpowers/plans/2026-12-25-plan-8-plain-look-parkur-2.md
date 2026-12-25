# Plan 8 — Plain look and Parkur 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the places, give each level a plain backdrop colour (Parkur always cream) and each Parkur level its own path colour with a soft change, then add world 5 "Parkur 2" with ten obstacle levels.

**Architecture:**
- A pure `levelLook(levelId)` gives each level its backdrop colour and its path colour.
- A small `LookFader` eases from the shown look to the next one. The renderer reads it every frame; the play screen's CSS reads its backdrop.
- Parkur 2 reuses the engine's existing obstacles. It adds stricter path validation, side walls under the path's edges and a "wait" step for the closed-loop pilot.

**Tech Stack:** TypeScript, three 0.188, Rapier, Preact, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-plain-look-and-parkur-2-design.md`

## Global Constraints

- Never any analytics; no backend. Push straight to `main`, no pull request.
- Hyper-casual:
  - no time limits;
  - a trap or a fall gives the failed panel with one-tap "Tekrar";
  - stars are cosmetic (after this plan they unlock nothing).
- Reduced motion: if the "hareketi azalt" setting is on **or** the OS asks for reduced motion (`prefersReducedMotion()` in `src/game/look/motion.ts`), every colour change is instant.
- Colours:
  - Parkur worlds (w4, w5) and the lab: backdrop is cream `PALETTE.bg` (#F4F1EA).
  - Worlds 1–3: 10 light, low-saturation pastels, picked by `(worldIndex * 3 + levelIndex) mod 10`.
  - Every backdrop gives ≥ 4.5:1 contrast with `--text` #1F2328.
  - Path colours: 20 hues, 4-1 → 5-10, with neighbouring hues for consecutive levels. They are mid saturation and mid lightness, readable on cream.
- Timing:
  - backdrop change about 0.4 s;
  - path colour change about 0.8 s, ease-in-out.
  - Only "Sonraki" fades. "Tekrar" and opening a level from the list do not fade.
  - Menus, the world and level lists, settings and the menu demo stay cream.
- Path look:
  - flat, untextured matte top in the level's path colour;
  - beam sides the same colour about 25 % darker;
  - holes stay dark.
- World 5:
  - `{ id: 'w5', levels: WORLD5 }`, levels `w5-01 … w5-10`;
  - name `'world.name.5'`: "Parkur 2" / "Path II";
  - opens when world 4 is finished (the default rule, no `open` flag).
- Bands (unchanged):
  - breather ≥ 0.6, ≤ 10 s;
  - normal ≥ 0.35, ≤ 12 s;
  - peak 0.1–0.35, ≤ 18 s;
  - tilt 25–35°.
- Old data:
  - world 1–3 and lab solutions stay byte-identical;
  - w4 level files do not change;
  - w4 is re-solved with `ONLY=w4-` only because of the side walls, and must stay in its bands.
- Don't copy the cited game: no name, palette, gems, auto-running ball, falling tiles or its tracks.

## Review Focus

1. The menu demo plays world 1–3 levels behind the menu, and the menu must stay cream. Going back from a pastel level to the menu must not leave the pastel (or a fade of it) behind the menu. Test in Task 3.
2. Coming back from settings or a pause keeps the paused run (`resumeRef` in `App.tsx`). It must not restart the fade or flash another colour. Test in Task 3.
3. "Sonraki" across worlds: 3-10 → 4-1 fades the backdrop to cream and shows the path in its own colour, because there is no earlier path colour to fade from. 4-10 → 5-1 fades the path colour. Test in Task 2 (fader rule) and Task 3 (e2e).
4. An old save with `tilt.place.v1` set to a place, or to `'plain'`, must open fine, and the key must be removed. Test in Task 1.
5. "Show me how" (the in-level autopilot) keeps the level's own colours. Only the menu demo is cream. Test in Task 3.

---

### Task 1: Remove the places

**Files:**
- Delete:
  - `src/game/places/` (all);
  - `src/game/engine/placeLoader.ts`, `backplate.ts`, `lifeHost.ts`;
  - `src/game/audio/ambience.ts`;
  - `src/game/store/place.ts`;
  - `src/ui/screens/PlacePicker.tsx`;
  - `public/assets/places/`;
  - place-only tests: `tests/places.test.ts`, `place-loader.test.ts`, `plate.test.ts`, `backplate.test.ts`, `life.test.ts`, `life-host.test.ts`, `ambience.test.ts`;
  - place-only e2e: `e2e/places.spec.ts`, `e2e/life.spec.ts`, `e2e/measure-views.spec.ts` if it only measures plate views.
- Modify:
  - `src/game/engine/renderer.ts`: drop plates, life, place textures and env, `setPlace`, `showFlat`'s place branches, and their debug methods. The flat look is the only look.
  - `src/game/game.ts`, `src/game/audio/engine.ts`, `src/game/feel/director.ts`: no ambience, no `setPlace`.
  - `src/game/look/assets.ts`: drop place entries only.
  - `src/ui/App.tsx`, `src/ui/screens/Menu.tsx`: no picker, no "Mekân" button, no place toast.
  - `src/game/rules/unlock.ts`: comment.
  - `src/i18n/strings.ts`: drop `place.*`.
  - `scripts/fetch-assets.mjs`: drop the places, thumbs and stars jobs.
  - `e2e/look.spec.ts`: keep its non-place checks, drop place ones.
- Create: `src/game/store/legacy.ts`.
- Test: `tests/no-places.test.ts`, `e2e/shell.spec.ts` (add).

**Interfaces:**
- Produces: `clearLegacyPlace(storage: Storage): void`, which removes `tilt.place.v1`. App calls it once at start.

- [ ] **Step 1: Write the failing tests** in `tests/no-places.test.ts`:
  - `'no place code or assets remain'`:
    - `existsSync('src/game/places')` and `existsSync('public/assets/places')` are false;
    - no file under `src/` contains `from './places` or `ambience` (scan with `readdirSync` recursively);
    - `Object.keys(STRINGS.tr)` has no key starting `place.`.
  - `'an old saved place is removed'`: for each of `'"mountain"'`, `'"plain"'` and `'not json'`, put it in a fake Storage, call `clearLegacyPlace`, and check `getItem('tilt.place.v1') === null`.
  - e2e `'the menu has no place button'`: the menu shows "Oyna" and no button named "Mekân". After `page.goto('./')` with `tilt.place.v1 = '"space"'` set by an init script, the page loads, and `localStorage.getItem('tilt.place.v1')` is null.
- [ ] **Step 2: Run** `npx vitest run tests/no-places.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Delete and modify as listed. Then grep for leftovers: `grep -rn "place\|Place\|plate\|ambience\|life" src --include=*.ts --include=*.tsx`. Every hit left must be unrelated (for example "replace", "placeBalls").
- [ ] **Step 4: Run** `npm test`, build, then the full e2e suite. Expected: PASS. The memory e2e (GPU resources flat across loads) still passes, and the built `dist/` holds no `assets/places`.
- [ ] **Step 5: Commit** `feat: places removed — the game is always plain`.

### Task 2: Level colours and the fader

**Files:**
- Create:
  - `src/game/look/levelLook.ts`;
  - `src/game/look/fader.ts`.
- Test: `tests/level-look.test.ts`, `tests/fader.test.ts`.

**Interfaces:**
- Produces:
  - `levelLook(levelId: string): { bg: string; path: string | null }`:
    - `bg` is a `#rrggbb` backdrop;
    - `path` is the level's path colour on w4/w5 and `null` elsewhere;
    - ids are parsed as `/^w(\d)-(\d\d)$/`; anything else (lab, unknown) gives cream and `path: null`.
  - `BACKDROPS: readonly string[]` (10) and `PATHS: readonly string[]` (20, index `(world − 4) * 10 + levelIndex`).
  - `contrastRatio(a: string, b: string): number` (WCAG relative luminance).
  - `class LookFader`:
    - `show(look: { bg: string; path: string | null }, fade: boolean, now: number): void`;
    - `at(now: number): { bg: string; path: string | null; moving: boolean }`.
  - Fader rules:
    - `fade` false, or reduced motion: jump.
    - Backdrop: ~400 ms.
    - Path: ~800 ms, ease-in-out. A path fades only when both the old and the new look have a path; otherwise the new path shows at once.

- [ ] **Step 1: Write the failing tests:**
  - `level-look.test.ts`:
    - `'Parkur and the lab are cream'`: `levelLook('w4-03').bg` and `levelLook('w5-10').bg` and `levelLook('lab-02').bg` are `'#F4F1EA'` (case-insensitive).
    - `'worlds 1–3 change colour from level to level'`: for w1–w3, consecutive levels differ, and the colour equals `BACKDROPS[(w * 3 + i) % 10]`.
    - `'every backdrop reads with the text colour'`: `contrastRatio(c, '#1F2328') >= 4.5` for all `BACKDROPS`.
    - `'backdrops are distinct'`: no two `BACKDROPS` are equal, and each pair differs by ≥ 12 in some RGB channel.
    - `'every Parkur level has its own path colour'`: the 20 w4/w5 ids give 20 distinct `path` values, w1–w3 give `null`.
    - `'path colours walk the colour wheel in small steps'`: the hue difference between consecutive `PATHS` is ≤ 30°.
    - `'path colours read on cream'`: `contrastRatio(p, '#F4F1EA') >= 1.8`, and HSL saturation and lightness lie in 0.35–0.75.
  - `fader.test.ts`:
    - `'no fade jumps'`: after `show(B, false, 0)`, `at(0)` equals B.
    - `'next fades the backdrop over about 0.4 s'`: from A to B at t = 0, `at(200).bg` is strictly between A and B (per channel), `at(450).bg === B.bg`, and `moving` is false by 900.
    - `'a path fades only from a path'`: `{bg, path: null}` → `{bg, path: P}` gives `at(0).path === P`; `P1` → `P2` gives `at(400).path` strictly between, and `at(850).path === P2`.
    - `'reduced motion jumps'`: with `setReducedEffects(true)`, `show(B, true, 0)` gives `at(0)` equal to B. Reset afterwards.
- [ ] **Step 2: Run** `npx vitest run tests/level-look.test.ts tests/fader.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement.**
  - Pick the 10 pastels and 20 path hues by the rules (spec §5.2, §5.3).
  - Interpolate in linear RGB through `THREE.Color.lerpColors`, or a plain sRGB lerp; either passes.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `npm test`.
- [ ] **Step 5: Commit** `feat: a backdrop colour per level and a path colour per Parkur level`.

### Task 3: Showing the look — renderer, path material, play screen

**Files:**
- Modify:
  - `src/game/objects/materials.ts`: add `pathTop` and `pathSide`, shared `MeshStandardMaterial`s with roughness 0.9, metalness 0, no map.
  - `src/game/objects/path.ts`: the beam uses `mats.pathSide`, the top uses `mats.pathTop`, with no `grainUV` on the top.
  - `src/game/engine/renderer.ts`:
    - `setLook(look: { bg: string; path: string | null }, fade: boolean): void` feeds a `LookFader`;
    - every frame, `scene.background`, `pathTop.color` and `pathSide.color` (path × 0.75) come from `fader.at(now)`;
    - while `moving`, the frame loop must keep drawing even when the board is idle (request frames until `moving` is false).
  - `src/game/replay/autopilot.ts`: `LoadOptions` gains `menu?: boolean` (the menu demo: cream look) and `fade?: boolean`.
  - `src/game/game.ts`:
    - `loadLevel` calls `renderer.setLook(opts.menu ? CREAM_LOOK : levelLook(level.id), !!opts.fade)`;
    - add `get look(): { bg: string; path: string | null }` (the target look) and `debugLook(): { bg: string; path: string | null; moving: boolean }`.
  - `src/ui/demo.ts`: the demo loads with `menu: true`.
  - `src/ui/App.tsx`:
    - "Sonraki" sets a `fadeNextRef` so the next `loadLevel` passes `fade: true`;
    - the play screen root gets `style={{ '--play-bg': game.look.bg }}`;
    - a kept paused run does not call `loadLevel`, so it does not fade.
  - `src/ui/tokens.css`: `.play-area { background: var(--play-bg, var(--bg)); transition: background-color .4s ease; }`, with the transition off under `prefers-reduced-motion` and under the reduced-effects class if the app has one (`grep -n "reduced" src/ui/*.css`).
- Test: `e2e/look-colours.spec.ts` (create), `tests/path-view.test.ts` (update).

- [ ] **Step 1: Write the failing tests:**
  - `path-view.test.ts`: update `'a piece is a beam with a felt top cut for its own holes'` so that the top's material is `mats.pathTop` and the beam's is `mats.pathSide`.
  - e2e `look-colours.spec.ts`, using `?debug`:
    - `'each level has its own backdrop; the menu stays cream'`:
      - `#/level/w1-01` (open on a fresh save): `debugLook().bg` equals `levelLook('w1-01').bg`, and the computed background of `.play-area` matches it;
      - win, then "Sonraki": `debugLook().bg` becomes `levelLook('w1-02').bg` within 1 s;
      - go back to the menu: the menu's computed background is `rgb(244, 241, 234)`;
      - wait 3 s with the demo running behind the menu: `debugLook().bg` stays cream (Review Focus 1).
    - `'pause and settings keep the colour'`: on w1-02, open pause, then settings, then back. `debugLook()` equals the earlier value and `moving` is false (Review Focus 2).
    - `'Sonraki fades the path colour, Tekrar does not'`: using `?debug&level=w4-01`, then "Sonraki" through a seeded win:
      - drive the win on w4-01 with its stored solution through the `__tilt` debug handle (the way `e2e/path.spec.ts` drives balls), then tap "Sonraki"; no new debug hook.
      - Expect `debugLook().moving` to be true right after the load, with two samples 150 ms apart showing different `path` values, and `path === levelLook('w4-02').path` within 1.2 s.
      - After "Tekrar", `moving` is false at once.
    - `'show me how keeps the level colour'`: on w1-03 after enough failures to offer "show me how", start it. `debugLook().bg === levelLook('w1-03').bg` (Review Focus 5).
    - `'3-10 to 4-1 goes to cream and shows the path at once'`: with seeded progress, open `w3-10`, win via its solution, tap "Sonraki". `debugLook().bg` ends cream, and `path` equals `levelLook('w4-01').path` at the first sample (Review Focus 3).
- [ ] **Step 2: Run** `npx vitest run tests/path-view.test.ts` and `npm run build && NODE_PATH=$(npm root -g) npx playwright test e2e/look-colours.spec.ts --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement** as listed.
- [ ] **Step 4: Run** `npm test`, build, `e2e/look-colours.spec.ts`, `e2e/path.spec.ts`, `e2e/smoke.spec.ts`. Expected: PASS.
- [ ] **Step 5: Look check.** Take phone screenshots (Pixel 7, `deviceScaleFactor` 1) of w1-01, w2-05, w3-09, w4-03 and w4-08. The tray reads on every pastel, and the path reads on cream. Ledger what you saw.
- [ ] **Step 6: Commit** `feat: plain colours per level, path colours that change softly`.

### Task 4: Stricter path validation and side walls

**Files:**
- Modify:
  - `src/game/level/validate.ts` (spec §6.3);
  - `src/game/physics/world.ts`: `addPathFloor` also adds side walls (spec §6.4).
  - `src/levels/solutions.json`: re-solve w4 if needed.
- Test: `tests/path-level.test.ts` (add), `tests/path-sim.test.ts` (add).

**Interfaces:**
- Consumes: `pieceHolds` and the `onPath` list in `validate.ts`.
- Produces: `onPathArea(pieces, rect: { pos: Vec2; size: Vec2; rotDeg: number }): boolean`. It is true when the rect's corners and its edge points every 0.25 lie on the union of pieces. It is exported from `src/game/level/path.ts`.

- [ ] **Step 1: Write the failing tests** in `path-level.test.ts`, on the path fixture:
  - `'a zone or booster must lie wholly on the path'`: an ice zone `[0,-3]` size `[1.8,1]` is ok; size `[2.4,1]` gives an error on `objects[n].pos`; the same for a booster.
  - `'a zone may span two touching pieces'`: an ice zone centred on the seam at y = 0, size `[1.5,1.5]`, is ok.
  - `'a mover's whole sweep must be on the path'`: a mover `from [0,-4]` `to [0,2]` size `[1,0.5]` is ok; `to [2,2]` gives an error on `objects[n].to`.
  - `'a bumper or wall footprint must be on the path'`: a bumper at `[0.9,-3]` radius 0.4 gives an error; at `[0,-3]` it is ok.
  - `'a spinner needs only its hub on the path'`: a spinner at `[0,-3]` length 3 is ok (its arm sweeps over the void).
  - `'pieces touching only at a corner are rejected'`: add `{pos:[2,-7], size:[2,2]}`, which touches p1's corner at (1,−6) only; it gives an error.
- [ ] **Step 2: Write the failing test** in `path-sim.test.ts`: `'a fast ball dropping into a gap does not pass through the next beam'`.
  - Use two pieces 1.0 apart: `[0,-3] [2,6]` and `[0,4.5] [2,7]`. Give the ball an initial speed of 5 u/s toward the gap with `setBallVelocity(id, v)` (`src/game/physics/world.ts`).
  - While the ball's centre is within the far piece's x/z footprint, `y > −0.3 − CONFIG.ballRadius` must hold, or the ball must be under the gap (it falls in, it does not slide through the wood).
  - Also: 7c's `'rolling across a seam does not hop'` stays green.
- [ ] **Step 3: Run** `npx vitest run tests/path-level.test.ts tests/path-sim.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 4: Implement:**
  - The validation rules: `onPathArea` for zone, booster, wall, block and ramp footprints (corners from the existing `corners()` helper), and for mover `from` and `to`. Bumper and pillar use their circle (centre ± radius on x and y). Spinner: hub only.
  - Corner-only contact: two pieces with zero gap and zero shared edge length are an error.
  - Side walls: for every outer edge segment of the welded grid (a cell edge with a path cell on one side only), add a static box. It is 0.05 thick, spans y −`CONFIG.path.thickness` … −0.02, and is tagged `'wall'`.
- [ ] **Step 5: Run** the tests. Expected: PASS. Then run `ONLY=w4- npm run solve -- solver/solve.run.ts`.
  - Expected: w4 tolerances stay in band, the w4 level files are unchanged, and the world 1–3 and lab solutions are identical (diff parsed JSON as in Plan 7c).
  - If a band breaks, lower the side wall's top (−0.02 → −0.06) and re-run. Ledger the outcome.
- [ ] **Step 6: Run** `npm test`. Expected: PASS. **Commit** `feat: path obstacles must stand on the path; side walls under its edges`.

### Task 5: The pilot waits for moving obstacles

**Files:**
- Modify:
  - `solver/pilot.ts`;
  - `solver/paths.json` (schema only).
- Test: `tests/pilot.test.ts` (create; the solver config is not in `npm test`, so this test lives in `tests/` and imports `solver/pilot.ts`).

**Interfaces:**
- Produces:
  - route entries may be `[x, y]` or `{ at: [x, y], until: { object: string; clear: [x, y]; radius: number } }`;
  - the pilot holds the ball at `at` (steering to it) until the named mover or spinner is farther than `radius` from `clear`, using `sim.objectStates()`, and then goes on;
  - `PathPlan.route: RouteStep[]`, with `type RouteStep = [number, number] | WaitStep`.

- [ ] **Step 1: Write the failing test** `'the pilot waits for a mover to pass'`:
  - Fixture: a straight 2-wide strip; a mover at `from [-0.5, 0]` `to [0.5, 0]`, size `[1, 0.6]`, crossing the strip with period 2 s (use the schema's mover fields).
  - The plain route `[[0,-5],[0,5]]` (goal at `[0,4.5]`) fails at least one `STYLES` entry that the wait route `[[0,-5], {at:[0,-1.6], until:{object:'m1', clear:[0,0], radius:1.2}}, [0,5]]` wins.
  - The wait route wins with the `fast` style.
- [ ] **Step 2: Run** `npx vitest run tests/pilot.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** The noisy human model applies `HUMAN.delayMs` to what it sees of the obstacle as well.
- [ ] **Step 4: Run** it, then `npm test`. Expected: PASS. Re-solving w4 (`ONLY=w4-`) is unchanged.
- [ ] **Step 5: Commit** `feat: the Parkur pilot can wait for moving obstacles`.

### Task 6: World 5 "Parkur 2"

**Files:**
- Modify:
  - `src/levels/index.ts`: `WORLD5`, `WORLDS[4]`;
  - `src/game/rules/unlock.ts`: `World.id` adds `'w5'`;
  - `src/i18n/strings.ts`: `world.name.5`;
  - `solver/paths.json`, `src/levels/solutions.json`.
- Create: `src/levels/w5-01.json … w5-10.json`.
- Test: `tests/parkur-world.test.ts` (add), `tests/select.test.ts` (update), `e2e/path.spec.ts` (add).

- [ ] **Step 1: Write the failing tests:**
  - `'world 5 opens when Parkur is finished'`:
    - `isWorldUnlocked(WORLDS, 4, fresh)` is false;
    - with all 10 `w4-*` recorded it is true;
    - its levels open in order.
  - `'world 5 has ten path levels with the planned obstacles'`:
    - ids `w5-01…w5-10`, all path boards that validate, tilt 25–35;
    - each level contains its spec §6.2 obstacle type: 5-1 `checkpoint` (and `goal.checkpoints`); 5-2 zone `ice`; 5-3 zone `sand`; 5-4 `bumper`; 5-5 zone `ice` plus a trap hole; 5-6 `booster`; 5-7 `mover`; 5-8 `spinner`; 5-9 zone `sand` plus `bumper` plus `mover`; 5-10 at least three different obstacle types and a 1.0-wide piece.
  - `select.test.ts`: the world cards list gains `{ world: 5, state: 'locked', stars: 0, maxStars: 30 }`.
  - e2e `'Parkur 2 is locked until Parkur is finished'`:
    - five cards, the 5th named "Parkur 2" with `aria-disabled`;
    - with all w4 levels seeded as done, it opens, showing 10 tiles with the first open.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Design the ten levels.**
  - Draft them on a 10×16 board (8–12 wide, 12–18 deep) with the pieces' route in `solver/paths.json`, using wait steps for 5-7, 5-8, 5-9 and 5-10.
  - Each level gets a TR/EN name and a one-sentence hint that introduces its new obstacle (spec §7).
  - Loop: `LEVELS=w5-01,… npx vitest run --config solver/vitest.config.ts solver/pilot.run.ts` until each level is solved and inside its band and time rule. Tune only pieces, widths, obstacles, holes and tilt.
  - Set `par` from the printed suggestion.
  - Ledger every level's tolerance and bot time.
- [ ] **Step 4: Run** `ONLY=w5- npm run solve -- solver/solve.run.ts`, then `npm test`.
  - Expected: PASS. Only `w5-*` keys are added to `solutions.json`.
- [ ] **Step 5: Run** build, `e2e/path.spec.ts`, then the full e2e suite. Expected: all pass. Play each w5 solution in the browser autopilot as in Plan 7c Task 5: every one wins, with no console errors.
- [ ] **Step 6: Commit** `feat: world 5 "Parkur 2" — ten levels of obstacles on the path`.

### Task 7: Phone test

No code step; feedback changes only colours, level JSON, `CONFIG.path` and fade times.

- [ ] **Step 1:** Push and check CI is green ("Test and deploy").
- [ ] **Step 2:** Send the user the phone test (spec §8 a–e).
- [ ] **Step 3:** Feedback may change only:
  - the palettes in `levelLook.ts`;
  - the fade durations;
  - the w5 level JSON (and its route in `paths.json`).

  Run `npm test` and the solver for any changed level. Commit `tune: plain look and Parkur 2 from device test`.
