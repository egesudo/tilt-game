# TILT! Plan 6 — Gerçek Ahşap Oyuncak ve Mekânlar — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tahta gerçek taranmış ahşapla gerçek bir labirent oyuncağı gibi görünür. Oyun yıldızla açılan üç gerçek mekânda (bulutların üstü, dağ başı, uzay) oynanır: seçici, açılma kutlaması, açılış ve kazanma kamera hareketi, mekâna göre ışık ve ortam sesi.

**Architecture:**
- CC0 görüntüler bir kez indirilir, sıkıştırılır ve `public/assets/` altında depoya girer (GitHub Pages onları sunar); `src/game/look/assets.ts` adları, kaynakları ve lisansları tutar.
- Ahşap dokuları tembel yüklenir. Yüklenene kadar bugünkü kodla üretilen dokular kullanılır, oyun beklemez.
- `src/game/places/` saf mantığı tutar: mekân listesi, eşikler, kayıt, açılma. `src/game/engine/place.ts` sahneyi kurar: panorama, ışık, bulut denizi ya da yıldızlar. Yalnızca seçili mekân yüklenir.
- Kamera hareketi saf bir poz işlevidir (`src/game/engine/intro.ts`); renderer her karede onu uygular.
- Ortam sesi, Plan 4b ses motorunda kodla sentezlenir (`src/game/audio/ambience.ts`) ve müzik kaydırıcısına bağlıdır.

**Tech Stack:** Plan 1–5 ile aynı. Yeni geliştirme bağımlılığı: `sharp` (yalnızca görüntü dönüştürme betiği için; oyuna girmez).

**Spec:** `docs/superpowers/specs/2026-12-24-wood-and-places-design.md`. Ana belge: `2026-12-22-tilt-design.md`.

## Global Constraints

- Oynanış, fizik, seviyeler, oyun kamerası açısı değişmez. `src/game/sim/*`, `src/game/physics/*`, `src/game/rules/*` (yalnızca `unlock.ts` yorumu hariç), `src/levels/*.json` değişmez.
- Boyut bütçesi (spec §8.1):
  - `public/assets/wood/` toplam ≤ 3 MB;
  - her `public/assets/places/<id>/` ≤ 4 MB.
- Yalnızca CC0 ya da kamu malı görüntü. Her dosyanın kaynağı ve lisansı `assets.ts`'te.
- Mekânlar ve eşikler (toplam yıldız):
  - `sky` (Bulutların üstü / Above the clouds) 0;
  - `mountain` (Dağ başı / Mountain top) 15;
  - `space` (Uzay / Space) 40.
- Kayıt anahtarı `tilt.place.v1`. Bozuk, bilinmeyen ya da kilitli değer `sky` okunur. Eski anahtarlara dokunulmaz.
- Yıldızlar hiçbir seviyeyi kilitlemez. Kilitli mekân yalnızca seçilemez.
- Kamera hareketi:
  - seviye açılışında uzak açıdan oyun açısına 1500 ms;
  - kazanınca oyun açısından uzak açıya 1200 ms;
  - yeniden başlatmada (`restart`) ve `reducedEffects` açıkken hiç oynamaz;
  - dokunuş, tuş ya da eğme girdisi hareketi bitirir;
  - fizik ve girdi hareket sırasında da çalışır (oyun beklemez).
- Ortam sesi müzik kaydırıcısına (`musicVolume`) ve sekme gizlenince susmaya bağlıdır. Ses dosyası indirilmez.
- Türkçe ve İngilizce metinler. Analitik yok.
- **Yayın:** doğrudan `main`'e itilir, pull request yok. Her commit şu satırlarla biter:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01XnjRuMy9tcf648A4vFLdzF
  ```
- **Token tasarrufu** (kullanıcı isteği): çıktılar süzülür, gereksiz okuma yok.
- **Her mekân bitince** telefon boyutunda (390×844, `deviceScaleFactor: 2`) açılış ve oyun ekran görüntüleri kullanıcıya gönderilir; beklemeden devam edilir.

## Review Focus

1. **Mekân yüklenirken hızlıca başka mekâna geçmek:** eski yükleme sonradan bitip yanlış mekânı göstermemeli.
   - Test: Task 3, `'a late load for a place no longer chosen is dropped'`.
2. **Görüntü yüklenemezse** (çevrimdışı, 404): oyun düz arka planla oynanabilir kalmalı, hata ekranı yok.
   - Test: Task 3, `'a failed load keeps the flat backdrop and reports no error'`.
3. **Mekân değiştirirken bellek sızıntısı:** eski dokular ve geometriler serbest bırakılmalı.
   - Test: Task 3 e2e, `'switching places keeps texture memory flat'` (`__tilt.debugMemory()`).
4. **Bozuk ya da kilitli kayıt:** `sky` açılmalı.
   - Test: Task 2, `'a stored place that is unknown or locked reads as sky'`.
5. **Kamera hareketi oyunu geciktirmemeli:** hareket sırasında eğmek topu hemen yuvarlamalı ve hareketi bitirmeli.
   - Test: Task 4, `'an input during the intro ends it at once'`.

---

### Task 1: Gerçek ahşap

**Files:**
- Create: `scripts/fetch-assets.mjs`, `src/game/look/assets.ts`, `src/game/look/wood.ts`, `public/assets/wood/*`, `tests/assets.test.ts`, `tests/wood.test.ts`
- Modify: `package.json` (`"assets": "node scripts/fetch-assets.mjs"`, dev dep `sharp`), `src/game/objects/materials.ts`, `src/game/objects/box.ts` (dünya ölçekli UV), `src/game/objects/board.ts` (zemin UV), `src/game/engine/renderer.ts` (ahşap yükleme çağrısı)

**Interfaces:**
- Produces:
  - `ASSETS: { wood: AssetSet; places: Record<PlaceId, AssetSet> }`;
  - `AssetSet { files: { path: string; source: string; license: 'CC0' | 'public domain' }[] }`;
  - `woodUv(faceW: number, faceH: number, along: 'u' | 'v'): [number, number]` (repeat, grain along the face's long side; one texture tile = `WOOD_TILE` = 2 world units);
  - `loadWood(tier: Tier, load: (url: string) => Promise<THREE.Texture>): Promise<WoodTextures>`;
  - `applyWood(mats: Materials, wood: WoodTextures): void` (board, terrain, wall, block, frame, ramp; vernik: `MeshPhysicalMaterial` clearcoat 0.3 on the high tier, roughness map on both).

- [ ] **Step 1: Write the failing tests.**
  - `tests/assets.test.ts`:
    - `'wood assets fit the 3 MB budget'`;
    - `'every place fits the 4 MB budget'` (passes trivially until Tasks 3–5 add files);
    - `'every asset file exists and names a CC0 or public-domain source'`.
  - `tests/wood.test.ts`:
    - `'grain runs along the long side'`: `woodUv(8, 0.4, …)` repeat on the long axis = 4, short ≈ 0.2;
    - `'one tile spans two world units'`;
    - `'applyWood puts the scanned maps on every wooden surface and keeps metal and holes'`.
- [ ] **Step 2: Run** `npx vitest run tests/assets.test.ts tests/wood.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement.**
  - `fetch-assets.mjs` reads `assets.ts`'s source list, downloads from Poly Haven (`ash_veneer`: Diffuse, nor_gl, Rough at 2k), converts with `sharp` to WebP (colour quality 82; normal and roughness quality 90), writes `public/assets/wood/`. High tier 2k, low tier 1k (both stored).
  - Board and boxes get world-scaled UVs.
- [ ] **Step 4: Run** `npm run assets`, `npm test`, `npm run build`. Expected: all pass; wood ≤ 3 MB.
- [ ] **Step 5:** Screenshot (level 1-7, phone size) → send to the user. Commit `feat: real scanned wood on the board`, push.

### Task 2: Mekân verisi ve kayıt

**Files:**
- Create: `src/game/places/places.ts`, `src/game/store/place.ts`, `tests/places.test.ts`
- Modify: `src/game/rules/unlock.ts` (yalnızca yorum: yıldızlar mekân açar, seviye değil), `src/i18n/strings.ts`

**Interfaces:**
- Produces:
  - `type PlaceId = 'sky' | 'mountain' | 'space'`;
  - `PLACES: readonly { id: PlaceId; stars: number }[]` (sırasıyla 0, 15, 40);
  - `unlockedPlaces(totalStars: number): PlaceId[]`;
  - `newlyUnlocked(starsBefore: number, starsAfter: number): PlaceId[]`;
  - `starsToUnlock(id: PlaceId, totalStars: number): number` (0 when open);
  - `loadPlace(storage: Storage, totalStars: number): PlaceId`;
  - `savePlace(storage: Storage, id: PlaceId): void`.
- Strings: `place.title` 'Mekân'/'Place'; `place.sky` 'Bulutların üstü'/'Above the clouds'; `place.mountain` 'Dağ başı'/'Mountain top'; `place.space` 'Uzay'/'Space'; `place.locked` '{n} yıldız daha'/'{n} more stars'; `place.new` 'Yeni mekân: {name}!'/'New place: {name}!'.

- [ ] **Step 1: Write the failing tests** (`tests/places.test.ts`):
  - `'places open at 0, 15 and 40 stars'`;
  - `'newlyUnlocked names only the places crossed'` (14→15 → mountain; 10→45 → mountain, space; 20→21 → none);
  - `'a stored place that is unknown or locked reads as sky'`;
  - `'a chosen place survives a reload'`;
  - `'blocked storage reads as sky and saving does not throw'`.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`. Expected: all pass. Commit `feat: places unlocked by stars`, push.

### Task 3: Mekân sahnesi — bulutların üstü

**Files:**
- Create: `src/game/engine/place.ts`, `src/game/engine/placeLoader.ts`, `public/assets/places/sky/*`, `tests/place-loader.test.ts`, `e2e/places.spec.ts`
- Modify: `src/game/engine/renderer.ts` (`setPlace`), `src/game/game.ts` (`setPlace` forwarded), `src/game/look/assets.ts`, `scripts/fetch-assets.mjs`

**Interfaces:**
- Consumes: `PlaceId` (Task 2).
- Produces:
  - `PlaceLoader` with `choose(id: PlaceId): void`, `onReady(cb: (id: PlaceId, scene: PlaceAssets) => void)`, `dispose()`. Only the latest choice is delivered; a failed load delivers nothing and leaves the flat backdrop. Fetchers are injected, so it is testable in node.
  - `Renderer.setPlace(id: PlaceId): void` and `Game.setPlace(id)`.
  - Each place sets: `scene.background` (equirect backdrop), `scene.environment` (from a 1k HDR via PMREM), sun direction, colour and intensity, and its own extras.
- Sky:
  - backdrop and environment from a CC0 sky-only panorama (candidate `kloofendal_48d_partly_cloudy_puresky`; pick a vivid blue one and show the user);
  - a cloud sea under the board: a large disc with a CC0 cloud texture and soft alpha, drifting slowly (high tier only; the low tier gets a still one).

- [ ] **Step 1: Write the failing tests.**
  - `tests/place-loader.test.ts`:
    - `'a late load for a place no longer chosen is dropped'`;
    - `'a failed load keeps the flat backdrop and reports no error'`;
    - `'choosing the shown place again loads nothing'`;
    - `'dispose drops a load in flight'`.
  - `e2e/places.spec.ts`:
    - `'the sky place shows on level open'` (`__tilt.placeShown()` → `'sky'` after load);
    - `'switching places keeps texture memory flat'` (sky→mountain→sky ×3; textures count back within +2).
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `npm run build`, the places e2e. Expected: all pass; sky ≤ 4 MB.
- [ ] **Step 5:** Screenshots → user. Commit `feat: the sky place`, push.

### Task 4: Kamera açılış ve kazanma hareketi

**Files:**
- Create: `src/game/engine/intro.ts`, `tests/intro.test.ts`
- Modify: `src/game/engine/renderer.ts`, `src/game/game.ts`, `src/game/engine/camera.ts` (uzak poz)

**Interfaces:**
- Produces:
  - `type CameraMove = { kind: 'intro' | 'outro'; startMs: number; durMs: number }`;
  - `farPose(board: BoardSpec, aspect: number): Pose` (the board in the middle of the place, horizon in view);
  - `blendPose(from: Pose, to: Pose, t: number): Pose` (ease-in-out; t clamped to 0..1);
  - `moveFor(reason: 'open' | 'restart' | 'won', reducedEffects: boolean): CameraMove | null` (`open` → intro 1500, `won` → outro 1200, `restart` → null, reduced → null);
  - `Game` ends a running intro on any pointer, key or tilt input.

- [ ] **Step 1: Write the failing tests** (`tests/intro.test.ts`):
  - `'level open plays a 1.5 s intro, a win a 1.2 s outro'`;
  - `'restart and reduced effects play nothing'`;
  - `'the blend starts far, ends on the play pose and eases'`;
  - `'an input during the intro ends it at once'` (Game with a fake clock: input at 300 ms → pose equals the play pose on the next frame; the ball has moved).
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.** The menu demo plays no intro.
- [ ] **Step 4: Run** `npm test`, the shell e2e. Expected: all pass (existing tests that win quickly still pass because the intro never blocks). Commit `feat: camera intro and win pull-back`, push.

### Task 5: Dağ başı ve uzay

**Files:**
- Create: `public/assets/places/mountain/*`, `public/assets/places/space/*`
- Modify: `src/game/engine/place.ts`, `src/game/look/assets.ts`, `scripts/fetch-assets.mjs`, `e2e/places.spec.ts`

- Mountain: a real CC0 mountain-top panorama (candidates `pizzo_pernice`, `kiara_8_sunset`); low warm sun; its own ground half shows under the board.
- Space:
  - a CC0 or public-domain star and galaxy panorama (candidate: NASA Deep Star Maps). If its host is blocked, ask for that one host with `update_environment`;
  - cold, low key light and dark shadows; no cloud sea.

- [ ] **Step 1: Write the failing e2e test** `'each place loads and shows'` (mountain and space, `placeShown()`). Run it. Expected: FAIL.
- [ ] **Step 2: Implement.**
- [ ] **Step 3: Run** `npm test` (budgets), the places e2e. Expected: pass.
- [ ] **Step 4:** Screenshots of both → user. Commit `feat: mountain and space places`, push.

### Task 6: Seçici, kutlama ve ortam sesi

**Files:**
- Create: `src/ui/screens/PlacePicker.tsx`, `src/game/audio/ambience.ts`, `tests/ambience.test.ts`
- Modify: `src/ui/screens/Menu.tsx` ("Mekân" düğmesi), `src/ui/router.ts` (`#/places`), `src/ui/App.tsx` (seçim, kayıt, kutlama, demo mekânı), `src/game/audio/engine.ts` (`setAmbience(id | null)`), `src/game/feel/director.ts`, `e2e/places.spec.ts`

**Interfaces:**
- Consumes: `unlockedPlaces`, `newlyUnlocked`, `starsToUnlock`, `loadPlace`, `savePlace` (Task 2); `Game.setPlace` (Task 3).
- Produces:
  - route `{ name: 'places' }` (ancestors `[MENU]`);
  - `ambienceSpec(id: PlaceId): AmbienceSpec` (pure: noise band, gain, drone pitch, bird rate);
  - `AudioEngine.setAmbience(id: PlaceId | null)` on the music bus with `fadeIn`;
  - the director turns ambience on with the music rule (unlocked, musicVolume > 0, not hidden).
- Celebration: after a `levelWon` whose new total crosses a threshold, show the `place.new` toast for 2.5 s, switch to that place and save it.

- [ ] **Step 1: Write the failing tests.**
  - `tests/ambience.test.ts`:
    - `'each place has its own ambience'`;
    - `'ambience follows the music rule'` (director: musicVolume 0 or hidden → off).
  - `e2e/places.spec.ts`:
    - `'the picker shows three places, locked ones with stars to go'`;
    - `'picking an open place switches it and survives a reload'`;
    - `'crossing 15 stars celebrates and switches to the mountain'` (seed 14 stars, win 1-1 with keys or autopilot);
    - `'a locked card cannot be picked'`.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `npm run build`, full e2e. Expected: all pass. Commit `feat: place picker, unlock celebration and ambience`, push; CI success.

### Task 7: Telefon testi ve kapanış (kullanıcıyla)

- Send the spec §10 checklist (a–f).
- Feedback may change asset choices, light, budgets within limits, durations and ambience levels. After each change, run `npm test` and the places e2e. Commit `tune: wood and places from device test`.
- Then update the memory resume note.
