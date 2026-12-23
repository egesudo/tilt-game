# TILT! Plan 4a — Arayüz Kabuğu — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Oyuna ana menü (arkada botun oynadığı canlı demo), dünya seçimi, seviye ızgarası, ayarlar ekranı, adres çubuğu üzerinden geri davranışı, TR/EN dil desteği, masaüstü yan panelleri ve logo eklemek. İlk açılışta oyuncu menüyü görmeden seviye 1'e girer.

**Architecture:**
- `src/i18n/` DOM'suz sözlük ve dil sinyalidir:
  - `lang.ts`: `Lang`, cihaz dilinden varsayılan.
  - `strings.ts`: TR kaynak, EN aynı anahtarlarla (eksik anahtar derlemeyi kırar).
  - `index.ts`: `lang` sinyali, `t()`, `pick()`.
  - Bileşenler `t()` ile okuduğu için dil değişince yeniden yüklemeden güncellenir.
- `src/ui/router.ts` saf yönlendirme kurallarıdır:
  - hash ↔ rota;
  - ilk açılış kuralı;
  - kilit yönlendirmesi;
  - üst ekran zinciri.
- `src/ui/useRoute.ts` bunu `history` ve `hashchange`'e bağlar.
- `src/ui/select.ts` dünya kartı ve seviye karesi durumlarını hesaplar.
- `src/ui/demo.ts` menü demosunu yürütür (sahte zamanlayıcıyla test edilir). `Game` bunun için iki şey kazanır:
  - otomatik pilot: girdi, çözüm anahtar karelerinden pano saatine göre gelir;
  - `freeze()`.
- Tek `Game`, tek tuval uygulama ömrü boyunca yaşar. Ekranlar tuvalin üstüne çizilen katmanlardır.

**Tech Stack:** Plan 1–3 ile aynı (Vite 8, TypeScript 7, Preact 11 + signals, three 0.188, Rapier 0.21, vitest 5, Playwright). Yeni paket yok.

**Spec:** `docs/superpowers/specs/2026-12-23-ui-shell-design.md`. Ana belge: `2026-12-22-tilt-design.md` §6.1–6.6.

## Global Constraints

- Plan 1–3'ün bütün kısıtları geçerli:
  - analitik yok;
  - ayar değerleri `config.ts`'de;
  - `src/game/sim/*`, `src/game/physics/*`, `src/game/rules/*`, `src/game/level/*` ve `addPhysics` değişmez.
- **Yeni npm paketi yok.** i18n kendi yazdığımız sözlüktür.
- **Tek WebGL bağlamı:** `App` ömrü boyunca tek `Game` ve tek `<canvas>` vardır. Menü demosu da bu `Game`'i kullanır.
- **Görsel kurallar** (spec §6.1–6.3):
  - renkler `tokens.css` değişkenlerinden;
  - dokunma hedefi ≥ 48×48 px (`var(--touch)`), aralarında ≥ 8 px;
  - 12 px altı metin yok;
  - ikonlar `Icon.tsx` (Lucide çizgisi, 24 px, kalınlık 2), emoji yok.
- **Hareket** (§6.6):
  - ekran girişi 180–240 ms ease-out, çıkış girişten hızlı (anlık çıkış uygundur);
  - basınca %96 ölçek, 120 ms.
  - `prefers-reduced-motion` ya da "Azaltılmış efekt" açıkken geçişler ve CSS animasyonları kapalı.
- **Ayar kaydı:**
  - Anahtar `tilt.settings.v2`: `{ v: 2, controlMode, sensitivity, invertX, invertY, gyroGain, ghost, reducedEffects, lang }`.
  - `v2` yoksa `tilt.settings.v1` okunur ve kayıpsız göç edilir. `v1` anahtarı silinmez.
- **Varsayılan dil:** `navigator.language` küçük harfe çevrilince `tr` ile başlıyorsa `tr`, değilse `en`.
- **Adres parametreleri korunur:**
  - `?lab`, `?debug`, `?quality=low|high`;
  - `?level=<id>`: kilitli olsa da açar, hash'ten önce gelir.
- **Rotalar:** `#/`, `#/play`, `#/world/<n>` (1'den başlar), `#/level/<id>`, `#/settings`.
- **e2e:** `NODE_PATH=$(npm root -g) npm run e2e`. Önizleme portu 4173. Playwright varsayılan yerel ayarı `tr-TR`.
- **Yayın:** commit'ler doğrudan `main`'e itilir, pull request yok (kullanıcı kuralı). Her commit şu satırlarla biter:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01XnjRuMy9tcf648A4vFLdzF
  ```

## Review Focus

1. **Koşu ortasında geri tuşu** (sonuç kartı açıkken de) → seviye ızgarasına dönülür.
   - İlerleme yazılmaz, başarısızlık sayılmaz.
   - Oyun arka planda çalışmaya devam etmez (süre donar).
   - Test: Task 5, "back in the middle of a run".
2. **Menüden hızlı çıkış:** çözümler yüklenmeden ya da demo sıradaki seviyeyi beklerken "Oyna" → demo, oyuncunun seviyesini sonradan ezmez.
   - Test: Task 4, "stopping before the solutions arrive loads nothing" ve "stopping cancels a pending next".
3. **Bozuk ya da yabancı adres:** `#/level/`, `#/world/0`, `#/world/99`, `#/world/abc`, `#/level/%E0%A4%A`, `#//`, `#/play/x`, `#level/w1-01` → çökme yok; menü ya da dünya seçimi açılır.
   - Test: Task 3, "parseHash reads every route and rejects junk" ve "a world without levels or still locked goes to the world select".
4. **Depolama kapalı** (localStorage her çağrıda hata atar):
   - ilk açılış yine seviye 1'e girer;
   - ayar kaydı patlamaz;
   - dil cihaz diline düşer.
   - Test: Task 1, "a throwing storage gives defaults and saving does not throw".
5. **Ekranda metin varken dil değişimi** (seviye adı, duraklat başlığı, ipucu) → hepsi yeni dilde.
   - İpucu sinyali metin değil, `() => string` tutar.
   - Test: Task 6, "switching to English updates everything at once".

---

### Task 1: Dil çekirdeği ve ayarlar v2

**Files:**
- Create: `src/i18n/lang.ts`, `src/i18n/strings.ts`, `src/i18n/index.ts`
- Modify: `src/game/store/settings.ts`, `src/ui/format.ts`
- Test: `tests/i18n.test.ts`, `tests/settings.test.ts`, `tests/format.test.ts`

**Interfaces:**
- Produces:
  - `type Lang = 'tr' | 'en'`, `LANGS: readonly Lang[]`, `defaultLang(navLang: string | undefined): Lang` (`lang.ts`);
  - `tr` (kaynak, `as const`), `type Key = keyof typeof tr`, `en: Record<Key, string>` (`strings.ts`);
  - `lang: Signal<Lang>` (başlangıç `'tr'`), `setLang(l: Lang): void` (sinyal ve, varsa, `document.documentElement.lang`);
  - `t(key: Key, vars?: Record<string, string | number>): string` (`{ad}` yer tutucularını doldurur, `lang.value`'yu okur);
  - `pick(text: LocalizedText): string` (`index.ts`).
  - `Settings` v2 (Global Constraints'teki şekil):
    - `defaultSettings(navLang?: string): Settings`;
    - `loadSettings(storage: Storage, navLang?: string): Settings`;
    - `saveSettings(storage, s)`.
    - `navLang` verilmezse `globalThis.navigator?.language`.
  - `colourHintText(color: BallColor): string`: şimdi `t('hint.colour', …)` ile, geçerli dilde.

**Sözlük** (`strings.ts`, birebir bu metinler):

| Anahtar | TR | EN |
|---|---|---|
| `app.bootError` | Oyun başlatılamadı. Tarayıcınız WebGL veya WebAssembly desteklemiyor olabilir. | The game couldn't start. Your browser may not support WebGL or WebAssembly. |
| `a11y.board` | Oyun masası | Game board |
| `a11y.time` | Süre | Time |
| `a11y.stars` | {n} / 3 yıldız | {n} of 3 stars |
| `a11y.locked` | Kilitli | Locked |
| `nav.back` | Geri | Back |
| `menu.play` | Oyna | Play |
| `menu.settings` | Ayarlar | Settings |
| `worlds.title` | Dünyalar | Worlds |
| `world.label` | Dünya {n} | World {n} |
| `world.name.1` / `.2` / `.3` | Başlangıç / Hareket / Usta | Basics / Motion / Master |
| `world.name.lab` | Lab | Lab |
| `world.locked` | {n}. dünyayı bitir | Finish world {n} |
| `world.soon` | Yakında | Coming soon |
| `hud.pause` | Duraklat | Pause |
| `hud.move` / `hud.moves` | hamle / hamle | move / moves |
| `hud.how` | Nasıl yapılır? | Show me how |
| `pause.title` | Duraklatıldı | Paused |
| `pause.resume` | Devam | Resume |
| `pause.restart` | Yeniden başla | Restart |
| `pause.calibrate` | Kalibre et | Calibrate |
| `pause.exit` | Çık | Exit |
| `result.won` | Harika! | Great! |
| `result.failed` | Tuzağa düştü | Into the trap |
| `result.record` | Yeni rekor | New record |
| `result.time` | süre | time |
| `result.moves` | hamle | moves |
| `result.next` | Sonraki | Next |
| `result.retry` | Tekrar | Retry |
| `result.replay` | Baştan oyna | Play again |
| `result.levels` | Seviyeler | Levels |
| `result.nextLocked` | Sonraki dünya için bu dünyanın kalan seviyelerini bitir. | Finish the rest of this world to open the next one. |
| `motion.title` | Hareket kontrolü | Motion control |
| `motion.body` | Telefonu eğerek oyna. Masa, telefonun hareketini takip eder. | Tilt your phone to play. The board follows its movement. |
| `motion.enable` | Hareket kontrolünü aç | Turn on motion control |
| `motion.touch` | Dokunmatikle oyna | Play with touch |
| `hint.skim` | Yavaşla! Deliğe yaklaşınca masayı geri eğ. | Slow down! Tilt back as you near the hole. |
| `hint.colour` | Bu delik yalnızca {symbol} {colour} topu alır. | This hole only takes the {symbol} {colour} ball. |
| `colour.silver` … `colour.yellow` | gümüş, mercan, mavi, yeşil, sarı | silver, coral, blue, green, yellow |
| `settings.title` | Ayarlar | Settings |
| `settings.control` / `.game` / `.look` / `.language` | Kontrol / Oyun / Görünüm / Dil | Controls / Game / Display / Language |
| `settings.mode.auto` / `.gyro` / `.touch` | Otomatik / Jiroskop / Dokunmatik | Auto / Gyro / Touch |
| `settings.sensitivity` | Hassasiyet | Sensitivity |
| `settings.gyroGain` | Jiroskop kazancı | Gyro gain |
| `settings.invertX` | Sol-sağ ters | Invert left-right |
| `settings.invertY` | İleri-geri ters | Invert forward-back |
| `settings.calibrateAuto` | Kalibrasyon her seviyenin başında kendiliğinden yapılır. | Calibration happens by itself at the start of every level. |
| `settings.ghost` | Hayalet | Ghost |
| `settings.reduced` | Azaltılmış efekt | Reduced effects |
| `goal.title` | Hedef | Goal |
| `goal.one` | Topu deliğe sok | Get the ball in the hole |
| `goal.all` | {n} topun hepsini deliğe sok | Get all {n} balls in |
| `goal.some` | {n} topun {k} tanesini deliğe sok | Get {k} of the {n} balls in |
| `goal.checkpoints` | Önce kontrol noktalarını topla | Collect the checkpoints first |
| `panel.par` | Yıldız hedefi | Star target |
| `panel.parTime` | {time} içinde | within {time} |
| `panel.parMoves` | {n} hamlede | in {n} moves |
| `panel.record` | Rekor | Best |

Dil seçici etiketleri çevrilmez: "Türkçe", "English" (kendi dillerinde, kod içinde sabit).

- [ ] **Step 1: Write the failing tests** in `tests/i18n.test.ts`:
  - `'tr and en have the same keys, none empty'`: `Object.keys(en).sort()` equals `Object.keys(tr).sort()`, and every value is non-empty after trimming.
  - `'placeholders match between languages'`: for every key, the set of `/\{(\w+)\}/g` names in `tr[k]` equals that in `en[k]`.
  - `'defaultLang follows the device'`:
    - `'tr-TR'`, `'tr'`, `'TR'` → `'tr'`;
    - `'en-US'`, `'de-DE'`, `undefined`, `''` → `'en'`.
  - `'t fills placeholders and follows the language'`:
    - `setLang('en')`; `t('world.label', { n: 2 })` is `'World 2'`;
    - `setLang('tr')`; it is `'Dünya 2'`.
  - `'pick returns the text in the current language'`: with `{ tr: 'Eğ', en: 'Tilt' }`, `'Eğ'` under `tr` and `'Tilt'` under `en`.

  Add to `tests/settings.test.ts`:
  - `'v1 settings migrate to v2 without loss'`:
    - set `tilt.settings.v1` to `{ v: 1, controlMode: 'touch', sensitivity: 1.4, invertX: true, invertY: false, gyroGain: 3, ghost: false }`;
    - `loadSettings(s, 'tr-TR')` toEqual `{ v: 2, controlMode: 'touch', sensitivity: 1.4, invertX: true, invertY: false, gyroGain: 3, ghost: false, reducedEffects: false, lang: 'tr' }`.
  - `'v2 wins over v1'`: both keys set with different `controlMode`; the v2 value wins.
  - `'lang defaults from the device language'`:
    - `loadSettings(empty, 'en-GB').lang` is `'en'`;
    - `'tr-TR'` gives `'tr'`;
    - `defaultSettings('tr').lang` is `'tr'`.
  - `'invalid lang or reducedEffects fall back'`: v2 with `lang: 'de'` and `reducedEffects: 'yes'` → `lang` from `navLang`, `reducedEffects: false`.
  - `'saveSettings writes the v2 key'`: after save, `getItem('tilt.settings.v2')` parses to the object and `getItem('tilt.settings.v1')` is untouched.
  - `'a throwing storage gives defaults and saving does not throw'`: a `Storage` whose methods all throw → `loadSettings(st, 'en-US')` toEqual `defaultSettings('en-US')`, and `saveSettings(st, …)` does not throw.

  Update the existing settings tests to use `defaultSettings()` and v2 where they compare whole objects. Their v1 inputs stay as migration inputs.

  In `tests/format.test.ts`, the colour-hint test sets `setLang('tr')` first and keeps its 5 TR expectations. Add `'colourHintText speaks English too'`: with `setLang('en')`, `colourHintText('coral')` is `'This hole only takes the ▲ coral ball.'`.

- [ ] **Step 2: Run to verify they fail**
  Run: `npx vitest run tests/i18n.test.ts tests/settings.test.ts tests/format.test.ts`
  Expected: FAIL (`src/i18n` cannot be resolved; v2 fields missing).

- [ ] **Step 3: Implement**
  - `lang.ts`, `strings.ts`, `index.ts` as in Interfaces, with the table above verbatim. `en` is typed `Record<Key, string>`, so a missing or extra key fails `tsc`. `setLang` touches `document` only when it exists (vitest runs in `node`).
  - `settings.ts`:
    - `v: 2`, `KEY_V2 = 'tilt.settings.v2'`, `KEY_V1 = 'tilt.settings.v1'`;
    - read v2, else v1, then validate field by field as today (`lang` ∈ `LANGS`, `reducedEffects` boolean);
    - wrap `getItem` in the existing `try`.
  - `format.ts`: `colourHintText` uses `t('hint.colour', { symbol: BALL_SYMBOL[c], colour: t(\`colour.${c}\`) })`. The key is typed via a `Record<BallColor, Key>` map, so `BALL_NAME_TR` is no longer used by the UI.

- [ ] **Step 4: Run to verify they pass**
  Run: `npx vitest run tests/i18n.test.ts tests/settings.test.ts tests/format.test.ts && npx tsc --noEmit`
  Expected: all pass, `tsc` silent.

- [ ] **Step 5: Commit** `feat: i18n core and settings v2`.

---

### Task 2: Mevcut arayüzün çevirisi

**Files:**
- Modify:
  - `src/ui/App.tsx`, `src/main.tsx`;
  - `src/ui/hud/TopBar.tsx`, `BottomBar.tsx`, `ResultOverlay.tsx`, `PauseMenu.tsx`, `QuickSettings.tsx`, `MotionPermission.tsx`;
  - `playwright.config.ts`.
- Test: `e2e/i18n.spec.ts`

**Interfaces:**
- Consumes: `t`, `pick`, `setLang`, `Settings.lang` (Task 1).
- Produces:
  - Every visible UI string goes through `t()`. Level names and hints go through `pick()`.
  - `App` calls `setLang(settings.lang)` before its first render and on every settings change.
  - The hint signal holds `(() => string) | null`.

- [ ] **Step 1: Write the failing test** `e2e/i18n.spec.ts`:
  - At the top: `test.use({ locale: 'en-US' })`.
  - `'an English phone gets English'`:
    - `goto('./?debug')`;
    - `.level-name` has text `'Tilt'`;
    - hold ArrowUp until heading `'Great!'` is visible (15 s);
    - `page.locator('html')` has attribute `lang` = `'en'`.
  - In `playwright.config.ts`, add `locale: 'tr-TR'` to `use`, so the existing specs stay Turkish.

- [ ] **Step 2: Run to verify it fails**
  Run: `npm run build && NODE_PATH=$(npm root -g) npx playwright test e2e/i18n.spec.ts --trace off`
  Expected: FAIL (`.level-name` is `'Eğ'`).

- [ ] **Step 3: Implement**
  - Replace every Turkish literal in the files above with `t()` or `pick()`, using the keys of Task 1:
    - `level.name.tr` → `pick(level.name)`, `level.hint?.tr` → `pick(level.hint)`;
    - moves pill: `` `${n} ${t(n === 1 ? 'hud.move' : 'hud.moves')}` ``.
  - `showHint` takes `() => string`. The render calls it, so a language switch re-renders it.
  - `main.tsx` boot error: `setLang(loadSettings(localStorage).lang)` inside a `try`, then `t('app.bootError')`.

- [ ] **Step 4: Verify**
  Run: `grep -rnP "[ğüşıöçĞÜŞİÖÇ]" src/ui src/main.tsx`
  Expected: no output (Turkish text lives only in `src/i18n/strings.ts`).

  Run: `npm test > /dev/null && npm run build && NODE_PATH=$(npm root -g) npm run e2e`
  Expected: unit tests pass; e2e all pass, including the new spec (15 tests).

- [ ] **Step 5: Commit** `feat: translate the game screen (TR/EN)`.

---

### Task 3: Yönlendirme kuralları ve seçim modeli

**Files:**
- Create: `src/ui/router.ts`, `src/ui/select.ts`
- Test: `tests/router.test.ts`, `tests/select.test.ts`

**Interfaces:**
- Consumes: `World`, `isWorldUnlocked`, `isLevelUnlocked` (`rules/unlock.ts`); `Progress`.
- Produces (`router.ts`):
  - `type Route = { name: 'menu' } | { name: 'play' } | { name: 'world'; world: number } | { name: 'level'; id: string } | { name: 'settings' }`. `world` is 1-based.
  - `interface ShellCtx { worlds: readonly World[]; progress: Progress; lab: boolean }`.
  - `parseHash(hash: string): Route | null`:
    - shape only;
    - `''` → `null`, `'#/'` → menu;
    - world number `/^[1-9]\d{0,2}$/`, level id `/^[a-z0-9-]{1,40}$/` after `decodeURIComponent`;
    - a decode error gives `null`.
  - `routeHash(r: Route): string`.
  - `resolveRoute(r: Route, ctx: ShellCtx): Route`:
    - unknown level id → menu;
    - locked level (not lab) → its world;
    - world out of range, empty, or locked (not lab) → play;
    - others unchanged.
  - `initialRoute(ctx: ShellCtx & { hash: string; levelParam: string | null }): Route`:
    - a valid `levelParam` → that level, even if locked;
    - else a parsable hash → resolved;
    - else, in the lab or with no finished level, → the first level of world 1;
    - else menu.
  - `ancestors(r: Route, ctx: ShellCtx): Route[]`: from the root down to the parent (level → `[menu, play, world n]`; settings → `[menu]`).
  - `worldOf(id: string, ctx: ShellCtx): number | null`: 1-based.
- Produces (`select.ts`):
  - `type WorldState = 'open' | 'locked' | 'soon'`;
  - `interface WorldCard { world: number; state: WorldState; stars: number; maxStars: number }`;
  - `worldCards(ctx: ShellCtx): WorldCard[]`;
  - `type TileState = 'done' | 'open' | 'locked'`;
  - `interface LevelTile { id: string; code: string; name: LocalizedText; state: TileState; stars?: 1 | 2 | 3 }`;
  - `levelTiles(world: number, ctx: ShellCtx): LevelTile[]`.
  - Codes are `"1-4"`, or `"L-4"` in the lab. In the lab everything is open.

- [ ] **Step 1: Write the failing tests.** Fixture: `worlds` from `WORLDS`, and a fake 3-world set built from stub levels `{ id: 'a1' }`… cast to `LevelData`. `progress` via `recordResult`.

  `tests/router.test.ts`:
  - `'parseHash reads every route and rejects junk'`:
    - `'#/'`, `'#/play'`, `'#/world/2'`, `'#/level/w1-03'`, `'#/settings'` → the routes;
    - `''`, `'#/level/'`, `'#/world/0'`, `'#/world/abc'`, `'#/level/%E0%A4%A'`, `'#//'`, `'#/play/x'`, `'#level/w1-01'` → `null`.
  - `'routeHash and parseHash round-trip'`: for the 5 sample routes.
  - `'empty storage opens level 1; a finished level opens the menu'`.
  - `'?level= opens any level, locked or not'`: `levelParam 'w1-03'`, empty progress → `{ name: 'level', id: 'w1-03' }`; unknown `levelParam` is ignored.
  - `'a hash beats the first-open rule'`: `'#/settings'` with empty progress → settings.
  - `'a locked level link goes to its world grid; an unknown one to the menu'`: `'#/level/w1-03'`, empty progress → `{ name: 'world', world: 1 }`; `'#/level/zz'` → menu.
  - `'a world without levels or still locked goes to the world select'`: `'#/world/2'` (no levels) and `'#/world/99'` → play; on the fake set, world 2 before world 1 is finished → play, after → world 2.
  - `'lab with no hash opens its first level; everything is open in the lab'`.
  - `'ancestors climb one screen at a time'`:
    - level w1-02 → `[menu, play, world 1]`;
    - world 1 → `[menu, play]`;
    - play → `[menu]`;
    - settings → `[menu]`;
    - menu → `[]`.

  `tests/select.test.ts`:
  - `'world cards: world 1 open with its stars; empty worlds are soon'`: real `WORLDS`, w1-01 done with 2 stars → `[{ world: 1, state: 'open', stars: 2, maxStars: 9 }, { world: 2, state: 'soon', stars: 0, maxStars: 0 }, { world: 3, state: 'soon', … }]`.
  - `'world 2 is locked until world 1 is finished'` (fake set).
  - `'level tiles: done with stars, next open, the rest locked'`: w1-01 done (3 stars) → states `['done', 'open', 'locked']`, `stars` 3 on the first, codes `['1-1', '1-2', '1-3']`.
  - `'lab tiles are all open with L- codes'`.

- [ ] **Step 2: Run to verify they fail**
  Run: `npx vitest run tests/router.test.ts tests/select.test.ts`
  Expected: FAIL (modules missing).

- [ ] **Step 3: Implement `router.ts` and `select.ts`** as in Interfaces. The lab world is passed as `{ id: 'w1', levels: LAB }` by the caller (`World['id']` is a fixed union in `rules/`, which does not change).

- [ ] **Step 4: Run to verify they pass**
  Run: `npx vitest run tests/router.test.ts tests/select.test.ts && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit** `feat: route rules and level select model`.

---

### Task 4: Otomatik pilot, menü demosu, azaltılmış efekt motoru

**Files:**
- Create: `src/game/replay/autopilot.ts`, `src/ui/demo.ts`
- Modify:
  - `solver/solve.ts` (re-export `inputAt`);
  - `src/game/look/motion.ts`, `src/game/engine/quality.ts`, `src/game/game.ts`, `src/game/config.ts`.
- Test: `tests/autopilot.test.ts`, `tests/demo.test.ts`, `tests/quality.test.ts`, `tests/motion.test.ts`

**Interfaces:**
- Consumes: `Keyframes`, `Solutions` (`levels/solutions.ts`); `Settings.reducedEffects` (Task 1).
- Produces:
  - `inputAt(keys: Keyframes, ms: number): TiltInput` in `autopilot.ts` (moved from `solver/solve.ts`, which re-exports it).
  - `setReducedEffects(on: boolean): void` (`motion.ts`): `prefersReducedMotion()` returns `true` when set, or when the media query matches.
  - `startTier(forced: Tier | null, reduced: boolean): Tier` (`quality.ts`): `forced ?? (reduced ? 'low' : 'high')`.
  - `CONFIG.ui = { demoPauseMs: 1500, demoMaxMs: 30_000 }`.
  - `interface LoadOptions { autopilot?: Keyframes; still?: boolean }`.
  - `Game.loadLevel(level, opts?: LoadOptions)`:
    - with `autopilot`, each step's input is `inputAt(keys, boardClock)` (the clock before this step, matching `playKeys`);
    - `input.read` is not called (no permission card);
    - the recorder is not fed;
    - no wake lock.
    - With `still`, the loop does not start and one frame is drawn.
  - `get isDemo(): boolean`.
  - `freeze(): void`: stops the loop and releases the wake lock, leaving `hud.paused` alone.
  - `Game.setSettings(s)` also applies `reducedEffects`:
    - calls `setReducedEffects`;
    - unless `?quality=` forces a tier, sets `startTier(null, s.reducedEffects)` through `renderer.setQuality` and a new `QualityGovernor` at that tier.
    - The `Game` constructor uses `startTier(forced, settings.reducedEffects)`.
  - In `demo.ts`:
    - `interface DemoItem { level: LevelData; keys: Keyframes }`;
    - `demoItems(levels: LevelData[], sol: Solutions): DemoItem[]`;
    - `interface DemoHost { loadLevel(level: LevelData, opts: LoadOptions): void; on(cb: (e: SimEvent) => void): () => void; timeMs(): number }`;
    - `runDemo(host: DemoHost, items: Promise<DemoItem[]>, opts: { still: boolean; pauseMs: number; maxMs: number }): () => void`. It returns `stop`.

- [ ] **Step 1: Write the failing tests**
  - `tests/autopilot.test.ts`:
    - `'inputAt holds each keyframe until the next'`: the 4 assertions of the existing solver test, importing from `src/game/replay/autopilot`;
    - `'before the first keyframe the board is level and not engaged'`: `inputAt([[200, 1, 0]], 100)` toEqual `{ x: 0, y: 0, engaged: false }`.
  - `tests/motion.test.ts`, `'reduced effects forces reduced motion'`:
    - `prefersReducedMotion()` is `false` in node;
    - after `setReducedEffects(true)` it is `true`;
    - after `false`, it is `false` again.
  - `tests/quality.test.ts`, add `'startTier: a forced tier wins, else reduced effects pick low'` (all 4 combinations).
  - `tests/demo.test.ts` (`vi.useFakeTimers()`). The fake host records `loadLevel` calls, keeps its listener, and returns a settable `timeMs`.
    - `'demo items keep level order and skip levels without a solution'`.
    - `'plays the first item with its keys'`: after the promise resolves, one call `(L1, { autopilot: K1, still: false })`.
    - `'a win waits pauseMs, then plays the next, wrapping around'`:
      - emit `levelWon`;
      - at `pauseMs − 1` still 1 call;
      - at `pauseMs`, L2;
      - after the last item's win, L1 again.
    - `'a failure or running past maxMs skips to the next at once'`:
      - `levelFailed` → next with no wait;
      - setting `timeMs` above `maxMs` → next within 500 ms.
    - `'stopping before the solutions arrive loads nothing'`: call `stop()`, then resolve → 0 calls (Review Focus 2).
    - `'stopping cancels a pending next and unsubscribes'`: win, `stop()`, advance 10 s → no new call, and the listener is removed.
    - `'still mode loads the first item still and never advances'`: `(L1, { autopilot: K1, still: true })`, and a `levelWon` changes nothing.
    - `'no items: nothing is loaded'`.

- [ ] **Step 2: Run to verify they fail**
  Run: `npx vitest run tests/autopilot.test.ts tests/motion.test.ts tests/quality.test.ts tests/demo.test.ts`
  Expected: FAIL (modules and exports missing).

- [ ] **Step 3: Implement** `autopilot.ts`, `motion.ts`, `startTier`, `demo.ts` and the `Game` changes. The maxMs watchdog is a 500 ms interval cleared by `stop` and on every switch.

  `Game` has no unit tests (it needs WebGL). Its autopilot, `still`, `freeze` and reduced-tier behaviour are proven by the e2e tests of Tasks 5 and 6.

- [ ] **Step 4: Run to verify they pass**
  Run: `npm test > .superpowers/t4.log 2>&1; tail -5 .superpowers/t4.log; npx tsc --noEmit`
  Expected: all tests pass (the solver tests too, via the re-export); `tsc` silent.

- [ ] **Step 5: Commit** `feat: autopilot, menu demo runner, reduced effects switch`.

---

### Task 5: Kabuk — menü, demo, dünya seçimi, seviye ızgarası, geri

**Files:**
- Create:
  - `src/ui/useRoute.ts`, `src/ui/Logo.tsx`;
  - `src/ui/screens/Menu.tsx`, `src/ui/screens/WorldSelect.tsx`, `src/ui/screens/LevelGrid.tsx`, `src/ui/screens/screens.css`.
- Modify: `src/ui/App.tsx`, `src/ui/Icon.tsx` (add `lock`, `grid`, `settings`, `arrowLeft` if missing)
- Test: `e2e/shell.spec.ts`

**Interfaces:**
- Consumes: Task 3 (`initialRoute`, `resolveRoute`, `ancestors`, `routeHash`, `parseHash`, `worldCards`, `levelTiles`, `worldOf`), Task 4 (`runDemo`, `demoItems`, `LoadOptions`, `Game.freeze`, `Game.isDemo`), `loadSolutions`.
- Produces:
  - `useRoute(initial: Route, seed: Route[], ctx: () => ShellCtx): { route: Route; navigate(r: Route, o?: { replace?: boolean }): void; back(): void }`:
    - at mount, `history.replaceState` to `seed[0]` (or to `initial` when `seed` is empty), then `pushState` for the rest of the seed and for `initial`;
    - `hashchange`/`popstate` re-parse and resolve (bad hash → `navigate(menu, { replace: true })`);
    - `back()` is `history.back()`.
  - `Logo` (SVG: a sage board tilted about 12° with a silver ball, plus the "TILT" wordmark in Nunito 900 with a coral "!").
  - App rules:
    - **level route:**
      - load the level and register the listener;
      - leaving it calls `game.freeze()`;
      - coming back from settings to the same id (`resumeRef`) keeps the paused run, otherwise a fresh load.
    - **menu route:**
      - `runDemo` over the levels of the shell worlds with `CONFIG.ui` timings;
      - `still` when `settings.reducedEffects` or `prefers-reduced-motion` is on;
      - its cleanup stops the demo and calls `game.freeze()`.
    - "Sonraki" navigates with `replace`.
    - Escape on menu, play or world screens = `back()`; on the level route it keeps its pause toggle.

- [ ] **Step 1: Write the failing tests** `e2e/shell.spec.ts`. Helpers:
  - `hud(page)` reads `__tilt.hud.status.value` and `.timeMs.value`;
  - `isDemo(page)`.

  Tests:
  - `'first open goes straight to level 1'`: `goto('./?debug')` → `.level-name` `'Eğ'`, `page.url()` ends with `#/level/w1-01`.
  - `'after a finished level the app opens to the menu'`:
    - win level 1;
    - `goto('./?debug')` (no hash) → button `'Oyna'` visible;
    - `isDemo` becomes `true`.
  - `'menu to level by taps, then back climbs one screen at a time'`:
    - from the menu: `'Oyna'` → heading `'Dünyalar'` → card `'Başlangıç'` → tile `1-2` → `.level-name` `'Yavaş gir'`;
    - then `page.goBack()` three times shows the grid (heading `'Başlangıç'`), `'Dünyalar'` and `'Oyna'` in turn, without reloading (a `window.__mark` set before survives).
  - `'first open seeds the way back'`: `goto('./?debug')` then `goBack()` → grid heading `'Başlangıç'`.
  - `'a locked level link opens its world grid'`: `goto('./?debug#/level/w1-03')` → grid visible, the tile `1-3` has `aria-disabled="true"`.
  - `'the menu demo plays and wins without touching progress'`:
    - `goto('./?debug#/')`;
    - poll status `'won'` within 15 s;
    - `localStorage.getItem('tilt.progress.v1')` is `null`, and `tilt.fails.v1` is `null`.
  - `'back in the middle of a run'` (Review Focus 1):
    - first open, hold ArrowUp 400 ms, `goBack()` → grid;
    - `timeMs` read twice 600 ms apart is equal;
    - progress and fails keys are `null`.
  - `'memory stays flat over menu and level round trips'`: `?debug&quality=low`, then `round()` = 10 × (`location.hash='#/'`, two frames, `location.hash='#/level/w1-01'`, two frames), a 300 ms wait, then `debugMemory()`. The first and second rounds are equal and `geometries > 0`.

- [ ] **Step 2: Run to verify they fail**
  Run: `npm run build && NODE_PATH=$(npm root -g) npx playwright test e2e/shell.spec.ts --trace off`
  Expected: FAIL (no menu; no routes).

- [ ] **Step 3: Implement**
  - The screens use `worldCards` and `levelTiles`.
  - **Menu:** transparent over the demo canvas, `Logo`, primary `'Oyna'`, secondary `'Ayarlar'`. The demo canvas has `pointer-events: none` behind the menu.
  - **WorldSelect and LevelGrid:** solid `var(--bg)`, a top bar with a back button (`aria-label` `t('nav.back')`) and the title.
  - Locked and "soon" items are `button[aria-disabled="true"]` with the lock icon or the "Yakında" text.
  - A done tile's stars are `role="img"` with `aria-label` `t('a11y.stars', { n })`.
  - Grid layout: phone 2×5, landscape 5×2.
  - The canvas stays mounted under every screen. `TopBar`, `BottomBar`, overlays and the joystick render only on the level route.
  - `App` builds `ENTRIES` and the shell worlds once (lab → `[{ id: 'w1', levels: LAB }]`).

- [ ] **Step 4: Verify**
  Run: `npm test > /dev/null && npm run build && NODE_PATH=$(npm root -g) npm run e2e`
  Expected: unit tests pass; e2e all pass (old specs included: `./?debug` and `?lab` with no hash still open their first level).

- [ ] **Step 5: Commit** `feat: menu with live demo, world select, level grid, back navigation`.

---

### Task 6: Ayarlar ekranı, duraklat ve sonuç düğmeleri, canlı dil, azaltılmış efekt

**Files:**
- Create: `src/ui/screens/SettingsScreen.tsx`
- Modify: `src/ui/hud/PauseMenu.tsx`, `src/ui/hud/ResultOverlay.tsx`, `src/ui/App.tsx`, `src/ui/screens/screens.css`, `src/ui/hud/hud.css`
- Delete: `src/ui/hud/QuickSettings.tsx`
- Test: `e2e/settings.spec.ts`

**Interfaces:**
- Consumes: `useRoute` (Task 5), `Game.setSettings` with `reducedEffects` (Task 4), `setLang` (Task 1).
- Produces:
  - `SettingsScreen(p: { settings: Settings; onChange(s: Settings): void; onBack(): void; onCalibrate?: () => void })`:
    - sections Kontrol (mode segmented, sensitivity, gyro gain, invert X/Y, calibrate), Oyun (ghost), Görünüm (reduced effects), Dil (two-button segmented);
    - `onCalibrate` is absent when not opened from a paused run; then the `settings.calibrateAuto` line shows instead.
  - `PauseMenu`: `onSettings(): void`, `onExit(): void` added; the quick settings panel removed.
    - Order: Devam, Yeniden başla, Kalibre et, Ayarlar, Çık.
    - "Ayarlar" sets `resumeRef` to the level id and navigates to settings. "Çık" = `back()`.
  - `ResultOverlay`: `onLevels(): void` adds a small secondary "Seviyeler" button (grid icon), navigating to the level's world with `replace`.
  - `<html data-reduced>` is set while `reducedEffects` is on. With it, and under `@media (prefers-reduced-motion: reduce)`, screens and cards have no transition or animation.

- [ ] **Step 1: Write the failing tests** `e2e/settings.spec.ts`:
  - `'settings from the pause menu return to the same paused run'`:
    - first open, hold ArrowUp 300 ms, Escape;
    - note `.timer` text;
    - click `'Ayarlar'` → heading `'Ayarlar'`, button `'Kalibre et'` visible;
    - click `'Geri'` → dialog `'Duraklatıldı'`, `.timer` text unchanged.
  - `'settings from the menu hide calibration'`: `goto('./?debug#/')` → `'Ayarlar'` → no button `'Kalibre et'`; the text `'Kalibrasyon her seviyenin başında kendiliğinden yapılır.'` visible.
  - `'switching to English updates everything at once'` (Review Focus 5):
    - first open, Escape, `'Ayarlar'`, `'English'`, `'Back'`;
    - heading `'Paused'`, `.level-name` `'Tilt'`, `html[lang=en]`;
    - after `reload()`, `.level-name` still `'Tilt'`.
  - `'reduced effects still the menu demo and pick the low tier'`:
    - `goto('./?debug#/')` → `'Ayarlar'` → check `'Azaltılmış efekt'` → `'Geri'`;
    - `timeMs` stays `0` over 1.5 s;
    - `__tilt.hud.quality.value.tier` is `'low'`;
    - `html` has `data-reduced`.
  - `'Çık and Seviyeler lead to the level grid'`:
    - first open, Escape, `'Çık'` → grid;
    - tile `1-1` → win → `'Seviyeler'` → grid, and the tile `1-1` holds an image whose name matches `/\/ 3 yıldız/`.
  - `'the keyboard reaches the menu'`: `goto('./?debug#/')`, `Tab` until `'Oyna'` is focused (at most 5 presses), `Enter` → heading `'Dünyalar'`.

- [ ] **Step 2: Run to verify they fail**
  Run: `npm run build && NODE_PATH=$(npm root -g) npx playwright test e2e/settings.spec.ts --trace off`
  Expected: FAIL (no settings route; no "Ayarlar" in the pause menu).

- [ ] **Step 3: Implement** as in Interfaces.
  - `changeSettings` calls `setLang` when `lang` changes and toggles `data-reduced`.
  - The menu demo restarts with the new `still` flag when `reducedEffects` changes.
  - Focus rings stay visible (`:focus-visible` outline in `var(--accent)`).
  - Escape on the settings screen = `onBack`.

- [ ] **Step 4: Verify**
  Run: `npm test > /dev/null && npm run build && NODE_PATH=$(npm root -g) npm run e2e`
  Expected: all pass.

- [ ] **Step 5: Commit** `feat: settings screen, pause exit, live language, reduced effects`.

---

### Task 7: Masaüstü yan panelleri, logo, geçişler ve yayın

**Files:**
- Create: `src/ui/hud/GoalPanel.tsx`
- Modify: `src/ui/format.ts`, `src/ui/hud/BottomBar.tsx`, `src/ui/hud/hud.css`, `src/ui/screens/screens.css`, `src/ui/App.tsx`, `index.html`, `src/main.tsx`
- Test: `tests/format.test.ts`, `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `t`, `formatTime`, `Progress` best time.
- Produces:
  - `goalLines(level: LevelData): string[]`:
    - `[goal.checkpoints]` when the goal has checkpoints;
    - then `goal.one` (1 ball), `goal.all` (`minBalls` absent or equal to the ball count, >1 ball), or `goal.some`.
  - `parLine(par: LevelData['par']): string | null`: `panel.parTime` and/or `panel.parMoves` joined with `' · '`; `null` with no par.
  - `GoalPanel(p: { level: LevelData; bestMs?: number })`:
    - goal lines;
    - three star icons and `parLine`;
    - "Rekor" with `formatTime(bestMs)` or "—".
  - `BottomBar` gets `onRestart(): void`: a "R Tekrar" secondary button.
  - The panel and the button carry the `.wide-only` class.
  - `.wide-only` is `display: none` unless `@media (min-width: 900px) and (orientation: landscape)`.
- **Transitions:**
  - `.screen-enter`: opacity 0 → 1 and translateY 8 px → 0, 200 ms ease-out;
  - cards and tiles: `:active` scale 0.96, 120 ms;
  - all off under `[data-reduced]` and `prefers-reduced-motion`.
- **Static logo:** the static wordmark moves from `main.tsx` into `index.html` (`<div id="app">` content, inline-styled with token variables), so it shows before any JS. `main.tsx` only clears it.

- [ ] **Step 1: Write the failing tests**
  In `tests/format.test.ts` (TR):
  - `'goalLines reads the goal'`:
    - w1-01 → `['Topu deliğe sok']`;
    - a stub with 3 balls and no `minBalls` → `['3 topun hepsini deliğe sok']`;
    - 3 balls with `minBalls: 2` → `['3 topun 2 tanesini deliğe sok']`;
    - with `checkpoints: ['c1']` → `['Önce kontrol noktalarını topla', 'Topu deliğe sok']`.
  - `'parLine shows what the level has'`:
    - `{ timeSec: 4, moves: 1 }` → `'0:04.0 içinde · 1 hamlede'`;
    - `{ moves: 2 }` → `'2 hamlede'`;
    - `undefined` → `null`.

  In `e2e/smoke.spec.ts`, `'wide screens show the goal panel; phones do not'`:
  - at 1280×720, `goto('./?debug')` → text `'Topu deliğe sok'` visible and button `'Tekrar'` visible in the bottom bar;
  - at 390×844 both are hidden.
  - Extend the screenshot test to also shoot `menu-portrait.png`, `menu-landscape.png`, `grid-portrait.png` (after winning level 1, via `#/` and `#/world/1`).

- [ ] **Step 2: Run to verify they fail**
  Run: `npx vitest run tests/format.test.ts`
  Expected: FAIL (`goalLines` missing).

- [ ] **Step 3: Implement** as in Interfaces.

- [ ] **Step 4: Verify the whole plan**
  Run: `npm test > .superpowers/t7.log 2>&1; tail -4 .superpowers/t7.log; npx tsc --noEmit && npm run build && NODE_PATH=$(npm root -g) npm run e2e`
  Expected:
  - unit tests all pass;
  - `tsc` silent, build succeeds;
  - e2e all pass.
  Then read the screenshots in `e2e/__shots__/`: the menu shows the logo over a board, the grid shows 3 tiles with codes, and the landscape screenshot shows both side panels.

- [ ] **Step 5: Commit and push** `feat: desktop side panels, logo, screen transitions`, then push to `main` with the retry loop and check CI:
  `gh run list --repo egesudo/tilt-game --limit 1`
  Expected: `completed success`.

---

### Task 8: Telefon testi (kullanıcıyla)

Send the user this checklist (in Turkish) with the link https://egesudo.github.io/tilt-game/:

- a. İlk açılış (gizli sekmede aç): 1 saniye içinde seviye 1'de misin, menü araya girmiyor mu?
- b. Seviye 1'i bitir, sekmeyi kapatıp adresi `#` olmadan yeniden aç: menü ve arkadaki demo nasıl hissettiriyor?
- c. Dünya seçimi ve seviye ızgarası: yıldızlar, kilitler ve kodlar okunuyor mu?
- d. Telefonun geri tuşu ya da hareketi her seferinde bir üst ekrana dönüyor mu, uygulamadan atmıyor mu?
- e. Ayarlar → Dil → English: her şey İngilizce oldu mu? Geri Türkçe'ye dön.
- f. Ayarlar → Azaltılmış efekt: menü demosu duruyor mu, oyun daha sade mi?

Their feedback may change only `CONFIG.ui` values and CSS spacing or sizes. Run `npm test` after each change. Commit as `tune: ui shell from device test`.
