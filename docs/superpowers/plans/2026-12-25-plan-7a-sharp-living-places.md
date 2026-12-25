# Plan 7a — Net ve canlı mekânlar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mekânların telefonda net görünmesi, kenar tırtığının gitmesi ve her mekânın canlı çevresel animasyonlarla yaşaması.

**Architecture:**
- Her mekân iki **ön plaka** (backplate) kazanır: oyun pozu ve uzak poz için birer düz (gnomonik) görüntü. Bunlar 16k HDR'dan derleme zamanında kesilir ve kameranın ardında büyük, kameraya göre konumlanan dörtgenler olarak çizilir. Panorama yansıma ve geri kalan yönler için kalır.
- Canlılık, saf bir zamanlayıcı ("life" tarifi) ile ona bağlı ucuz 3D katmanlardan oluşur. Katmanlar plakanın önünde, tahtanın arkasında kalır.
- Tırtık için kalite merdiveni (governor) incelir, yüksek basamak 3× çözünürlüğe kadar çıkar, düşük basamakta FXAA eklenir.

**Tech Stack:** TypeScript, three 0.188 (`three/examples/jsm/postprocessing` FXAA), Preact signals, vitest (node), Playwright; derleme betiği Node + sharp.

**Spec:** `docs/superpowers/specs/2026-12-25-living-places-and-race-design.md`, §4. Ortak bölümler: §1–3, §6–7.

## Global Constraints

- Yalnızca CC0 varlıklar. Her dosya `ASSETS` içinde `{path, source, license: 'CC0'}` olarak listelenir.
- Asla analitik yok. Arka uç yok. Çevrimdışı çalışır. Ön plaka ya da animasyon yüklenemezse oyun aynen sürer, hata ekranı çıkmaz.
- Mekân başına ek varlık ≤ 2 MB (webp). Önce panorama gelir, ön plaka arkadan yüklenir.
- Ön plaka hedefi derece başına ≥ 40 piksel. Görüntü kenarı ≤ 4096.
- "Efektleri azalt" açıkken hiçbir animasyon oynamaz. Yüksek basamak tam, düşük basamak yarı yoğunluk.
- Hiçbir animasyon tahtanın önünden geçmez ve topu örtmez.
- Animasyonların payı orta telefonda ≤ 1 ms GPU.
- Kalite merdiveni: 3 → 2,5 → 2 → 1,75 → 1,5 (yüksek), sonra 1,5 → 1,25 (düşük). Cihaz çözünürlüğü ≥ 2 ise 1,25'in altına inilmez. MSAA kalır. Etkin çözünürlük < 2 ve düşük basamakta FXAA açılır.
- Testle önce. Doğrudan `main` dalına, PR yok. Her karar ledger'a.
- Commit sonu:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01XnjRuMy9tcf648A4vFLdzF
  ```

## Review Focus

1. **Gökyüzü kayması ile plaka uyumu:** sayfa saatlerce açık kalınca bile plaka panoramadan kaymaz. Kayma, mekânın gösterildiği andan sayılan ±4°'lik bir salınımdır (Task 4 testi).
2. **Kalite düşüşü ya da basamak değişimi:** plaka ve animasyon katmanları kaybolmaz, iki kez eklenmez, sızıntı yapmaz (Task 4 ve 5 testleri).
3. **Sekme gizlenip dönünce ya da uzun duraklama:** animasyon zamanlayıcısı birikmiş olayları bir anda patlatmaz. Kayıp zaman atlanır (Task 5 testi).
4. **Mekânı hızlıca değiştirmek:** eski mekânın plakası ve katmanları yeni mekânda görünmez ve serbest bırakılır (Task 4 ve 5 testleri).
5. **Yatay (masaüstü) ekran ve menü demosu:** plaka görüş alanını tam kaplar, kenarda bulanık panorama şeridi kalmaz (Task 2 ölçüm kapsamı, Task 4 hizalama testi).

---

### Task 1: Kalite merdiveni, FXAA ve ölçüm satırı

**Files:**
- Modify: `src/game/config.ts` (`look.tiers.high.maxDpr: 3`)
- Modify: `src/game/engine/quality.ts`
- Modify: `src/game/engine/renderer.ts`
- Modify: `src/game/game.ts`
- Modify: `src/ui/App.tsx` (debug satırı)
- Test: `tests/quality.test.ts` (mevcut dosyaya ekle)

**Interfaces:**
- Produces:
  - `LADDER` sırası: high 3, high 2.5, high 2, high 1.75, high 1.5, low 1.5, low 1.25, low 1.
  - `QualityGovernor(start, deviceDpr)` aynı imza. Cihaz çözünürlüğü ≥ 2 iken low 1 basamağını hiç seçmez.
  - `QualityGovernor.lastDropFps: number | null`.
  - `needsFxaa(tier: Tier, effectiveDpr: number): boolean` (quality.ts). Değeri `tier === 'low' && effectiveDpr < 2`.
  - `Renderer.quality` artık `{ tier, dprCap, effectiveDpr, fxaa }` döner.

- [ ] **Step 1: Write the failing tests**
  - `'the ladder steps 3 → 2.5 → 2 → 1.75 → 1.5 on the high tier, then low 1.5 → 1.25'`: deviceDpr 3, governor her pencerede yavaş besleniyor. `state` sırası `[3,2.5,2,1.75,1.5]` high, sonra `[1.5,1.25]` low.
  - `'a sharp-screen phone never drops below 1.25'`: deviceDpr 3, 20 yavaş pencere sonra `state` `{tier:'low', dprCap:1.25}`.
  - `'a 1× screen may reach 1'`: deviceDpr 1, son durum `dprCap` 1. Etkisiz basamaklar atlanır.
  - `'fxaa only on the low tier below 2×'`:
    - `needsFxaa('low',1.5)` true.
    - `needsFxaa('low',2)` false.
    - `needsFxaa('high',1.5)` false.
  - `'the last drop remembers its fps'`: 30 fps ile düşür, `lastDropFps` 30 olur.
- [ ] **Step 2: Run** `npx vitest run tests/quality.test.ts`. Expected: FAIL (yeni basamaklar ve `needsFxaa` yok).
- [ ] **Step 3: Implement**
  - Merdiven ve `needsFxaa` yukarıdaki gibi.
  - Renderer FXAA'yı `EffectComposer` + `RenderPass` + `ShaderPass(FXAAShader)` ile yalnız `needsFxaa` true iken kurar. Composer ilk gerektiğinde kurulur, `dispose` onu da serbest bırakır.
  - Debug satırı biçimi: `{fps} fps · {tier} ×{effectiveDpr}{fxaa?' fxaa':''} · {source}`. Düşüş olduysa sona ` · ↓{lastDropFps}` eklenir.
- [ ] **Step 4: Run** `npm test`. Expected: PASS. Ardından `npm run build` ve `NODE_PATH=$(npm root -g) npx playwright test e2e/smoke.spec.ts --trace off`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: finer quality ladder up to 3x, FXAA on the low tier, clearer debug line`

### Task 2: Plaka geometrisi ve görüş alanı ölçümü

**Files:**
- Create: `src/game/places/plate.ts` (saf matematik)
- Create: `src/game/places/plate-views.json` (ölçülen, commit edilir)
- Create: `e2e/measure-views.spec.ts` (yalnız `MEASURE=1` ile çalışır, aksi hâlde `test.skip`)
- Modify: `src/game/engine/renderer.ts` (debug: `viewCorners()`)
- Test: `tests/plate.test.ts`

**Interfaces:**
- Produces (plate.ts):
  - `type Dir = [number, number, number]`.
  - `equirectUv(d: Dir): [u, v]`: three'nin background örneklemesiyle aynı formül. `u = atan2(d.z, d.x)/(2π) + 0.5`, `v = asin(clamp(d.y))/π + 0.5`.
  - `equirectDir(u, v): Dir`: `equirectUv`'nin tersi.
  - `interface PlateView { yawDeg: number; pitchDeg: number; hFovDeg: number; vFovDeg: number }`: dünya uzayında, mekân dönüşü hariç.
  - `plateFrame(v: PlateView): { forward: Dir; right: Dir; up: Dir; halfW: number; halfH: number }`: gnomonik çerçeve. `halfW = tan(hFov/2)`.
  - `platePixelDir(v: PlateView, px: number, py: number, w: number, h: number): Dir`.
  - `fitView(dirs: Dir[], marginDeg: number): PlateView`: yönleri kapsayan en küçük gnomonik görüş.
- Produces (json): `{ "play": PlateView, "far": PlateView }`.
- Produces (renderer): `viewCorners(): Dir[]`. Mevcut kameranın 4 köşe ve 4 kenar ortası ışınları, dünya uzayında.

- [ ] **Step 1: Write the failing tests**
  - `'equirectDir and equirectUv round-trip'`: 50 rastgele (u ∈ [0.01,0.99], v ∈ [0.02,0.98]). Fark < 1e-9.
  - `'equirectUv matches three: +x is u 0.5, +z is u 0.75, up is v 1'`.
  - `'the plate centre pixel looks along forward'`: `platePixelDir(v, w/2, h/2, w, h)` ≈ `plateFrame(v).forward`.
  - `'the plate corners sit at the field of view'`: sol üst köşe ile forward arasındaki yatay açı ≈ `hFovDeg/2`.
  - `'fitView covers every direction with its margin'`: rastgele bir yön bulutunda her yön, `fitView(dirs, 5)` görüşünün içinde ve en az 5° içeride (gnomonik koordinatla).
- [ ] **Step 2: Run** `npx vitest run tests/plate.test.ts`. Expected: FAIL (modül yok).
- [ ] **Step 3: Implement** `plate.ts`. Ayrıca renderer'a `viewCorners()` eklenir: `camera.updateMatrixWorld()` sonrası NDC köşeler unproject edilir. Bu, yalnız `?debug` ile `__tilt.renderer` üzerinden kullanılır.
- [ ] **Step 4: Run** `npx vitest run tests/plate.test.ts`. Expected: PASS.
- [ ] **Step 5: Measure.** `e2e/measure-views.spec.ts` şunları dolaşır:
  - 30 seviye (`?debug&level=`),
  - iki pencere: 390×844 dikey ve 1280×720 yatay,
  - menü demosu (`#/`),
  - her durumda oyun pozu ve `startCameraMove('won', false)` ile uzak poz.

  Oyun ve uzak köşe yönlerini ayrı toplar, `fitView(..., 6)` ile `plate-views.json` yazar.

  Run: `npm run build && MEASURE=1 NODE_PATH=$(npm root -g) npx playwright test e2e/measure-views.spec.ts --trace off`. Expected: dosya yazılır. Her görüşün `hFovDeg` ve `vFovDeg` değeri < 120. Değilse ledger'a karar yazılır ve görüş ikiye bölünür.
- [ ] **Step 6: Commit** `feat: plate geometry and measured plate views`

### Task 3: 16k HDR'dan ön plakaların derlenmesi

**Files:**
- Create: `scripts/lib/rgbe.mjs` (Radiance .hdr çözücü, RLE dahil)
- Create: `scripts/lib/tone.mjs` (ton eğrisi uydurma)
- Modify: `package.json` (`"assets": "node --experimental-strip-types scripts/fetch-assets.mjs"`; Node 22.24). Betik `src/game/places/plate.ts`'i doğrudan içe aktarır, tek kaynak. `plate.ts` bu yüzden yalnız tip sözdizimi kullanır (enum yok) ve hiçbir şey içe aktarmaz.
- Modify: `scripts/fetch-assets.mjs` (`PLATE_JOBS`)
- Modify: `src/game/look/assets.ts` (plaka dosyaları)
- Test: `tests/hdr-tools.test.ts`, `tests/assets.test.ts` (bütçe)

**Interfaces:**
- Consumes: `plateFrame`, `platePixelDir`, `equirectUv`, `plate-views.json` (Task 2).
- Produces:
  - `decodeRGBE(buf: Uint8Array): { width, height, data: Float32Array }`.
  - `fitToneCurve(hdr: Float32Array, ref: Uint8Array, channels = 3): (x: number, c: number) => number`. Kanal başına monoton bir LUT: log-HDR'ın 256 kutusunda referansın medyanı alınır, sonra monotonlaştırılır.
  - Çıktı dosyaları: `public/assets/places/<id>/<id>_plate_{play,far}.webp`.
  - Yeni alan: `PlaceScene.plates: { play: string; far: string }` (site tabanına göre yol).

- [ ] **Step 1: Write the failing tests**
  - `'decodes a hand-made run-length RGBE image'`: 8×2 piksellik bir buffer, başlık + RLE satırları. Bilinen float değerler ±1e-6.
  - `'decodes flat (non-RLE) scanlines'`: genişlik < 8 olan bir görüntü.
  - `'the tone fit recovers a known curve'`: `ref = 255·(x/(1+x))^(1/2.2)` ile üretilmiş çiftler. Uydurulan eğrinin hatası ≤ 2/255.
  - `'the tone fit is monotonic'`: gürültülü çiftlerde çıktı azalmaz.
  - `assets.test.ts`: `'each place stays within its plate budget'`: her mekânın iki plaka dosyasının toplamı ≤ 2 MB ve hepsi CC0 olarak listelenmiş.
- [ ] **Step 2: Run** `npx vitest run tests/hdr-tools.test.ts tests/assets.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** çözücü ve ton uydurma. Ardından `PLATE_JOBS`, mekân başına şu adımları izler:
  1. 16k HDR'ı (`https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/16k%2B/<asset>_16k.hdr`) geçici bir klasöre indirir.
  2. Çözer.
  3. 8k tonemap'li JPG ile ton eğrisini uydurur. HDR, 2×2 ortalamayla 8k'ya indirilir.
  4. 16384 genişlikte uint8 equirect üretir.
  5. Mevcut mekân işlevini (`cloudSea`, `asIs`, `deepSpace`) W=16384'te çalıştırır.
  6. Her `PlateView` için piksel başına `platePixelDir` → `equirectUv` → çift doğrusal örnekleme yapar. Çözünürlük `ceil(hFov × 40)` × `ceil(vFov × 40)`, en fazla 4096 kenar.
  7. Webp kalitesini bütçeye sığana kadar 82'den 5'er düşürür (en az 60).
  8. Geçici HDR'ı siler.

  8k JPG ile 2×2 ortalaması arasında ortalama mutlak hata > 6/255 ise o mekân için kaynak 8k JPG olur. Betik bunu yazdırır, ledger'a karar düşülür.
- [ ] **Step 4: Run** `NODE_USE_ENV_PROXY=1 npm run assets -- plate`. Expected: üç mekân için 6 dosya, mekân başına toplam ≤ 2 MB. Sonra `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: sharp backplates cut from 16k HDR for each place`

### Task 4: Ön plakanın gösterimi, salınan kayma

**Files:**
- Create: `src/game/engine/backplate.ts`
- Modify: `src/game/places/scenes.ts` (`plates`; `driftDegPerSec` yerine `swayDeg` ve `swayPeriodSec`)
- Modify: `src/game/engine/renderer.ts`
- Test: `tests/backplate.test.ts`, `e2e/places.spec.ts` (yeni testler)

**Interfaces:**
- Consumes: `PlateView`, `plateFrame` (Task 2); plaka dosyaları (Task 3); `PlaceLoader` (Plan 6).
- Produces:
  - `placeYawDeg(scene: PlaceScene, shownAtMs: number, nowMs: number, tier: Tier): number`. Değeri `rotationDeg + (tier==='high' ? swayDeg·sin(2π·(now−shownAt)/(swayPeriodSec·1000)) : 0)`. Gökyüzü için `swayDeg` 4, `swayPeriodSec` 90; diğer mekânlarda 0.
  - `class Backplate { constructor(view: PlateView, tex: THREE.Texture); mesh: THREE.Mesh; update(camPos: THREE.Vector3, yawDeg: number): void; dispose(): void }`.
    - Dörtgen kameradan 150 birim uzakta, `forward` yönünde, `2·halfW·150 × 2·halfH·150` boyutundadır.
    - `depthWrite:false`, `depthTest:true`.
    - Kenarda %6'lık bir alfa geçişi vardır (shader ya da alfa haritası).
    - `yawDeg` ile dünya Y ekseni etrafında döner. Arka plan dönüşüyle aynı işaret kullanılır.
  - Renderer: yer gösterilince iki plakanın yüklenmesini başlatır (`PlaceLoader` deseniyle, en son seçim kazanır). Gelirse gösterir. 404 olursa panorama kalır. Mekân değişince ve `dispose` olunca serbest bırakır.
  - Debug: `__tilt.renderer.platesShown(): number` ve `setPlatesVisible(on: boolean)`.

- [ ] **Step 1: Write the failing tests**
  - `'the sky sways at most 4° and never drifts away'`: `placeYawDeg` 0..10 saat aralığında 1000 örnekte her zaman `rotationDeg ± 4` içinde.
  - `'the sway counts from when the place was shown'`: `shownAt = now` iken değer tam `rotationDeg`.
  - `'the low tier holds still'`: low tier'da hep `rotationDeg`.
  - `'a plate spans its field of view at its distance'`: `Backplate` mesh'inin genişliği `2·tan(hFov/2)·150` ±1e-6.
  - e2e `'each place shows both plates'`: her mekânda `platesShown()` sonunda 2.
  - e2e `'a missing plate keeps the panorama and no error'`: `page.route('**/*_plate_*.webp', r => r.abort())`. Mekân gösterilir, `platesShown()` 0, sayfa hatası yok.
  - e2e `'the plate lines up with the panorama'`: gökyüzünde uzak poz ve `?quality=low` ile iki ekran görüntüsü alınır, biri plaka açık biri `setPlatesVisible(false)`. İkisi 64×36'ya küçültülür, sırasıyla `sharp` ile bulanıklaştırılır ve ortalama mutlak fark < 8/255 olmalıdır.
  - e2e `'switching places keeps texture memory flat'` (mevcut): plakalarla birlikte de geçer.
- [ ] **Step 2: Run** `npx vitest run tests/backplate.test.ts`, ardından `npm run build && NODE_PATH=$(npm root -g) npx playwright test e2e/places.spec.ts --trace off`. Expected: yeni testler FAIL.
- [ ] **Step 3: Implement** yukarıdaki arayüz. Renderer `render()` içinde iki plakayı her karede `update(camera.position, yaw)` ile günceller. `scene.backgroundRotation.y` aynı `placeYawDeg` değerini kullanır. Eski `driftDegPerSec` kaldırılır. Bu, Plan 6'nın ertelenen "kayma sayfa açılışından sayılıyor" küçük sorununu kapatır.
- [ ] **Step 4: Run** `npm test` ve places e2e. Expected: PASS.
- [ ] **Step 5: Commit** `feat: show the sharp backplates in front of the panorama; the sky sways instead of drifting`

### Task 5: Canlılık çerçevesi ve ortam ses ipuçları

**Files:**
- Create: `src/game/places/life/life.ts` (saf tarif ve zamanlayıcı)
- Create: `src/game/places/life/layer.ts` (katman arayüzü)
- Create: `src/game/engine/lifeHost.ts` (katmanları sahneye bağlar)
- Modify: `src/game/engine/renderer.ts`
- Modify: `src/game/audio/ambience.ts`
- Modify: `src/game/audio/engine.ts`
- Modify: `src/game/feel/director.ts`
- Modify: `src/game/game.ts`
- Test: `tests/life.test.ts`, `tests/ambience.test.ts` (ekle), `e2e/life.spec.ts`

**Interfaces:**
- Produces:
  - `type LifeEventKind = 'birds' | 'eagle' | 'meteor' | 'rock'`.
  - `interface LifeEffect { id: string; everySec?: [number, number]; count?: number }`: sürekli efekt için `count`, aralıklı olay için `everySec` (min, maks).
  - `lifeFor(place: PlaceId, tier: Tier, reduced: boolean): LifeEffect[]`.
    - `reduced` ise `[]`.
    - `low` ise her `count` yarıya iner (yukarı yuvarlanır) ve her aralık 2 katına çıkar.
  - `class LifeClock { constructor(effects: LifeEffect[], seed: number); tick(nowMs: number): { id: string; kind?: LifeEventKind }[] }`.
    - Aralıklı olayları tohumlu rastgelelikle zamanlar.
    - İki tick arası > 1000 ms ise kayıp zaman atlanır: olay patlaması olmaz, bir sonraki olay yeniden zamanlanır.
  - `interface LifeLayer { readonly id: string; object: THREE.Object3D; update(nowMs: number, camPos: THREE.Vector3, yawDeg: number): void; trigger?(nowMs: number): void; dispose(): void }`.
  - `class LifeHost { setPlace(id: PlaceId | null, tier: Tier, reduced: boolean): void; update(nowMs, camPos, yawDeg): LifeEventKind[]; dispose(): void }`.
    - Katmanlar bir fabrika kaydından (`registerLife(place, factory)`) kurulur. Task 6–8 bu kayda ekler.
    - Katmanlar plakanın önünde, kameradan 60–140 birim uzaktadır. `depthTest:true`, `depthWrite:false`.
  - `FeelOut.ambienceCue(kind: LifeEventKind): void`.
    - Müzik veriyolunda kısa ve kısık bir sentez sesi çalar.
    - `'rock'` sessizdir: taş uzakta.
    - Müzik açık değilse hiçbir şey çalmaz.
  - Debug (`?debug`, `__tilt.renderer`):
    - `lifeLayers(): string[]`,
    - `lifeActive(id: string): number` (o katmanda şu an hareket eden öğe sayısı),
    - `triggerLife(id: string): void`,
    - `setLifeVisible(on: boolean): void`,
    - `freezeLife(ms: number | null): void`,
    - `boardRect(): {x,y,w,h}` (tahtanın ekran dikdörtgeni, CSS pikseli).

- [ ] **Step 1: Write the failing tests**
  - `'reduced effects bring no life'`: `lifeFor(p,'high',true)` her mekânda `[]`.
  - `'the low tier halves life'`: `count` yarı (yukarı yuvarlanır), `everySec` 2 kat.
  - `'events come at their intervals'`: `everySec [8,15]` ile 10 dakikalık 16 ms tikleri. Her ardışık olay aralığı 8–15 s.
  - `'a long gap fires nothing late'`: 60 s'lik bir boşluktan sonraki ilk tick en fazla 1 olay döndürür.
  - `'the clock is seeded'`: aynı tohum, aynı olay zamanları.
  - ambience: `'life cues play only while music may'`. Müzik kapalıyken `ambienceCue` motor çağrısı yapmaz. Bu, director testindeki sahte `FeelOut` ile doğrulanır.
  - e2e `'life never covers the board'`:
    1. `freezeLife(5000)`.
    2. İki ekran görüntüsü: `setLifeVisible(true)` ve `false`.
    3. Tahtanın ekran dikdörtgeninde (`__tilt.renderer` debug ile verilen `boardRect()`) pikseller aynı olmalı (fark 0, ya da FXAA kapalıyken ≤ 1/255).
  - e2e `'reduced effects stop all life'`: ayarlardan "Efektleri azalt" açılır, `lifeLayers()` `[]` olur.
  - e2e `'switching places leaves no old layers'`: gökyüzü → uzay. `lifeLayers()` yalnız uzay kimlikleri.
- [ ] **Step 2: Run** `npx vitest run tests/life.test.ts tests/ambience.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** yukarıdaki arayüz.
  - Bu görevde kayıt boştur: `LifeHost` hiçbir katman kurmaz. e2e testleri boş katman listesiyle geçer; kapsama testi Task 6'da doluluk kazanır.
  - Renderer, `showPlace`, `setQuality` ve "efektleri azalt" değişiminde `lifeHost.setPlace` çağırır.
  - `update` dönen olayları `onLifeEvent` ile oyuna verir. Oyun bunları `feel.ambienceCue`'ya iletir.
- [ ] **Step 4: Run** `npm test`, build, `e2e/life.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: place life clock, layer host and ambience cues`

### Task 6: Bulutların üstü canlanıyor

**Files:**
- Create: `src/game/places/life/sky.ts`
- Modify: `scripts/fetch-assets.mjs` (bulut kartı dokuları)
- Modify: `src/game/look/assets.ts`
- Test: `tests/life.test.ts` (ekle), `e2e/life.spec.ts` (ekle)

**Interfaces:**
- Consumes: `LifeLayer`, `registerLife`, `LifeEffect` (Task 5).
- Produces (`lifeFor('sky','high',false)`):
  - `{id:'cloudBanks', count: 18}`: tahtanın altında ve yanlarında, 3 derinlikte yavaş geçen yumuşak bulut kartları. Doku, bulut denizinin maskesinden 4 adet 512×256 webp (`assets/places/sky/cloud_{0..3}.webp`) olarak derlemede kesilir. Kartlar ekrandan çıkınca karşı taraftan yeniden girer.
  - `{id:'veil', everySec:[25,45]}`: tahtanın arkasında kalarak ekran boyunca 6 s'de süzülen ince bir bulut tülü.
  - `{id:'birds', everySec:[20,40]}` (olay `'birds'`): ufukta 5–9 siluetlik V düzeni. Kanat çırpma, dokuda 2 kareli bir animasyondur.
  - `{id:'sunGlow', count:1}`: güneş yönünde 0,15 Hz'de nefes alan yumuşak halka.

- [ ] **Step 1: Write the failing tests**
  - `'the sky has clouds, a veil, birds and a sun glow'`: kimlik kümesi ve değerler yukarıdaki gibi.
  - e2e `'the sky comes alive'`: gökyüzünde `lifeLayers()` dört kimliği içerir. İki ekran görüntüsü 1 s arayla (uzak poz, life görünür) farklıdır: plaka hareketsiz olduğu hâlde ortalama fark > 0.5/255.
- [ ] **Step 2: Run** Expected: FAIL.
- [ ] **Step 3: Implement**
  - Katmanlar `InstancedMesh` ya da tek `Points`/`Mesh` ile kurulur: katman başına en fazla 2 çizim çağrısı.
  - Bulut kartları arka planla aynı yaw'a göre döner. Böylece salınımla birlikte hareket ederler.
  - Görünüm, telefon ekran görüntüsüyle (390×844, yüksek basamak) kontrol edilir ve kullanıcıya gönderilir.
- [ ] **Step 4: Run** `npm test`, build, life e2e. Expected: PASS.
- [ ] **Step 5: Commit** `feat: sky life — passing cloud banks, a veil, birds and a breathing sun`

### Task 7: Dağ başı canlanıyor

**Files:**
- Create: `src/game/places/life/mountain.ts`
- Create: `src/game/places/life/mountain-paths.json` (elle yerleştirilmiş taş izleri)
- Test: `tests/life.test.ts` (ekle), `e2e/life.spec.ts` (ekle)

**Interfaces:**
- Consumes: Task 5 arayüzleri; `platePixelDir`, `plate-views.json` (Task 2) — izleri plaka pikseli olarak tutmak için.
- Produces (`lifeFor('mountain','high',false)`):
  - `{id:'rocks', everySec:[8,15]}` (olay `'rock'`): izlerden biri seçilir. Izdeki her nokta `[px, py]` olarak uzak plakanın pikselinde verilir. Küçük düşük-poligonlu bir taş noktalar arasında parabolik sekmelerle yuvarlanır. Her sekmede 6–10 parçacıklık bir toz bulutu çıkar ve 0,8 s'de söner.
  - `{id:'eagle', everySec:[30,60]}` (olay `'eagle'`): 12–20 s süren geniş bir çember.
  - `{id:'sway', count:1}`: uzak plakanın yeşil bitki bölgelerinde (yeşil baskın piksel maskesi) 0,4 Hz'lik, ≤ 1,5 piksellik bir UV bozulması. Shader, plakanın malzemesine eklenir.
  - `{id:'cloudShadows', count:3}`: yamaçlarda yavaşça kayan yumuşak koyu lekeler. Plakanın üstünde çarpımsal (multiply) karışımla çizilir.
- `mountain-paths.json`: en az 3 iz, her biri ≥ 4 nokta, hepsi uzak plakanın sınırları içinde.

- [ ] **Step 1: Write the failing tests**
  - `'the mountain has rocks, an eagle, swaying plants and cloud shadows'`.
  - `'every rock path stays on the far plate and runs downhill'`: her iz plaka sınırlarında. Ardışık noktalarda `py` artar (aşağı iner).
  - e2e `'a rock falls with dust'`: dağda, `freezeLife(null)` ile saat serbest. `trigger` debug'ı (`__tilt.renderer.triggerLife('rocks')`) çağrılır, 1 s sonra `lifeActive('rocks')` ≥ 1 olur.
- [ ] **Step 2: Run** Expected: FAIL.
- [ ] **Step 3: Implement**
  - İzler, uzak plaka görüntüsü açılıp yamaç kenarları boyunca elle seçilir.
  - Görünüm ekran görüntüsüyle kontrol edilir: taş fotoğrafın ışığına uyan renkte, toz soluk.
- [ ] **Step 4: Run** `npm test`, build, life e2e. Expected: PASS.
- [ ] **Step 5: Commit** `feat: mountain life — rocks bouncing down the slopes, an eagle, wind and cloud shadows`

### Task 8: Uzay canlanıyor

**Files:**
- Create: `src/game/places/life/space.ts`
- Test: `tests/life.test.ts` (ekle), `e2e/life.spec.ts` (ekle)

**Interfaces:**
- Consumes: Task 5 arayüzleri; uzak ve oyun plakaları (yıldızları seçmek için).
- Produces (`lifeFor('space','high',false)`):
  - `{id:'twinkle', count: 160}`: plakaların en parlak 160 yıldızı derlemede bulunur. `scripts/fetch-assets.mjs` bunları `assets/places/space/stars.json` dosyasına, panorama yönü olarak (`[u, v, parlaklık]`, equirect) yazar. Katman bunları `Points` ile her biri kendi frekansında (0,3–1,2 Hz) ışıldatır.
  - `{id:'meteor', everySec:[10,25]}` (olay `'meteor'`): 0,6–1,0 s'lik, sonu incelen bir iz.
  - `{id:'planet', count:1}`: köşede, kodla üretilmiş dokulu (gürültü + gündüz/gece terminatörü) bir küre. 240 s'de bir tur döner.
  - `{id:'asteroids', count:6}`: düşük-poligon, çok yavaş süzülen ve dönen taşlar.

- [ ] **Step 1: Write the failing tests**
  - `'space has twinkling stars, meteors, a planet and asteroids'`.
  - `'star points are listed and within the plates'`: `stars.json` ≥ 160 nokta, hepsi [0,1] aralığında. `ASSETS` içinde ve bütçede.
  - e2e `'space comes alive'`: `lifeLayers()` dört kimlik. 1 s arayla alınan iki görüntü farklı.
- [ ] **Step 2: Run** Expected: FAIL.
- [ ] **Step 3: Implement.** Görünüm ekran görüntüsüyle kontrol edilir.
- [ ] **Step 4: Run** `npm test`, build, life e2e. Expected: PASS.
- [ ] **Step 5: Commit** `feat: space life — twinkling stars, meteors, a turning planet and asteroids`

### Task 9: Telefon testi ve ayar

Bu görevde kod adımı yok; geri bildirime göre yalnız değer ve varlık değişir.

- [ ] **Step 1:** Tam e2e paketi: `npm run build && NODE_PATH=$(npm root -g) npx playwright test --trace off`. Expected: hepsi geçer.
- [ ] **Step 2:** Push, CI yeşil, canlı sitede kontrol.
- [ ] **Step 3:** Kullanıcıya telefon testi gönderilir (spec §4.5 a–e). Kullanıcıdan `?debug` satırı istenir.
- [ ] **Step 4:** Geri bildirim yalnız şunları değiştirebilir:
  - `CONFIG.look` değerleri,
  - `lifeFor` sayıları ve aralıkları,
  - plaka kalitesi,
  - animasyon renk ve hızları.

  Her değişiklikten sonra `npm test`. Commit `tune: sharp living places from device test`.
