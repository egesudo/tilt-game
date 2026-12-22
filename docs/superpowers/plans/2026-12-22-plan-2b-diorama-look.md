# TILT! Plan 2b — Diorama Görünümü — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Oyundaki bütün yapılara ve zeminlere "gün ışığında fotoğraflanmış masa oyuncağı" görünümü kazandırmak. Fiziği ve oyun kurallarını değiştirmeden, iki kalite kademesiyle ve telefonda akıcı.

**Architecture:**
- Dokular yeni `src/game/look/` modülünde saf fonksiyonlarla piksel dizisi olarak üretilir: gürültü, normal haritası ve malzeme üreticileri.
- `TextureLibrary` bu pikselleri bir Web Worker'da üretir, Cache Storage'da saklar ve three.js `DataTexture`'a çevirir. Hazır olana kadar düz renkli yer tutucu verir.
- `Materials` kademeye (`'high' | 'low'`) göre fiziksel ya da standart malzeme kurar.
- Nesne görünümleri (`objects/*.ts` içindeki `createView`) yuvarlatılmış şekil, değme gölgesi ve yeni malzemeleri kullanır.
- Renderer ışığı, kamerayı, tepsiyi, delikli masa üstünü ve kademe geçişini yönetir. `QualityGovernor` fps'e bakarak kademeyi düşürür.

**Tech Stack:** Plan 1 ve Plan 2 ile aynı. Yeni paket yok; `three/examples/jsm` içindeki modüller (RoundedBoxGeometry) kullanılabilir.

**Spec:** `docs/superpowers/specs/2026-12-22-diorama-look-design.md` (ana belge: `2026-12-22-tilt-design.md` 6. ve 7.4. bölümler). Görsel referans: yerel `spike/diorama` dalı. `git diff main spike/diorama` ile okunur; kod kopyalanmaz, yeniden test güdümlü yazılır.

## Global Constraints

- Plan 1 ve Plan 2'nin bütün kısıtları geçerli: analitik yok, ayar değerleri yalnızca `config.ts`'de, koordinat dönüşümü `[x, y]` → `(x, h, −y)`.
- **Fizik dokunulmaz:**
  - `src/game/sim/*`, `src/game/physics/*`, `src/game/rules/*` ve her nesnenin `addPhysics` fonksiyonu değişmez.
  - Görünen şekil fizik şekliyle aynı ayak izine sahiptir.
- Kamera dikeyden **46°**, görsel eğim katsayısı **0.5**.
- **Kademeler** (tasarım 7):
  | | Yüksek | Düşük |
  |---|---|---|
  | Gölge | 2048, PCFSoft | 1024, PCF |
  | Malzeme | fiziksel | standart |
  | Doku | 512² | 256² |
  | En yüksek DPR | 2 | 1.5 |
  - Başlangıç kademesi: yüksek. `?quality=low|high` ile zorlanabilir.
  - Otomatik düşürme: 2 s boyunca 50 fps altı → önce DPR, sonra kademe. Kademe hiçbir zaman otomatik olarak yükselmez.
- **Zemin hizası:**
  - Buz, kum, kauçuk ve hızlandırıcının üst yüzeyi y ≤ 0.01.
  - Kum çerçevesinin tepesi y ≤ 0.02.
  - Delik, oluk, hızlandırıcı ve halka bütün bölgelerin üstünde çizilir. Bölgeler çakışırsa sonra gelen üstte çizilir.
- `prefers-reduced-motion`: ezilme, nabız ve akış animasyonları kapalı. **Gölgeler açık kalır.**
- **Kaynak sahipliği:**
  - Paylaşılan malzeme ve dokular `Materials` ve `TextureLibrary`'ye aittir.
  - Seviyeye özel olanlar görünümün `dispose`'unda serbest bırakılır.
  - Seviye 20 kez yüklenince GPU bellek sayaçları büyümez.
- Dokular tekrarlanabilir (sabit tohum) ve döşenebilir. Desen ölçeği dünya birimine bağlıdır: 1 döşeme = `CONFIG.look.tileUnits` = 2 birim.

## Review Focus

1. **Seviyeler arası geçiş ve yeniden başlatma döngüsü:** GPU'daki doku ve geometri sayısı sabit kalır (Task 10 `memory stays flat over 20 level loads`).
2. **Worker, OffscreenCanvas ya da Cache Storage yok ya da hata veriyor** (gizli sekme, eski Safari): dokular yine gelir, oyun çökmez (Task 3 `falls back to main thread without Worker or caches`).
3. **Delik buz bölgesinin içinde, hızlandırıcı kumun üstünde, iki bölge çakışıyor:** delik, ped ve oluk görünür kalır (Task 7 `holes, pads and grooves draw above every zone`).
4. **Zayıf telefonda fps 45–55 arasında gidip geliyor:** kademe titreşmez; yalnızca aşağı iner ve bir kez iner (Task 4 `governor never oscillates`).
5. **Görünen şekil fizikten farklı:** top görüntüde engele gömülmez ya da boşlukta çarpmaz (Task 5 ve 6 `view footprint matches physics`).

---

## Dosya yapısı

```
src/game/look/
  noise.ts        rng, tileable fbm
  image.ts        PixelImage, normalFromHeight, toDataTexture
  surfaces.ts     generateSurface(key, size) → SurfaceSet (felt, wood, brushed, sand, ice, rubber, ramp, chevron, contact)
  library.ts      TextureLibrary (worker + cache + fallback)
  worker.ts       worker giriş noktası
  shapes.ts       roundedBox, latheProfile, worldUV
  contact.ts      contactShadow
src/game/engine/quality.ts   Tier, tierFromUrl, QualityGovernor
src/game/engine/renderer.ts  ışık, kamera, tepsi, delikli üst, kademe
src/game/objects/*.ts        createView'ler (fizik aynı)
src/game/objects/board.ts    boardTopGeometry, cutHoles (terrain)
tests/look-*.test.ts, tests/quality.test.ts, tests/views.test.ts, e2e/look.spec.ts
```

---

### Task 1: Gürültü ve normal haritası çekirdeği

**Files:**
- Create: `src/game/look/noise.ts`, `src/game/look/image.ts`
- Test: `tests/look-core.test.ts`

**Interfaces:**
- Produces:
  - `rng(seed: number): () => number`, [0,1) aralığında.
  - `fbm(size: number, octaves: number, baseCells: number, rand: () => number): Float32Array`: [0,1], döşenebilir.
  - `interface PixelImage { size: number; data: Uint8ClampedArray }`: RGBA, satır satır.
  - `normalFromHeight(h: Float32Array, size: number, strength: number): PixelImage`: OpenGL kuralı (+Y yukarı). Düz alan `(128,128,255)` verir. +x yönünde yükselen eğim R < 128 verir. Görüntüde yukarı (−satır) yükselen eğim G < 128 verir.
  - `toDataTexture(img: PixelImage, srgb: boolean): THREE.DataTexture`: RepeatWrapping ve mipmap açık.

- [ ] **Step 1: Failing testler:**
  - `rng is deterministic per seed`
  - `fbm tiles seamlessly`: 0. ile size−1. sütun farkı, komşu sütun farklarının en büyüğünü geçmez; satırlar için de aynı.
  - `fbm stays in [0,1]`
  - `flat height gives (128,128,255)`
  - `slope rising to +x tilts normal to -x`
  - `toDataTexture keeps size and colour space`
- [ ] **Step 2:** `npx vitest run tests/look-core.test.ts` → FAIL (modül yok).
- [ ] **Step 3:** Uygula. Spike'taki `fbm` ve `normalFrom` yaklaşımı kullanılır. Not: spike'ta G işareti ters çıkmıştı, testler doğru işareti sabitler.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(look): tileable noise and normal maps`.

---

### Task 2: Malzeme üreticileri

**Files:**
- Create: `src/game/look/surfaces.ts`
- Test: `tests/look-surfaces.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `type SurfaceKey = 'felt' | 'feltNeutral' | 'wood' | 'brushed' | 'sand' | 'ice' | 'rubber' | 'ramp' | 'chevron' | 'contact'`
  - `interface SurfaceSet { map: PixelImage; normal?: PixelImage; rough?: PixelImage }`
  - `generateSurface(key: SurfaceKey, size: number): SurfaceSet`: her anahtarın sabit tohumu `SEEDS[key]`'de. Canvas ya da DOM kullanılmaz; buz çatlakları saf kodla çizilir (kalın çizgi, mesafe tabanlı).
  - Görünüm, onaylanan spike ile aynıdır:
    - **Kum:** rüzgâr dalgaları ve çok tonlu taneler. `normal` var.
    - **Buz:** derin turkuaz ile süt beyazı bulut, dallanan düz kırıklar, kabarcık kümeleri, kırağı lekeleri. `normal` ve `rough` var.
    - **Kauçuk:** kabarık tırtıllar. `normal` var.
    - **Keçe:** adaçayı yeşili. `feltNeutral` aynı tane, beyaz zemin üstünde.
    - **Ahşap:** krem, damarlı.
    - **Fırçalanmış metal:** yalnızca `rough`.
    - **Rampa:** şeftali, kaymaz çizgili.
    - **Chevron:** mercan üstünde beyaz oklar.
    - **Contact:** merkezden kenara yumuşak alfa.

- [ ] **Step 1: Failing testler:**
  - `every surface is deterministic and seamless`: her anahtar için, 64² boyutunda.
  - `sand map averages to sand colour #EAD9B5 ±12 per channel`
  - `ice has bright fracture pixels and a rough map that is rougher on frost`
  - `rubber normal map has raised studs` (tırtıl merkezinin çevresinde normaller dışa bakar)
  - `contact alpha is opaque-ish in the centre and 0 at the edge`
  - `works without DOM` (ortamda `document` yok)
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS. 512² üretim süresi test loguna yazılır, eşik yok.
- [ ] **Step 5:** Commit: `feat(look): procedural ice, sand, rubber, felt and wood surfaces`.

---

### Task 3: TextureLibrary (Worker, önbellek, yedek yol)

**Files:**
- Create: `src/game/look/library.ts`, `src/game/look/worker.ts`
- Test: `tests/look-library.test.ts`

**Interfaces:**
- Consumes: Task 1 ve 2.
- Produces:
  - `interface TextureSetHandle { map: THREE.Texture; normal?: THREE.Texture; rough?: THREE.Texture }`
  - `class TextureLibrary`:
    - `constructor(opts: { size: number; useWorker?: boolean; useCache?: boolean })`
    - `get(key: SurfaceKey): TextureSetHandle`: aynı anahtar için aynı nesneler döner.
      - Hemen 1×1 bir yer tutucu `DataTexture` döner (anahtarın ortalama rengi).
      - Üretim bitince aynı doku nesnesinin `image`'ı değişir ve `needsUpdate = true` olur. Malzemeler yeniden kurulmaz.
    - `ready(): Promise<void>`: istenen bütün setler hazır olunca çözülür.
    - `dispose(): void`
  - **Önbellek:**
    - Cache Storage, anahtar `tilt-look-v1/<key>-<size>`.
    - Veri ham RGBA olarak saklanır (`Response(ArrayBuffer)`).
    - Üretici sürümü değişince anahtardaki `v1` artırılır.
  - **Yedek yol:** Worker yoksa ya da hata verirse ana iş parçacığında, `requestIdleCallback` (yoksa `setTimeout`) ile üretilir. `caches` yoksa önbellek atlanır.

- [ ] **Step 1: Failing testler:**
  - `get returns placeholders at once and fills them when ready`: Node'da Worker yok, yedek yol sınanır. `ready()` sonrası `map.image.width === size`.
  - `same key returns the same textures`
  - `falls back to main thread without Worker or caches`: `globalThis.caches` hata atan bir sahte nesne olduğunda da çalışır.
  - `cached data is reused without regenerating`: bellek içi sahte `caches` ile; üretici ikinci kez çağrılmaz.
  - `dispose frees every texture`
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. Worker Vite ile yüklenir: `new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })`. **Step 4:** PASS, `npm run build` başarılı.
- [ ] **Step 5:** Commit: `feat(look): texture library with worker, cache and fallback`.

---

### Task 4: Kalite kademeleri, ışık, kamera ve tepsi

**Files:**
- Create: `src/game/engine/quality.ts`
- Modify: `src/game/config.ts`, `src/game/engine/renderer.ts`, `src/game/game.ts`, `src/game/objects/materials.ts`
- Test: `tests/quality.test.ts`, `tests/camera.test.ts`

**Interfaces:**
- Consumes: Task 3.
- Produces:
  - `type Tier = 'high' | 'low'`; `tierFromUrl(search: string): Tier | null`.
  - `class QualityGovernor`:
    - `constructor(start: Tier, deviceDpr: number)`
    - `sample(fps: number, dtMs: number): { tier: Tier; dprCap: number } | null`: yalnızca bir değişiklik olduğunda değer döner.
    - Kural:
      - fps < `CONFIG.look.governor.minFps` (50) aralıksız `windowMs` (2000) sürerse bir adım düşülür.
      - Adımlar sırayla: DPR 2 → 1.5, kademe yüksek → düşük, DPR 1.5 → 1.
      - Her adımdan sonra sayaç sıfırlanır. Asla yükselmez.
  - `CONFIG.look`: `pitchDeg: 46`, `tileUnits: 2`, kademe tablosu (Global Constraints), `governor`, ışık değerleri (spike'tan: güneş `0xffeed6` × 2.6, konum (−9, 10, 5); hemisphere `0xfff8ee`/`0x9fb9a7` × 0.55; ortam yoğunluğu 0.45; pozlama 0.9). `visualTiltFactor: 0.5`.
  - `createMaterials(tier: Tier, lib: TextureLibrary): Materials`. Yeni paylaşılan girdiler: `felt`, `wood`, `woodBlock`, `ramp`, `contact`, `groove`, `frame`, `holeWall`, `holeBottom`.
  - `Renderer`:
    - `constructor(canvas, opts?: { tier?: Tier })`
    - `setQuality(tier: Tier, dprCap: number): void`: kademe değişince malzemeleri ve gölge haritasını yeniden kurar, seviyeyi yeniden çizer.
  - Masa: keçe üst yüzey ve yuvarlatılmış, ahşap kenarlı tepsi.
  - `Game`: her fps ölçümünde (500 ms) `governor.sample` çağırır.

- [ ] **Step 1: Failing testler:**
  - `tierFromUrl reads quality=low|high and ignores the rest`
  - `governor drops dpr, then tier, then dpr after 2 s under 50 fps each`
  - `governor never oscillates`: 45/55 fps sırayla geldiğinde hiçbir adım atılmaz; düşükteyken 120 fps yükseltmez.
  - `brief dips under 2 s do nothing`
  - Camera: `default pitch from CONFIG is 46°` ve mevcut sığdırma testleri `pitchDeg: 46` ve eğim payı `maxTilt × 0.5` ile.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. Renderer'daki `pitchDeg: 30` sabiti CONFIG'e taşınır. **Step 4:** `npm test` PASS, `npm run build` başarılı.
- [ ] **Step 5:** Commit: `feat(look): quality tiers, daylight lighting, camera and wooden tray`.

---

### Task 5: Şekil yardımcıları, değme gölgesi ve sabit engeller

**Files:**
- Create: `src/game/look/shapes.ts`, `src/game/look/contact.ts`, `tests/views.test.ts`
- Modify: `src/game/objects/{box,wall,block,pillar,ramp}.ts`

**Interfaces:**
- Consumes: Task 4 `Materials`.
- Produces:
  - `roundedBox(w: number, h: number, d: number, r?: number): THREE.BufferGeometry`: yarıçap `min(CONFIG.look.bevel, min(w,h,d)/2.05)`, boyutlar tam w×h×d.
  - `worldUV(geo: THREE.BufferGeometry, tileUnits: number): void`: üst yüzey UV'lerini dünya birimine göre yazar.
  - `contactShadow(w: number, d: number, spread: number, mats: Materials): THREE.Mesh`: y = 0.008, `renderOrder` 1, paylaşılan malzeme.
  - `createBoxMesh` artık `THREE.Object3D` döner (grup: değme gölgesi + gövde).
  - Görünüm:
    - **Direk:** tabanı genişleyen, tepesi yuvarlak (lathe).
    - **Rampa:** `mats.ramp` ve dünya UV'si.
    - **Kauçuk duvar:** yumuşak parlak pembe (yüksek kademede `MeshPhysicalMaterial` ve sheen).
    - **Metal duvar:** fırçalanmış (`rough` haritası).

- [ ] **Step 1: Failing testler** (`tests/views.test.ts`, düşük kademe ve 64² dokulu bir kütüphane ile):
  - `view footprint matches physics`: duvar, blok, direk ve rampa için gövdenin `Box3`'ü fizik ayak iziyle ±0.01 içinde. Direk tabanının dış halkası hariç; o y < 0.1'de kalır ve yarıçapı r × 1.15'i geçmez.
  - `rounded box keeps exact size`
  - `every static view has a contact shadow on the floor`
  - `static views dispose only what they own`
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** `npm test` PASS.
- [ ] **Step 5:** Commit: `feat(look): rounded walls, pillars and ramps with contact shadows`.

---

### Task 6: Bumper, hareketli bariyer, dönen çubuk ve azaltılmış hareket

**Files:**
- Modify: `src/game/objects/{bumper,mover,spinner}.ts`, `docs/superpowers/specs/2026-12-22-tilt-design.md` (6.6: "azaltılmış hareket gölgeleri kapatmaz")
- Test: `tests/views.test.ts`

**Interfaces:**
- Consumes: Task 5.
- Produces:
  - **Bumper:** cilalı mercan gövde (lathe), kauçuk halka (torus) ve beyaz kubbe.
    - Çarpınca `bumperFlashMs` boyunca hem parlar hem ezilir: ölçek (1 + 0.08f, 1 − 0.12f, 1 + 0.08f).
    - Azaltılmış harekette yalnızca parlar.
  - **Hareketli bariyer:**
    - Yolu boyunca `mats.groove` oluk ve iki uçta durak işareti; bunlar seviyeye ait geometridir, malzeme paylaşılır.
    - Gövde yuvarlatılmış kutu ve değme gölgesi, birlikte hareket eder.
  - **Dönen çubuk:**
    - Kapsül kol: yarıçap `width/2`, uçtan uca uzunluk `length`. Görünen kalınlık fizik genişliğine eşittir.
    - Mercan göbek ve metal kapak; zeminde silik bir dönüş halkası.
    - Kolun değme gölgesi kolla birlikte döner.

- [ ] **Step 1: Failing testler:**
  - `bumper squashes and recovers after the flash`
  - `reduced motion keeps scale at 1`: `matchMedia` sahtelenir.
  - `mover groove spans from..to`
  - `mover body follows state.pos`
  - `spinner arm length and thickness match physics` (±0.01)
  - `view footprint matches physics` (bu üç tür için)

- [ ] **Step 2:** FAIL. **Step 3:** Uygula ve spec 6.6'yı güncelle. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(look): bumper, mover and spinner in diorama style`.

---

### Task 7: Zeminler (buz, kum, kauçuk), hızlandırıcı ve katman sırası

**Files:**
- Modify: `src/game/objects/{zone,booster}.ts`, `src/game/objects/materials.ts`
- Test: `tests/views.test.ts`

**Interfaces:**
- Consumes: Task 2–5.
- Produces:
  - Zeminlerin görünümü onaylanan spike ile aynıdır:
    - **Buz:** parlak levha, kırağı mat.
    - **Kum:** ince ahşap çerçeveli yatak.
    - **Kauçuk:** tırtıllı paspas, koyu kenar.
  - **Zemin hizası** (Global Constraints):
    - Üst yüzey y ≤ 0.01, kum çerçevesinin tepesi ≤ 0.02.
    - Kalınlık hissi, kenarı çevreleyen koyu ince bir yuva çizgisi ve yuvarlatılmış dudakla verilir.
  - **Hızlandırıcı:** zemin hizasında, cilalı bir ped; oklar akar (azaltılmış harekette durur).
  - **Katman sırası:**
    - `CONFIG.look.layer`: `{ zone: 2, pad: 10, groove: 11, ring: 12, hole: 13 }`.
    - Bölge sırası `layer.zone + index * 0.01` (y ofseti) ve `renderOrder`; deliklerle ped, oluk ve halka hep üstte.

- [ ] **Step 1: Failing testler:**
  - `zone tops stay flush with the floor`: üç malzeme ve iki boyut.
  - `holes, pads and grooves draw above every zone`: bir delik buz içinde, ped kum üstünde, iki bölge çakışık. Hepsinin `renderOrder`'ı ve en üst y değeri bölgelerinkinden büyük.
  - `later zone draws above earlier`
  - `zone detail scale follows world units`: 2×2 ve 6×6 bölgede UV/dünya oranı aynı.
  - `low tier uses standard materials, high tier physical`
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(look): ice, sand and rubber floors flush with the felt`.

---

### Task 8: Derin delikler, kapak ve kontrol noktası halkası

**Files:**
- Create: `src/game/objects/board.ts`
- Modify: `src/game/engine/renderer.ts`, `src/game/objects/{hole,checkpoint,terrain}.ts`
- Test: `tests/views.test.ts`, `tests/materials.test.ts`

**Interfaces:**
- Consumes: Task 4–7.
- Produces:
  - `boardTopGeometry(w: number, d: number, holes: { pos: Vec2; radius: number }[]): THREE.BufferGeometry`: y = 0'da delikli düz üst yüzey (Shape + hole yolları, 48 segment) ve dünya UV'si.
  - `cutHoles(geo: THREE.BufferGeometry, holes): THREE.BufferGeometry`: arazi ağından, merkezi bir delik çemberi içinde kalan üçgenleri atar. Delikler tepede olamaz (doğrulayıcı).
  - Taban kutusu `−CONFIG.look.holeDepth − 0.05` altına iner; tepsi kenarları tabanı örter.
  - **Delik görünümü:**
    - İç duvar: açık silindir, `mats.holeWall`, derinlik `CONFIG.look.holeDepth` (0.6).
    - Dip: `mats.holeBottom`.
    - Yuvarlatılmış dudak: renkli ya da tuzak halkası, yassı torus. Sembol plakası korunur.
    - İç duvar ve dip paylaşılan malzemelerdir; delik başına yalnızca renkli halka ve sembol malzemesi seviyeye aittir.
  - Batma animasyonu topu deliğin içinde gösterir (renderer).
  - **Kapak:** ahşap disk (`mats.wood`); açılış animasyonu aynı kalır.
  - **Kontrol noktası:** daha kalın, parlak mercan bir torus. Toplanınca yeşile döner ve söner (mevcut davranış).

- [ ] **Step 1: Failing testler:**
  - `board top has no triangle inside any hole`
  - `board top area equals board minus holes within 2%`
  - `terrain cut removes only triangles inside holes`
  - `hole view has inner wall and bottom below the floor`
  - `materials dispose per-level ring materials`: hâlâ 2, çünkü iç duvar ve dip paylaşılıyor.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** `npm test` PASS, e2e smoke PASS (kazanma ve batma görünür).
- [ ] **Step 5:** Commit: `feat(look): deep holes, wooden lids and glossy checkpoint rings`.

---

### Task 9: Tepe ve çukurlar (keçe + eş yükselti çizgileri)

**Files:**
- Modify: `src/game/objects/terrain.ts`, `src/game/objects/materials.ts`
- Test: `tests/terrain.test.ts`

**Interfaces:**
- Consumes: Task 4 ve 8.
- Produces:
  - `contourShade(h: number, step: number, width: number): number`: çizgi üstünde 0'a iner, aralarda 1'dir. 0 yüksekliğinde (düz zemin) çizgi yoktur.
  - Arazi: `feltNeutral` dokusu, mevcut yüksekliğe göre köşe rengi ve `CONFIG.look.contourStep` (0.15) aralıklı ince koyu halkalar (yöntem uygulayıcıya bırakılır: köşe rengi ya da `onBeforeCompile`).

- [ ] **Step 1: Failing testler:**
  - `contourShade draws lines at multiples of step and none on flat floor`
  - `terrain uses felt texture and keeps height shading`: mevcut test korunur.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(look): felt hills and pits with contour lines`.

---

### Task 10: Bellek testi, ekran görüntüleri ve yayın

**Files:**
- Modify: `src/game/game.ts` (`debugMemory(): { geometries: number; textures: number }`), `src/ui/App.tsx` (`?debug`'da `window.__tiltLevels = ENTRIES.map(e => e.level)`)
- Create: `e2e/look.spec.ts`

**Interfaces:**
- Consumes: hepsi.

- [ ] **Step 1: e2e testler:**
  - `memory stays flat over 20 level loads`: `?lab&debug` açılır, 10 lab seviyesi iki tur yüklenir. İkinci turun sonundaki sayaçlar birinci turun sonundakilere eşittir.
  - `lab screenshots in high and low tier`: dikey 390×844, `?quality=high|low`, `e2e/__shots__/look-<tier>-lab-XX.png`.
- [ ] **Step 2:** FAIL (debug kancası yok). **Step 3:** Kancaları ekle. **Step 4:** `npm test && npm run build && npm run e2e` → PASS.
- [ ] **Step 5:** Ekran görüntülerini incele:
  - Delik, tuzak, renk sembolü, oluk ve kapak okunuyor mu?
  - Düşük kademe kabul edilebilir mi?
  - Spike'taki onaylı zemin görünümü korunmuş mu?

  Sorun varsa bu task içinde düzelt ve Ruling yaz.
- [ ] **Step 6:** Commit ve push: `feat(look): diorama look across all lab levels`. Doğrula: `gh run list -R egesudo/tilt-game -L 1` → success.

---

### Task 11: Telefon testi (kullanıcıyla)

- [ ] **Step 1:** Kullanıcıya `https://egesudo.github.io/tilt-game/?lab` ve kontrol listesi verilir:
  - (a) Masa, tepsi ve keçe "oyuncak" gibi görünüyor mu?
  - (b) Bütün engeller 3D ve okunur mu?
  - (c) Buz, kum ve kauçuk spike'taki gibi mi?
  - (d) Delikler derin görünüyor mu, top içine batıyor mu?
  - (e) Tepe ve çukurun şekli okunuyor mu?
  - (f) Hareketli bariyerin yolu belli mi?
  - (g) `?debug` ile lab-05 ve lab-06'da fps ve kademe kaç? `?quality=low` ile karşılaştırma.
  - (h) İlk açılışta zeminler ne kadar sürede geliyor; ikinci açılışta anında mı?
- [ ] **Step 2:** Geri bildirime göre yalnızca `CONFIG.look` değerleri değişir; her değişiklikte `npm test` PASS. Commit: `tune: diorama look from device test`.
