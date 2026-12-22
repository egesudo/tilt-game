# TILT! Plan 1 — Temel ve Çekirdek His — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Telefonda jiroskopla, masaüstünde klavye/fareyle oynanabilen, GitHub Pages'te yayında olan, 3 öğretici seviyeli dikey bir TILT! dilimi.

**Architecture:** Fizik + kurallar DOM'suz bir `Simulation` içinde (Node'da test edilebilir; ileride çözen bot ve hayalet de bunu kullanır). `Game` = `Simulation` + Three.js `Renderer` + `InputManager`. Preact yalnızca HUD/overlay; oyun döngüsü Preact'i tetiklemez, HUD sinyallerle 10 Hz güncellenir.

**Tech Stack:** Vite 8, TypeScript 7, Preact 11 + @preact/signals 2, three 0.188, @dimforge/rapier3d-compat 0.21, vitest 5, Playwright (ortamda kurulu), GitHub Actions + Pages.

**Spec:** `docs/superpowers/specs/2026-12-22-tilt-design.md`

## Yol haritası (bu plan 1/7)

| Plan | Kapsam | Spec bölümleri |
|---|---|---|
| **1 (bu)** | İskelet, CI/Pages, eğim modeli, fizik, döngü, render, girişler, seviye şeması, delikler, kurallar, hamle, HUD, 3 öğretici seviye | 3, 5.1–5.4, 5.5 (duvar/blok/delik), 5.9, 6.1–6.2, 7.2–7.3, 7.7 |
| 2 | Engeller ve malzemeler, hedef türleri, yıldız, dünyalar | 5.5, 5.6 |
| 3 | Hayalet kaydı/codec, rekor, çözüm hayaleti, menü demosu, çözen bot | 5.7, 7.6 |
| 4 | Arayüz kabuğu: ekranlar, ikonlar, logo, i18n, ses, titreşim, efektler | 6 |
| 5 | 30 seviye tasarımı + bot doğrulaması + par | 5.8 |
| 6 | Sandbox 1.0 | 5.10 |
| 7 | PWA, performans bütçesi, erişilebilirlik, v1.0 | 7.4, 7.5, 6.8 |

## Global Constraints

- Barındırma: GitHub Pages, Vite `base: '/tilt-game/'`.
- Hiçbir analitik, telemetri veya ağ isteği yok (fontlar `@fontsource` ile paket içinde).
- Sabit fizik adımı 1/120 s, kare başına en fazla 8 adım.
- Top: yarıçap 0.3, sürtünme 0.5, sekme 0.25, angularDamping 0.15, linearDamping 0.05, CCD açık, kütle ≈ 1.0.
- Duvar sekmesi 0.35. Cam kapak duvar yüksekliğinin 0.3 üstünde.
- Eğim hızı en fazla 200°/s; `maxTiltDeg` varsayılan 45, kesin üst sınır 90.
- Görsel eğim = gerçek eğim × 0.35.
- Delik: düzlemsel hız < 2.4 ve merkez delik yarıçapı içinde → yakalama; yarıçap × 1.3 içinde zayıf çekim.
- Jiroskop: kazanç 2.0, ölü bölge 1.5°, düşük geçiren α = 0.25. Dokunmatik joystick tam eğim 90 px.
- Hamle: eğim > 3° olunca başlar, 250 ms boyunca ≤ 3° kalınca biter; dokunmatikte parmak iner = hamle.
- Varsayılan masa 10 × 16. Seviye koordinatı: `[x, y]`, x sağa, y ekranın üstüne; fizik/dünya: `(x, h, −y)`, y yukarı.
- Renk tokenları ve fontlar spec 6.1–6.2'deki değerlerle birebir.
- Dokunma hedefi ≥ 48 px, metin ≥ 12 px, kontrast ≥ 4.5:1.
- Bütün ayar değerleri `src/game/config.ts` içinde; başka yerde sihirli sayı yok.

## Review Focus

1. **Jiroskop izni reddedilir / sensör yok** → sessizce dokunmatiğe düşer, izin düğmesi tekrar tekrar çıkmaz (Task 6 testi `falls back to touch when permission denied`).
2. **Sekme arka plana alınıp 30 s sonra dönülür** → döngü en fazla 8 adım atar, süre sayacı sıçramaz (Task 4 testi `huge frame delta is clamped`).
3. **Oyun ortasında yön/boyut değişimi** → kamera masayı yeniden sığdırır, jiroskop eşlemesi yeni ekran açısına göre doğru kalır (Task 5 `fits board in portrait and landscape`, Task 6 `maps axes for screen angle 90/180/270`).
4. **Dokunmatikte ikinci parmak** → yok sayılır, joystick ilk parmağı izler (Task 6 `ignores second pointer`).
5. **Yeniden başlatma spam'i (R'ye art arda / batma animasyonu sırasında)** → sızan gövde yok, dünya gövde sayısı sabit (Task 8 `restart 50 times keeps body count`).

---

## Dosya yapısı (bu planda oluşanlar)

```
package.json, tsconfig.json, vite.config.ts, index.html, .gitignore
.github/workflows/deploy.yml
src/main.tsx                       uygulama girişi, Rapier init, <App/>
src/ui/tokens.css                  renk/tipografi/boşluk tokenları + global kurallar
src/ui/App.tsx                     canvas + HUD + overlay yerleşimi (dikey/yatay)
src/ui/hud/TopBar.tsx, BottomBar.tsx, TiltGauge.tsx, ResultOverlay.tsx,
          MotionPermission.tsx, QuickSettings.tsx
src/game/config.ts                 bütün ayar değerleri
src/game/types.ts                  ortak tipler
src/game/engine/tilt.ts            eğim vektörü matematiği (saf)
src/game/engine/loop.ts            sabit adım akümülatörü
src/game/engine/renderer.ts        Three.js sahne, ışık, kamera, mesh senkronu
src/game/engine/camera.ts          kamera sığdırma (saf + three)
src/game/physics/world.ts          Rapier dünyası, masa, duvarlar, kapak, toplar
src/game/level/schema.ts           LevelData tipleri
src/game/level/validate.ts         okunur hata listesi
src/game/objects/wall.ts, block.ts, hole.ts   fizik + mesh fabrikaları
src/game/rules/capture.ts          delik yakalama kararı (saf)
src/game/rules/moves.ts            MoveCounter
src/game/sim/simulation.ts         Simulation (fizik + kurallar + eğim), DOM'suz
src/game/input/keyboard.ts, pointer.ts, gyro.ts, manager.ts
src/game/game.ts                   Game facade (Simulation + Renderer + Input + döngü)
src/game/store/settings.ts         sürümlü localStorage ayarları
src/levels/w1-01.json, w1-02.json, w1-03.json, index.ts
tests/…                            vitest (Node) testleri
e2e/smoke.spec.ts                  Playwright
```

---

### Task 1: İskelet, tokenlar, CI ve Pages

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/main.tsx`, `src/ui/App.tsx`, `src/ui/tokens.css`, `.github/workflows/deploy.yml`, `tests/smoke.test.ts`
- Modify: `README.md`

**Interfaces:**
- Produces: npm scripts `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `e2e` (`playwright test --trace off`), `preview`. CSS değişkenleri: `--bg --surface --board --board-edge --wall --accent --on-accent --trap --text --text-muted --star --ghost --success --ice --sand --rubber`, `--font-display` (Nunito), `--font-body` (DM Sans), `--space-1..7` (4,8,12,16,24,32,48 px), `--radius-card: 20px`, `--radius-pill: 999px`.

- [ ] **Step 1:** `npm i three @dimforge/rapier3d-compat preact @preact/signals @fontsource/nunito @fontsource/dm-sans` ve `npm i -D vite typescript vitest @preact/preset-vite @types/three @playwright/test`. Doğrula: `node -e "require('playwright')"` hata vermemeli; `@playwright/test` ortamdaki Chromium'u bulamazsa `playwright.config.ts` içinde `launchOptions.executablePath: '/opt/pw-browsers/chromium'`.
- [ ] **Step 2:** `tests/smoke.test.ts`: test altyapısının çalıştığını gösteren tek test (`expect(1 + 1).toBe(2)`). `npm test` → PASS.
- [ ] **Step 3:** `index.html`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `lang="tr"`, `theme-color #F4F1EA`, tek `<div id="app">`. `tokens.css`: spec 6.1 hex'leri, `html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none;background:var(--bg);color:var(--text);font-family:var(--font-body)}`, oyun alanında `touch-action:none; user-select:none; -webkit-touch-callout:none`, `env(safe-area-inset-*)` dolgu değişkenleri. `main.tsx` fontların 500/700 (DM Sans) ve 800/900 (Nunito) ağırlıklarını import eder.
- [ ] **Step 4:** `vite.config.ts`: `base: '/tilt-game/'`, preact preset, `test: { environment: 'node', include: ['tests/**/*.test.ts'] }`.
- [ ] **Step 5:** `deploy.yml`: `on: push: branches: [main]` + `workflow_dispatch`; `permissions: pages: write, id-token: write, contents: read`; job: checkout → setup-node 22 (npm cache) → `npm ci` → `npm test` → `npm run build` → `actions/upload-pages-artifact` (`dist`) → `actions/deploy-pages`.
- [ ] **Step 6:** Doğrula: `npm run build` → `dist/index.html` içinde `/tilt-game/` önekli asset yolları.
- [ ] **Step 7:** README: oyunun tek paragraf tanımı, `npm run dev/test/build`, canlı adres. Commit + push: `chore: scaffold vite/ts/preact, tokens, pages deploy`. Doğrula: `gh run list -R egesudo/tilt-game -L 1` → workflow tetiklendi (Pages kaynağı "GitHub Actions" seçilmediyse deploy adımı başarısız olur; kullanıcıya hatırlat).

---

### Task 2: Ayar dosyası ve eğim modeli

**Files:**
- Create: `src/game/config.ts`, `src/game/types.ts`, `src/game/engine/tilt.ts`
- Test: `tests/tilt.test.ts`

**Interfaces:**
- Produces:
  - `types.ts`: `type Vec2 = [number, number]`; `interface Vec3 { x: number; y: number; z: number }`; `interface TiltInput { x: number; y: number; engaged: boolean }` (x,y ∈ [−1,1]; x>0 top sağa, y>0 top ekranın üstüne yuvarlanır).
  - `TiltVec = { x: number; y: number }` — açı vektörü (radyan). Büyüklüğü = toplam eğim, yönü = masanın alçalan yönü (masa düzleminde, seviye koordinatında).
  - `targetTilt(input: TiltInput, maxTiltRad: number): TiltVec` — `(x,y)·max`, büyüklük `max`'a kırpılır.
  - `stepTilt(current: TiltVec, target: TiltVec, dt: number, maxSpeedRad: number): TiltVec` — hedefe doğru en fazla `maxSpeed·dt` ilerler.
  - `gravityFromTilt(t: TiltVec, g: number): Vec3` — θ=|t|, d=t/θ: `{ x: g·sinθ·dx, y: −g·cosθ, z: −g·sinθ·dy }` (θ=0 → `{0,−g,0}`).
  - `visualRotation(t: TiltVec, factor: number): { axis: Vec3; angle: number }` — `axis = normalize(cross(up, dWorld))`, `dWorld = (dx, 0, −dy)`, `angle = θ·factor`.
  - `CONFIG` nesnesi: Global Constraints'teki bütün sayılar (adlar: `physicsDt, maxStepsPerFrame, ballRadius, ballFriction, ballRestitution, ballAngularDamping, ballLinearDamping, wallRestitution, lidGap, maxTiltSpeedDeg, defaultMaxTiltDeg, hardMaxTiltDeg, visualTiltFactor, captureSpeed, holePullRadiusFactor, holePullForce (2.0), gyroGain, gyroDeadzoneDeg, gyroAlpha, joystickRadiusPx, moveThresholdDeg, moveReleaseMs, gravity (9.81)`).

- [ ] **Step 1: Failing testler** (`tests/tilt.test.ts`):
  - `zero tilt gives straight-down gravity`: `gravityFromTilt({x:0,y:0}, 9.81)` ≈ `{0,−9.81,0}`.
  - `90° right tilt puts gravity fully in-plane`: `gravityFromTilt({x:π/2,y:0},9.81)` → x≈9.81, y≈0, z≈0.
  - `tilt toward top maps to −z`: `{x:0,y:0.5}` → z < 0, x ≈ 0.
  - `gravity magnitude is always g`: rastgele 20 vektörde |g| ≈ 9.81.
  - `targetTilt clamps total magnitude`: `targetTilt({x:1,y:1,engaged:true}, π/4)` büyüklüğü ≈ π/4.
  - `stepTilt is rate limited`: (0,0)→(π/2,0), dt=0.1, max=200° → x ≈ 20° (rad); büyük dt'de hedefi aşmaz.
  - `visual rotation lowers the right side`: `{x:0.5,y:0}` → axis ≈ (0,0,−1), angle ≈ 0.5·0.35.
- [ ] **Step 2:** `npx vitest run tests/tilt.test.ts` → FAIL (modül yok).
- [ ] **Step 3:** `config.ts`, `types.ts`, `tilt.ts` imzalarıyla uygula.
- [ ] **Step 4:** Testler PASS.
- [ ] **Step 5:** Commit: `feat(engine): tilt vector model and config`.

---

### Task 3: Fizik dünyası (masa, duvarlar, kapak, toplar)

**Files:**
- Create: `src/game/physics/world.ts`
- Test: `tests/physics.test.ts`

**Interfaces:**
- Consumes: `CONFIG`, `Vec3`.
- Produces:
  - `initPhysics(): Promise<void>` (RAPIER.init bir kez, idempotent).
  - `class PhysicsWorld { constructor(board: { width: number; depth: number; wallHeight: number }); setGravity(g: Vec3): void; step(): void; addBall(id: string, pos: Vec3): void; removeBall(id: string): void; getBall(id: string): { pos: Vec3; vel: Vec3; rot: { x,y,z,w } } | undefined; applyForce(id: string, f: Vec3): void; resetBall(id: string, pos: Vec3): void; addStaticBox(center: Vec3, halfExtents: Vec3, rotY: number, restitution?: number): void; get bodyCount(): number; dispose(): void }`.
  - Zemin üst yüzeyi y=0. Dört duvar masa sınırının dışında, iç yüzleri tam sınırda. Kapak `wallHeight + lidGap` yüksekliğinde. Dünya timestep `CONFIG.physicsDt`.

- [ ] **Step 1: Failing testler** (Node, gerçek Rapier; `beforeAll(initPhysics)`):
  - `ball rests on a level board`: 2 s adım → konum değişimi < 0.01.
  - `ball rolls downhill with realistic acceleration`: 30° sağa yerçekimi, 1 s → x ≈ ½·(g·sin30/1.4)·1² ± %15 (yuvarlanan küre).
  - `90° tilt for 5 s keeps ball inside board`: her yön için (+x, −x, +y, −y) |x| ≤ w/2, |z| ≤ d/2, 0 < y ≤ wallHeight + lidGap.
  - `fast ball does not tunnel through wall`: hız 40 birim/s duvara doğru, 1 s → sınırın içinde.
  - `removeBall frees the body`: ekle/çıkar → `bodyCount` başlangıçla aynı.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Uygula. Hız ayarı için `RigidBody.setLinvel` kullanan test-yardımcısı `setBallVelocity(id, v)` da eklenir (public, ileride seviye editörü test oynatmada kullanır).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(physics): rapier board world with walls, lid and balls`.

---

### Task 4: Sabit adımlı döngü

**Files:**
- Create: `src/game/engine/loop.ts`
- Test: `tests/loop.test.ts`

**Interfaces:**
- Produces:
  - `advance(accumulator: number, frameDt: number, stepDt: number, maxSteps: number): { steps: number; accumulator: number }` — saf; `maxSteps` aşılırsa artan birikim atılır (accumulator < stepDt).
  - `class Loop { constructor(step: (dt: number) => void, render: (alpha: number) => void); start(): void; stop(): void; get running(): boolean }` — `requestAnimationFrame`, `document.visibilitychange` gizliyken durur, görünür olunca zaman damgasını sıfırlayarak devam eder.

- [ ] **Step 1: Failing testler:** `exact frame gives exact steps` (frameDt = 2·stepDt → 2 adım, acc 0); `remainder carries over`; `huge frame delta is clamped` (frameDt = 30 → steps = 8, accumulator < stepDt).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(engine): fixed-timestep loop`.

---

### Task 5: Seviye şeması, doğrulayıcı, delik/duvar/blok fabrikaları

**Files:**
- Create: `src/game/level/schema.ts`, `src/game/level/validate.ts`, `src/game/objects/wall.ts`, `src/game/objects/block.ts`, `src/game/objects/hole.ts`, `src/game/objects/index.ts`
- Test: `tests/validate.test.ts`

**Interfaces:**
- Produces (`schema.ts`, spec 7.3):
```ts
type BallColor = 'silver' | 'coral' | 'blue' | 'green' | 'yellow';
interface LevelData {
  schemaVersion: 1; id: string; name: { tr: string; en: string }; author?: string;
  board: { width: number; depth: number; wallHeight: number; maxTiltDeg: number; gravityScale?: number };
  balls: { id: string; pos: Vec2; color?: BallColor }[];
  holes: { id: string; pos: Vec2; radius: number; kind: 'goal' | 'trap'; color?: BallColor }[];
  objects: LevelObject[];
  goal: { type: 'allBallsInGoals' };
  par?: { moves?: number; timeSec?: number };
  hint?: { tr: string; en: string };
}
type LevelObject =
  | { id: string; type: 'wall'; pos: Vec2; size: Vec2; rotDeg: number; height?: number }
  | { id: string; type: 'block'; pos: Vec2; size: Vec2; rotDeg: number; height: number };
```
  - `validateLevel(data: unknown): { ok: true; level: LevelData } | { ok: false; errors: { path: string; message: string }[] }`. Mesajlar İngilizce anahtar + okunur metin (UI çevirisi Plan 4).
  - `boardToWorld(p: Vec2, h: number): Vec3` → `{x: p[0], y: h, z: −p[1]}` (`objects/index.ts`).
  - Her nesne dosyası: `addPhysics(world: PhysicsWorld, obj): void` ve `createMesh(obj, mats: Materials): THREE.Object3D`. `hole.ts` fizik eklemez (zemin katı); yalnızca mesh: koyu çukur disk + halka (goal: `--accent` halka, trap: `--trap`).

- [ ] **Step 1: Failing testler:** geçerli örnek seviye → ok; `no balls` → hata `balls`; `no goal hole` → hata `holes`; `object outside board`; `overlapping holes` (merkezler arası < r1+r2); `unknown object type`; `maxTiltDeg > 90` hatası; `null`/sayı/string girdi çökmeden hata.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula (elle yazılmış doğrulayıcı, bağımlılık yok). **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(level): schema, validator and wall/block/hole factories`.

---

### Task 6: Girişler (klavye, dokunmatik joystick, jiroskop, yönetici)

**Files:**
- Create: `src/game/input/keyboard.ts`, `pointer.ts`, `gyro.ts`, `manager.ts`, `src/game/store/settings.ts`
- Test: `tests/input.test.ts`, `tests/settings.test.ts`

**Interfaces:**
- Produces:
  - `gyroToTilt(beta: number, gamma: number, screenAngle: 0|90|180|270, neutral: { beta: number; gamma: number }, s: { gain: number; deadzoneDeg: number; maxTiltDeg: number; invertX: boolean; invertY: boolean }): { x: number; y: number }` — dβ, dγ nötre göre; eşleme: 0 → (dγ, −dβ); 90 → (−dβ, dγ); 180 → (−dγ, dβ); 270 → (dβ, −dγ); ölü bölge çıkarılır, `·gain / maxTiltDeg`, [−1,1] kırpılır.
  - `lowPass(prev: number, next: number, alpha: number): number`.
  - `joystickToTilt(dx: number, dy: number, radiusPx: number): { x: number; y: number }` — ekran dy aşağı pozitif → y = −dy/r; büyüklük 1'e kırpılır.
  - `class PointerJoystick { constructor(el: HTMLElement); read(): { x: number; y: number; active: boolean; origin?: {x,y} }; dispose() }` — yalnızca ilk `pointerId`.
  - `class KeyboardTilt { constructor(target: Window); read(dt: number): { x: number; y: number; active: boolean }; dispose() }` — WASD/oklar, 0.25 s'de tam değere yumuşak artış.
  - `class GyroTilt { needsPermission(): boolean; requestPermission(): Promise<'granted'|'denied'>; calibrate(): void; read(): { x: number; y: number } | null; dispose() }`.
  - `type ControlMode = 'auto' | 'gyro' | 'touch'`; `class InputManager { constructor(el: HTMLElement, settings: Settings); get activeSource(): 'gyro' | 'touch' | 'keyboard'; read(dt: number): TiltInput; calibrate(): void; setMode(m: ControlMode): void; onPermissionNeeded(cb: () => void): void; requestGyro(): Promise<void> }` — `engaged`: dokunmatikte parmak basılı; diğerlerinde |eğim| > `moveThresholdDeg`.
  - `settings.ts`: `interface Settings { v: 1; controlMode: ControlMode; sensitivity: number; invertX: boolean; invertY: boolean; gyroGain: number }`, `loadSettings(storage: Storage): Settings`, `saveSettings(storage, s)`; anahtar `tilt.settings.v1`; bozuk JSON → varsayılan.

- [ ] **Step 1: Failing testler:**
  - `gyro neutral gives zero`; `deadzone swallows small jitter` (dγ=1° → x=0).
  - `maps axes for screen angle 0/90/180/270` (spec eşlemesi, her biri için bir assert).
  - `gain 2 reaches full tilt at half the phone angle` (maxTilt 45, dγ = 22.5°+deadzone → x ≈ 1).
  - `invert flips sign`; `output clamped to [-1,1]`.
  - `joystick full deflection at radius`, `joystick up is positive y`.
  - `ignores second pointer` (PointerJoystick'e sahte PointerEvent'lerle: ilk id hareket eder, ikinci id'nin olayları değeri değiştirmez — `happy-dom` yerine el, `EventTarget` + `getBoundingClientRect` taklidiyle).
  - `falls back to touch when permission denied` (InputManager: `requestPermission` → 'denied' ⇒ `activeSource === 'touch'` ve `onPermissionNeeded` ikinci kez çağrılmaz).
  - settings: `round-trips`, `corrupt JSON returns defaults`.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. iOS: `DeviceOrientationEvent.requestPermission` varsa `needsPermission() === true`. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(input): gyro, touch joystick, keyboard and input manager`.

---

### Task 7: Delik yakalama ve hamle sayacı

**Files:**
- Create: `src/game/rules/capture.ts`, `src/game/rules/moves.ts`
- Test: `tests/capture.test.ts`, `tests/moves.test.ts`

**Interfaces:**
- Produces:
  - `evaluateHole(ball: { pos: Vec3; vel: Vec3 }, hole: { pos: Vec2; radius: number }, c: { captureSpeed: number; pullRadiusFactor: number; pullForce: number }): { kind: 'capture' } | { kind: 'pull'; force: Vec3 } | { kind: 'none' }` — düzlemsel mesafe/hız (x,z); çekim merkeze doğru, büyüklük `pullForce·(1 − dist/(r·factor))`.
  - `class MoveCounter { constructor(releaseMs: number); update(engaged: boolean, dtMs: number): void; get count(): number; reset(): void }` — "serbest" durum, engaged=false ≥ releaseMs sürünce; serbestken engaged=true → count++.

- [ ] **Step 1: Failing testler:** `slow ball inside radius is captured`; `fast ball inside radius only gets pulled`; `ball outside pull radius is untouched`; `pull points toward hole centre`; moves: `first engage counts one`, `brief release under 250 ms does not count again`, `release 250 ms then engage counts two`, `releaseMs 0 counts every touch`.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(rules): hole capture and move counter`.

---

### Task 8: Simulation (fizik + eğim + kurallar, DOM'suz)

**Files:**
- Create: `src/game/sim/simulation.ts`
- Test: `tests/simulation.test.ts`

**Interfaces:**
- Consumes: `PhysicsWorld`, `targetTilt/stepTilt/gravityFromTilt`, `evaluateHole`, `MoveCounter`, nesne fabrikalarının `addPhysics`'i, `LevelData`.
- Produces:
```ts
type SimStatus = 'ready' | 'playing' | 'won' | 'failed';
type SimEvent =
  | { type: 'ballCaptured'; ballId: string; holeId: string; kind: 'goal' | 'trap' }
  | { type: 'levelWon'; timeMs: number; moves: number }
  | { type: 'levelFailed'; reason: 'trap'; timeMs: number; moves: number };
class Simulation {
  constructor(level: LevelData);
  step(input: TiltInput): SimEvent[];      // tam bir CONFIG.physicsDt adımı
  restart(): void;                          // <200 ms; statik collider'lar korunur
  get status(): SimStatus; get timeMs(): number; get moves(): number; get tilt(): TiltVec;
  balls(): { id: string; pos: Vec3; rot: {x,y,z,w}; captured: boolean; color?: BallColor }[];
  get physics(): PhysicsWorld;              // test/diagnostik
  dispose(): void;
}
```
  - Süre ilk hamlede başlar (`ready` → `playing`); `won/failed` sonrasında `step` fizik ilerletmez, olay üretmez.
  - Yakalanan top fizikten çıkarılır; `captured: true` kalır (renderer batma animasyonunu oynatır).
  - Kazanma: bütün toplar goal deliğinde. Kaybetme: herhangi bir top trap deliğinde.

- [ ] **Step 1: Failing testler** (test seviyesi kodda: 10×16, top (0,−6), goal (0,6) r 0.55, trap (3,0) r 0.5):
  - `starts ready and timer waits for first move`.
  - `holding up eventually wins` (input y=1 engaged, en fazla 20 s simülasyon → `levelWon`, moves = 1).
  - `rolling into a trap fails` (topu (3,−3)'e koy, y=1 → `levelFailed`).
  - `no events after won`.
  - `restart resets ball, timer, moves and status`.
  - `restart 50 times keeps body count` (`physics.bodyCount` sabit).
  - `deterministic within one runtime` (aynı girdi dizisi iki kez → aynı son konum, 1e-6).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(sim): headless simulation with tilt, holes and win/lose`.

---

### Task 9: Renderer ve kamera

**Files:**
- Create: `src/game/engine/camera.ts`, `src/game/engine/renderer.ts`
- Test: `tests/camera.test.ts`

**Interfaces:**
- Consumes: `visualRotation`, nesne `createMesh`'leri, `Simulation.balls()`.
- Produces:
  - `fitCamera(camera: THREE.PerspectiveCamera, board: { width: number; depth: number; wallHeight: number }, aspect: number, opts: { pitchDeg: 30; margin: 0.08 }): void` — kamera masanın merkezine bakar, dikeyden 30° oyuncuya doğru eğik; masanın 8 köşesi (duvar üstleri dahil) `project()` sonrası NDC'de |x|,|y| ≤ 1 − margin, mesafe ikili aramayla en küçük değer.
  - `class Renderer { constructor(canvas: HTMLCanvasElement); setLevel(level: LevelData): void; render(sim: Simulation): void; resize(w: number, h: number, dpr: number): void; dispose(): void }` — pixelRatio ≤ 2; masa grubu `visualRotation(sim.tilt, CONFIG.visualTiltFactor)` ile döner; tek yönlü ışık (PCFSoft, 1024 gölge haritası) + yarım küre ortam ışığı; malzemeler token renklerinden (`--board`, `--wall`…, `MeshStandardMaterial`, top `metalness 1, roughness 0.2` + basit ortam haritası `RoomEnvironment`); yakalanan top 300 ms'de deliğe batar ve küçülür.

- [ ] **Step 1: Failing test:** `fits board in portrait and landscape` (aspect 9/19.5 ve 16/9 için bütün köşeler NDC içinde; mesafeyi %10 azaltınca en az bir köşe dışarıda).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(render): three.js renderer with board framing`.

---

### Task 10: Game facade, HUD ve öğretici seviyeler

**Files:**
- Create: `src/game/game.ts`, `src/ui/hud/*.tsx`, `src/levels/w1-01.json`, `w1-02.json`, `w1-03.json`, `src/levels/index.ts`, `tests/levels.test.ts`, `e2e/smoke.spec.ts`, `playwright.config.ts`
- Modify: `src/ui/App.tsx`, `src/main.tsx`

**Interfaces:**
- Consumes: `Simulation`, `Renderer`, `Loop`, `InputManager`, `loadSettings`.
- Produces:
  - `class Game { constructor(canvas: HTMLCanvasElement, inputEl: HTMLElement, settings: Settings); loadLevel(level: LevelData): void; restart(): void; pause(): void; resume(): void; calibrate(): void; on(cb: (e: SimEvent) => void): () => void; readonly hud: { status: Signal<SimStatus>; timeMs: Signal<number>; moves: Signal<number>; tiltDeg: Signal<{ x: number; y: number; total: number }>; source: Signal<'gyro'|'touch'|'keyboard'> }; dispose(): void }` — HUD sinyalleri 10 Hz'de yazılır.
  - `levels/index.ts`: `export const WORLD1: LevelData[]` (doğrulanmış, sıralı).
  - `?debug` sorgusu: `window.__tilt = game` ve fps/eğim/hız paneli.
- HUD (spec 6.4): üst çubuk [Duraklat] · seviye kodu `1-1` · süre `0:12.3` (tabular-nums); alt çubuk hamle sayacı + `TiltGauge` (gerçek açı, 44 px su terazisi). Yatay (aspect > 1.1): bilgiler masanın soluna/sağına geçer. `ResultOverlay`: kazanma "Harika!" / kayıp "Tekrar dene", birincil düğme mercan (Sonraki / Tekrar), ikincil Tekrar; R tuşu ve düğme `restart()`. `MotionPermission`: `onPermissionNeeded` olunca tek kart: "Hareket kontrolünü aç". `QuickSettings` (dişli): kontrol modu, hassasiyet, X/Y ters, Kalibre et. Öğretici ipucu: seviyenin `hint` metni ilk 4 s, Seviye 2'de topun delik üstünden hızlı geçişinde "Yavaşla", Seviye 3'te ilk tuzakta tek satır. Metinler bu planda TR sabit; çeviri anahtarına dönüşümü Plan 4.
- Seviyeler (spec 5.9; masa 10×16, maxTilt 45):
  - `w1-01` "Eğ / Tilt": top (0,−6), goal (0,6.6) r 0.6 (arkasında duvar = doğal durdurucu).
  - `w1-02` "Yavaş gir / Ease in": top (0,−6), goal (0,2) r 0.55, arkası açık.
  - `w1-03` "Kaçın / Dodge": top (−3,−6), goal (3,6) r 0.55, düz hatta trap (0,0) r 0.6, ortada kısa bir yönlendirme duvarı.

- [ ] **Step 1: Failing testler (`tests/levels.test.ts`):** `every world-1 level validates`; `each level is solvable by its scripted input` — `tests/levels/solutions.ts` içinde seviye başına `[tMs, x, y][]` anahtar kareleri; `Simulation` ile oynatılır → `levelWon` (en fazla 30 s); `w1-02 cannot be won by holding full tilt` (y=1 sabit 20 s → kazanmaz; dersin anlamı bu).
- [ ] **Step 2:** FAIL. **Step 3:** Seviyeleri ve çözüm anahtar karelerini yaz (anahtar kareler elle ayarlanır, testi geçene kadar). **Step 4:** PASS.
- [ ] **Step 5:** Game + HUD + App'i bağla. `main.tsx`: `await initPhysics()` öncesinde nötr yükleme ekranı (bg rengi + "TILT!" Nunito 900).
- [ ] **Step 6: e2e** (`e2e/smoke.spec.ts`, Chromium, `?debug`): (a) dikey 390×844 ve yatay 1280×720 ekran görüntüsü (`deviceScaleFactor: 2`, `e2e/__shots__/`); (b) w1-01'de `ArrowUp` 6 s basılı → "Harika!" görünür; (c) R → süre 0:00.0. Çalıştır: `npm run e2e` → 3 test PASS. Ekran görüntülerine bakıp spec 6.4 yerleşimiyle karşılaştır.
- [ ] **Step 7:** `npm test && npm run build` → PASS. Commit + push: `feat: playable tutorial slice with HUD`. Doğrula: `gh run watch -R egesudo/tilt-game` → başarılı; `curl -sI https://egesudo.github.io/tilt-game/` → 200.

---

### Task 11: Telefon testi ve his ayarı (kullanıcıyla)

- [ ] **Step 1:** Kullanıcıya canlı adres + kontrol listesi: Android Chrome ve iPhone Safari'de (a) izin kartı/otomatik jiroskop, (b) düz tutunca top duruyor, (c) telefonu çevirince yönler doğru, (d) Kalibre et, (e) izin reddi → dokunmatik, (f) sayfa kaymıyor/yakınlaşmıyor, (g) üç seviye bitiyor, (h) akıcılık (`?debug` fps).
- [ ] **Step 2:** Geri bildirime göre yalnızca `config.ts` değerleri değişir (eğim hızı, görsel katsayı, kazanç, yakalama hızı); her değişiklikte `npm test` PASS. Commit: `tune: feel values from device test`.

---

## Self-review notları
- Spec kapsamı: 5.1–5.4, 5.5 (duvar/blok/delik), 5.9, 6.1–6.2 ve 6.4 (yalnız HUD), 7.2–7.3, 7.7 bu planda. Diğerleri yol haritasındaki planlara atandı.
- Tip tutarlılığı: `TiltInput` (Task 2) → `InputManager.read` (Task 6) → `Simulation.step` (Task 8); `TiltVec` → `visualRotation` (Task 9); `SimEvent` → `Game.on` (Task 10).
- Bilinçli erteleme: `Settings` henüz ses/dil/hayalet alanı içermez. Plan 4, `v: 2` ve göç fonksiyonuyla genişletir.
