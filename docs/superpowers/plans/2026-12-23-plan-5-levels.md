# TILT! Plan 5 — 30 Seviye ve Zorluk Eğrisi — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 27 yeni elle tasarlanmış seviye, bot ile ölçülen tolerans, CI'da denetlenen zorluk eğrisi, dünyalar arası doğru "Sonraki" ve düşen çözümde ilerleyen menü demosu.

**Architecture:**
- `solver/tolerance.ts` (saf, Rapier ile oynatır): çözümü tohumlu hatalarla 50 kez oynatır, kazanma oranını verir.
- `npm run solve` bunu her dünya seviyesi için ölçüp `solutions.json`'a yazar.
- `src/levels/curve.ts`: seviyenin rolü (öğretici, normal, zirve, nefes) ve saklı değerlerden eğri kuralı ihlallerini döndüren saf işlev. `npm test`'teki eğri testi bunu çalıştırır.
- Seviyeler `src/levels/w<n>-<nn>.json`; `src/levels/index.ts` üç dünyayı doldurur.

**Tech Stack:** Plan 1–4b ile aynı. Yeni paket yok.

**Spec:** `docs/superpowers/specs/2026-12-23-levels-design.md`. Ana belge: `2026-12-22-tilt-design.md` §5.5–5.8.

## Global Constraints

- Yeni mekanik, nesne türü ya da fizik değişikliği yok. `src/game/sim/*`, `src/game/physics/*`, `src/game/rules/*` değişmez.
- Ceza kuralı yok: süre sınırı, hamle sınırı, yanlış renkte kayıp yok.
- Masa dikey: `board.width < board.depth`.
- Her seviyenin TR ve EN adı var; adlar birbirinden farklı.
- Tolerans ölçümü:
  - 50 koşu, tohum 1;
  - her anahtar kare ±200 ms kayar (sıra korunur, 0'ın altına inmez);
  - ölçümden önce her geçiş, kazanan zaman penceresinin ortasına taşınır (`centre`);
  - eğim yönü ±8° döner, şiddeti ×0.9–1.1 olur; bu sapma her 250 ms'de yeniden çekilir (ortalaması sıfır titreme); vektör [−1, 1]'e bütün olarak ölçeklenir;
  - tolerans = kazanılan koşu / 50.
- Eğri eşikleri (spec §3):

  | Rol | Tolerans | Bot süresi |
  |---|---|---|
  | öğretici, nefes | ≥ 0.60 | ≤ 10 s |
  | normal | ≥ 0.35 | ≤ 12 s |
  | zirve | 0.10–0.35 | ≤ 18 s |

  Ayrıca:
  - her zirve kendi dünyasının en düşük toleranslı iki seviyesinden biridir;
  - zirveden sonraki seviyenin toleransı en az 0.20 yüksektir.
- Rol kuralı:
  - 1-1, 1-2, 1-3 öğretici;
  - x-5 ve x-10 zirve;
  - x-6, 2-1 ve 3-1 nefes;
  - geri kalanı normal.
- Par: `par.timeSec ≥ suggestPar(...).timeSec` ve `par.moves ≥ suggestPar(...).moves` (1.5× süre, hamle + 1).
- Analitik yok.
- **Yayın:** doğrudan `main`'e itilir, pull request yok. Her commit şu satırlarla biter:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01XnjRuMy9tcf648A4vFLdzF
  ```
- **Token tasarrufu** (kullanıcı isteği): çıktılar `grep`/`tail` ile süzülür, gereksiz okuma yok.

## Review Focus

1. **Cihazda kayan çözüm** (seviye bot için geçer ama gerçek kişi için çok zor): tolerans bunun için var.
   - Test: Task 1, "a tolerance near 1 for the trivial level and below 1 for a narrow one".
2. **Dünya bitince yanlış ızgara:** "Sonraki" 2-1'i açtıktan sonra "Seviyeler" Dünya 2 ızgarasına dönmeli.
   - Test: Task 5 e2e, "next from the last level of a world lands in the next world".
3. **Menü demosunda masadan düşen çözüm** sonsuz döngüye girmemeli.
   - Test: Task 5, "an autoRestart moves the demo on".
4. **Çözümsüz ya da eksik çözümlü seviye** CI'da kırmızı olmalı.
   - Test: Task 1, "every world level has a stored solution with a tolerance".
5. **Rengi ya da kontrol noktası olan çok toplu seviyede** bot çözümü bulamazsa arama çok uzar.
   - Kural: `npm run solve` bir seviyede çözüm bulamazsa onu listeler ve seviye yeniden tasarlanır (eşik gevşetilmez).

---

### Task 1: Tolerans ölçümü ve eğri testi

**Files:**
- Create: `solver/tolerance.ts`, `src/levels/curve.ts`, `tests/curve.test.ts`, `tests/tolerance.test.ts`
- Modify: `src/levels/solutions.ts` (`tolerance?: number`), `solver/solve.run.ts` (every world level + LAB; tolerance for world levels)

**Interfaces:**
- Produces:
  - `perturb(keys: Keyframes, r: () => number): Keyframes`;
  - `measureTolerance(level: LevelData, keys: Keyframes, runs = 50, seed = 1): number`;
  - `type Role = 'tutorial' | 'normal' | 'peak' | 'breather'`;
  - `roleOf(world: number, index: number): Role` (both 0-based);
  - `curveProblems(worlds: World[], sols: Solutions): string[]` (one line per broken rule, naming the level id; a missing entry or tolerance is a problem; the "two lowest" and "+0.20 after a peak" rules apply only when both levels exist).

- [ ] **Step 1: Write the failing tests.**
  - `tests/tolerance.test.ts`:
    - `'perturb is reproducible and bounded'`: same seed → same output; every |x|, |y| ≤ 1; times non-decreasing and ≥ 0; each time within 80 ms of its source.
    - `'a tolerance near 1 for the trivial level and below 1 for a narrow one'`: w1-01 stored keys → ≥ 0.9; w1-03 stored keys → < 1 (runs 20 to keep it quick).
  - `tests/curve.test.ts`:
    - `'roles follow the rule'`: (0,0..2) tutorial, (0,4) peak, (0,5) breather, (1,0) breather, (2,9) peak, (1,3) normal.
    - `'curveProblems flags each broken rule'`, with fake worlds/solutions: a normal at 0.2, a peak at 0.5, a breather at 0.5, a normal over 12 s, a missing tolerance, a peak that is not among the two lowest, a breather only 0.1 above its peak → each yields one line naming its id; a clean set → `[]`.
    - `'the shipped worlds meet the curve'`: `curveProblems(WORLDS, solutions)` is `[]`.
    - `'every world level has a stored solution with a tolerance'`.
    - `'every world level has a par no tighter than the bot rule'`.
- [ ] **Step 2: Run** `npx vitest run tests/tolerance.test.ts tests/curve.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement.** Then run `npm run solve` so w1-01…w1-03 get a tolerance.
  - If a tutorial misses its band, that is a finding for Task 2: ledger it, do not loosen the rule.
- [ ] **Step 4: Run** `npm test`. Expected: all pass. The shipped curve test passes for w1-01…03, or is ledgered and fixed in Task 2.
- [ ] **Step 5: Commit** `feat: bot-measured tolerance and the difficulty curve test`.

### Task 2: Dünya 1 — seviye 1-4…1-10

**Files:** Create `src/levels/w1-04.json` … `w1-10.json`; Modify `src/levels/index.ts`, `src/levels/solutions.json` (via `npm run solve`), `tests/levels.test.ts` (count)

**Interfaces:** Consumes Task 1 (`curveProblems`, solve run).

The ideas follow spec §7, World 1: plain floor, default material.

| Level | Idea | Role |
|---|---|---|
| 1-4 | first trap, wide path | normal |
| 1-5 | S path between traps | peak |
| 1-6 | one short wall, big hole | breather |
| 1-7 | small maze | normal |
| 1-8 | narrow corridor | normal |
| 1-9 | corridor + trap | normal |
| 1-10 | maze, corridor and traps | peak |

- [ ] **Step 1: Write the failing test:** `tests/levels.test.ts` `'world 1 has ten levels'` (ids w1-01…w1-10 in order, all valid, all with TR/EN names). Run it. Expected: FAIL (3 levels).
- [ ] **Step 2: Design the seven JSONs** and add them to `WORLD1`.
- [ ] **Step 3: Run** `npm run solve`. Expected: every level solved.
- [ ] **Step 4: Run** `npx vitest run tests/curve.test.ts`. Expected: no problems for w1.
  - On a problem, change the level (walls, hole sizes, trap positions, maxTiltDeg), re-solve and re-run; never change the thresholds.
  - Then set each `par` from the printed suggestion.
- [ ] **Step 5: Run** `npm test`. Expected: all pass. Commit `feat: world 1 levels 4 to 10` and push.
- [ ] **Step 6:** Send the user the World 1 phone checklist (spec §10 a–d). Do not wait: continue with Task 3. Apply any feedback when it arrives, as level, par or threshold changes only.

### Task 3: Dünya 2 — Hareket

**Files:** Create `src/levels/w2-01.json` … `w2-10.json`; Modify `index.ts` (`WORLD2`), `solutions.json`, `tests/levels.test.ts`

The ideas follow spec §7, World 2:

| Level | Idea | Role |
|---|---|---|
| 2-1 | bumper alone | breather |
| 2-2 | ramp and jump | normal |
| 2-3 | hill and pit | normal |
| 2-4 | bumper + trap | normal |
| 2-5 | ramp, hill and bumper | peak |
| 2-6 | moving barrier alone | breather |
| 2-7 | rotating bar | normal |
| 2-8 | barrier + corridor | normal |
| 2-9 | pit + rotating bar | normal |
| 2-10 | all of World 2 | peak |

- [ ] Steps 1–6 as in Task 2: test `'world 2 has ten levels'` RED, design, solve, curve clean, pars, `npm test`, commit `feat: world 2 levels`, push, World 2 checklist.

### Task 4: Dünya 3 — Usta

**Files:** Create `src/levels/w3-01.json` … `w3-10.json`; Modify `index.ts` (`WORLD3`), `solutions.json`, `tests/levels.test.ts`

The ideas follow spec §7, World 3:

| Level | Idea | Role |
|---|---|---|
| 3-1 | ice alone | breather |
| 3-2 | sand and rubber | normal |
| 3-3 | booster | normal |
| 3-4 | two balls | normal |
| 3-5 | ice + several balls + trap | peak |
| 3-6 | coloured ball and hole, alone | breather |
| 3-7 | checkpoints | normal |
| 3-8 | colours + checkpoint | normal |
| 3-9 | `minBalls`: 2 of 3 balls are enough | normal |
| 3-10 | master: floors, colours, checkpoints | peak |

- [ ] Steps 1–6 as in Task 2: test `'world 3 has ten levels'` RED, design, solve, curve clean, pars, `npm test`, commit `feat: world 3 levels`, push, World 3 checklist.

### Task 5: Dünyalar arası "Sonraki" ve menü demosu

**Files:** Modify `src/ui/App.tsx` (`next`), `src/ui/demo.ts`; Test `tests/demo.test.ts`, `e2e/shell.spec.ts`

**Interfaces:**
- `next()`:
  - inside a world: unchanged (`replace` to the next level);
  - across worlds: `navigate({ name: 'world', n: nextEntry.world + 1 }, { replace: true })` then `navigate({ name: 'level', id }, {})`.
  - Read the route names from `src/ui/router.ts`.
- `runDemo`: an `autoRestart` event calls `next()` at once, like a run past `maxMs`.

- [ ] **Step 1: Write the failing tests.**
  - `tests/demo.test.ts` `'an autoRestart moves the demo on'`: the fake host emits `autoRestart` → the second item loads without waiting for `maxMs`.
  - `e2e/shell.spec.ts` `'next from the last level of a world lands in the next world'`:
    - seed `tilt.progress.v1` with every World 1 level done;
    - open `./?debug#/level/w1-10` and win it with the debug autopilot. If that is not available, set the solution as autopilot through `__tilt.loadLevel(level, { autopilot })` — read how `ghost.spec`/`shell.spec` do it;
    - press "Sonraki" → level 2-1;
    - press "Seviyeler" → the World 2 grid heading.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `npm run build`, `NODE_PATH=$(npm root -g) npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `fix: next across worlds and a demo that moves on after a fall`, push, check CI (`gh run list --repo egesudo/tilt-game --limit 1` → success).

### Task 6: Telefon testi ve kapanış (kullanıcıyla)

- Apply all three worlds' feedback: level JSON, par and threshold changes only. After each change: `npm run solve` if a level changed, then `npm test`. Commit as `tune: levels from device test`.
- Send the final check: spec §10 e (cross-world "Sonraki").
- Then pause the work, as the user asked: update the memory resume note (Plan 5 done; next is Plan 6 Sandbox).
