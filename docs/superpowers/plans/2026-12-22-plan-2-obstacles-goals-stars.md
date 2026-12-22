# TILT! Plan 2 — Engeller, Malzemeler, Hedef Türleri, Yıldızlar ve Dünyalar — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Spec 5.5'teki bütün seviye öğeleri (malzemeli duvar/blok, direk, bumper, rampa, tepe/çukur, hareketli bariyer, dönen çubuk, buz/kum/kauçuk zemin, hızlandırıcı, kontrol noktası, kilitli hedef) ve spec 5.6'daki hedef türleri, ek koşullar, yıldızlar, kayıtlı ilerleme ve dünya kilitleri. Her mekanik telefonda bir "laboratuvar" seviyesinde (`?lab`) denenebilir.

**Architecture:** Plan 1'in yapısı korunur: kurallar DOM'suz `Simulation` içinde, her nesne türü `src/game/objects/<tür>.ts` içinde fizik + görsel fabrikası olarak. Hareketli/tepkili nesneler için Simulation `objectStates()` ile salt okunur durum yayınlar, Renderer her karede bunu nesnenin `update` kancasına verir. Hedef değerlendirmesi saf bir fonksiyondur (`rules/goals.ts`), yıldız ve kilitler de öyle (`rules/scoring.ts`, `rules/unlock.ts`). İlerleme `localStorage`'da sürümlü bir kayıttır.

**Tech Stack:** Plan 1 ile aynı (Vite 8, TypeScript 7, Preact 11, three 0.188, Rapier 3D compat 0.21, vitest 5, Playwright). Yeni paket yok.

**Spec:** `docs/superpowers/specs/2026-12-22-tilt-design.md` (5.5, 5.6, 6.1 zemin renkleri ve renk sembolleri, 6.6 görsel geri bildirim)

## Yol haritasındaki yeri (plan 2/7)
Plan 1 tamamlandı ve telefonda doğrulandı. Bu plan spec 5.5 + 5.6'yı kapatır. Ses/titreşim (Plan 4), hayalet/çözen bot (Plan 3), 30 gerçek seviye (Plan 5), menü ve seviye ızgarası ekranları (Plan 4) bu planda **yok**. Buradaki laboratuvar seviyeleri Plan 5'teki "tek başına güvenli tanıtım" seviyelerinin taslağıdır.

## Global Constraints

- Plan 1'in bütün Global Constraints maddeleri geçerli (Pages `base`, analitik yok, 1/120 s adım, top değerleri, eğim sınırları, koordinat dönüşümü `[x, y]` → `(x, h, −y)`, ayar değerleri yalnızca `config.ts`'de).
- Malzemeler (spec 5.3): duvar sekmesi 0.35; **kauçuk sekme 0.85; metal sürtünme 0.15**. Etkin değerin spec'teki değer olması için kauçukta restitution birleştirme kuralı `Max`, metalde friction birleştirme kuralı `Min`.
- Yıldızlar (spec 5.6): ★ bitir; ★★ süre ≤ par süre; ★★★ süre ≤ par süre **ve** hamle ≤ par hamle.
- Kilitler (spec 5.6): bir seviyeyi bitirmek sonrakini açar; Dünya 2 için toplam 15★, Dünya 3 için 40★.
- Hamle (spec 5.4): dokunmatikte **parmak iner = yeni hamle**; jiroskop/klavyede > 3°, 250 ms ölü bölgeyle biter.
- Renkler (spec 6.1): buz `#DCEFF7`, kum `#EAD9B5`, kauçuk `#E9B8C8`, her biri desenli doku ile. Top renkleri gümüş/mercan/mavi `#4C7BF4`/yeşil `#3E9B6E`/sarı `#F5B83D`; renk körlüğü için sembolleri ● ▲ ■ ◆ ✚ (gümüş ●, mercan ▲, mavi ■, yeşil ◆, sarı ✚).
- Geri bildirim (spec 6.6): bumper'da parlama; `prefers-reduced-motion` açıksa parlama/nabız animasyonları kapalı.
- Seviye JSON'u ileride paylaşım linkinden gelecek (Plan 6): `validateLevel` hiçbir girdide hata fırlatmaz, sınır dışı her sayıyı reddeder.
- Hedef deliği "kilitli" iken ne yakalar ne çeker; üstünde kapak görünür (spec 5.5).

## Review Focus

1. **Hareketli engel topu duvara sıkıştırır** → top duvardan geçmez, masadan kaçmaz, oyun donmaz (Task 6 `spinner pinning a ball against a wall keeps it inside the board`).
2. **Engel/zemin/kontrol noktası durumu varken yeniden başlatma** → hareket saati, bumper bekleme süresi, geçilen kontrol noktaları, top malzemesi (buzdan kalan sürtünme) tamamen sıfırlanır (Task 9 `restart resets every object state`).
3. **Aynı adımda bir top hedefe, biri tuzağa düşer** → sonuç kayıp (tuzak önceliklidir), her çalıştırmada aynı (Task 8 `trap wins over goal in the same step`).
4. **Kötü niyetli/bozuk seviye JSON'u** (NaN, sonsuz, periyot 0, dönüş hızı 1e9, 10 000 nesne) → `validateLevel` okunur hatalarla reddeder, fırlatmaz (Task 1 `hostile values are rejected without throwing`).
5. **Tam eğimde çukur kenarından hızla geçiş** → top zeminden aşağı düşmez (y > −0.1), tepe duvara bitişikken de (Task 5 `full tilt across a pit never tunnels below the floor`).

---

## Dosya yapısı (bu planda oluşan/değişenler)

```
src/game/level/schema.ts        yeni nesne türleri, malzeme, hedef seçenekleri
src/game/level/validate.ts      her tür + hedef seçenekleri + top çakışması
src/game/physics/world.ts       addStatic(shape, material), kinematik gövdeler, heightfield zemin, top malzemesi
src/game/objects/
  surface.ts                    SurfaceMaterial → sürtünme/sekme/birleştirme kuralı
  pillar.ts bumper.ts ramp.ts terrain.ts mover.ts spinner.ts zone.ts booster.ts checkpoint.ts
  textures.ts                   canvas desenleri (buz/kum/kauçuk/ok) + renk sembolleri
  view.ts                       ObjectView arayüzü
src/game/rules/
  bumper.ts zones.ts checkpoints.ts goals.ts scoring.ts unlock.ts
src/game/sim/simulation.ts      nesne durumları, hedef değerlendirme, yeni olaylar
src/game/sim/kinematics.ts      hareketli/dönen poz hesabı (saf)
src/game/store/progress.ts      yıldız/rekor kaydı (localStorage, v1)
src/game/engine/renderer.ts     ObjectView güncellemeleri, kilit kapağı, sembol, malzeme temizliği
src/ui/hud/*                    yıldızlı sonuç, başarısızlık nedeni, geri sayım, hamle sınırı
src/levels/index.ts             WORLDS kataloğu + LAB
src/levels/lab/*.json           10 laboratuvar seviyesi
tests/                          her task için ayrı dosya (aşağıda)
```

---

### Task 1: Şema ve doğrulayıcı (bütün yeni türler)

**Files:**
- Modify: `src/game/level/schema.ts`, `src/game/level/validate.ts`
- Test: `tests/validate.test.ts` (mevcut dosyaya ekle)

**Interfaces:**
- Produces (schema.ts; `schemaVersion` **1 kalır**, bütün yeni alanlar opsiyonel ya da yeni tür):
```ts
type SurfaceMaterial = 'default' | 'rubber' | 'metal';
type ZoneMaterial = 'ice' | 'sand' | 'rubber';
// WallObject, BlockObject: + material?: SurfaceMaterial
interface PillarObject  { id; type: 'pillar';  pos: Vec2; radius: number; height?: number; material?: SurfaceMaterial }
interface BumperObject  { id; type: 'bumper';  pos: Vec2; radius: number }
interface RampObject    { id; type: 'ramp';    pos: Vec2; size: Vec2; rotDeg: number; height: number } // yerel +y yönünde yükselir
interface HillObject    { id; type: 'hill';    pos: Vec2; radius: number; height: number }             // height < 0 → çukur
interface MoverObject   { id; type: 'mover';   from: Vec2; to: Vec2; size: Vec2; rotDeg: number; periodSec: number; phase?: number; height?: number; material?: SurfaceMaterial }
interface SpinnerObject { id; type: 'spinner'; pos: Vec2; length: number; width?: number; speedDeg: number; height?: number }
interface ZoneObject    { id; type: 'zone';    material: ZoneMaterial; pos: Vec2; size: Vec2; rotDeg: number }
interface BoosterObject { id; type: 'booster'; pos: Vec2; size: Vec2; rotDeg: number }                // yerel +y yönüne iter
interface CheckpointObject { id; type: 'checkpoint'; pos: Vec2; radius: number }
type LevelObject = Wall | Block | Pillar | Bumper | Ramp | Hill | Mover | Spinner | Zone | Booster | Checkpoint;
interface GoalSpec {
  type: 'allBallsInGoals' | 'matchColors';
  minBalls?: number;                                  // varsayılan: bütün toplar
  checkpoints?: { order: string[]; strict: boolean };
  maxMoves?: number;
  timeLimitSec?: number;
}
const LIMITS = { maxObjects: 200, maxBalls: 5, maxHoles: 12 };   // validate.ts dışa aktarır
```
- `validateLevel` ek kuralları (her biri okunur `{path, message}`):
  - Sayılar `Number.isFinite`; boyut/yarıçap > 0; `pillar.radius` 0.2–2; `bumper.radius` 0.3–1.5; `ramp.height` 0.1–2; `hill.radius` 1–4 ve `0 < |height| ≤ 1.5`; `mover.periodSec` 1–20, `phase` 0–1; `spinner.length` 1–8, `|speedDeg|` 10–360; `checkpoint.radius` 0.4–1.5.
  - Nesne, top, delik sayısı `LIMITS`'i aşamaz.
  - `matchColors`: her topun `color`'ı var ve her top rengi için en az bir aynı renkli goal deliği var.
  - `minBalls` 1…top sayısı; `checkpoints.order` en az bir id, hepsi var olan `checkpoint` nesneleri, tekrar yok; `maxMoves` ≥ 1 tam sayı; `timeLimitSec` 3–600.
  - Top başlangıcı bir deliğin (yarıçap + 0.05) içinde ya da bir duvar/blok/direk/bumper ayak izinin içinde olamaz (Plan 1 ertelenen küçük sorun). Ayak izi: dönmüş dikdörtgen veya daire, top yarıçapı kadar büyütülmüş.
  - Delik bir `hill` yarıçapının içinde olamaz (tepe üstünde delik fiziksel olarak anlamsız).

- [ ] **Step 1: Failing testler:** `accepts one valid example of every object type` (tek seviyede 11 tür); `rejects a ball spawning inside a hole`; `rejects a ball spawning inside a block`; `matchColors needs a coloured goal for every ball colour`; `checkpoint order must reference checkpoints`; `rejects a hole on a hill`; `hostile values are rejected without throwing` (NaN, Infinity, `periodSec: 0`, `speedDeg: 1e9`, 10 000 nesne, `objects: "x"`, `goal: null` → hepsi `ok: false`, hiçbiri fırlatmaz).
- [ ] **Step 2:** `npx vitest run tests/validate.test.ts` → yeni testler FAIL. **Step 3:** Uygula. Mevcut 3 seviye geçerli kalmalı. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit: `feat(level): schema and validation for obstacles, materials and goal options`.

---

### Task 2: Yüzey malzemeleri, direk ve nesne görünüm arayüzü

**Files:**
- Create: `src/game/objects/surface.ts`, `src/game/objects/pillar.ts`, `src/game/objects/view.ts`
- Modify: `src/game/physics/world.ts`, `src/game/objects/{index,box,wall,block,materials}.ts`, `src/game/engine/renderer.ts`, `src/game/config.ts`
- Test: `tests/materials.test.ts`

**Interfaces:**
- Produces:
  - `config.ts`: `rubberRestitution: 0.85`, `metalFriction: 0.15`.
  - `surfaceProps(m: SurfaceMaterial): { friction: number; restitution: number; frictionRule: CoefficientCombineRule; restitutionRule: CoefficientCombineRule }` — default: sürtünme 0.5 Average, sekme `wallRestitution` Average; rubber: sekme 0.85 **Max**; metal: sürtünme 0.15 **Min**.
  - `PhysicsWorld.addStatic(shape: StaticShape, material?: SurfaceMaterial): RAPIER.Collider` — `StaticShape = { kind: 'box'; center; half; rotY } | { kind: 'cylinder'; center; halfHeight; radius } | { kind: 'hull'; points: Float32Array }`. `addStaticBox` bunun üstünde kalır (mevcut çağrılar değişmez).
  - `interface ObjectView { root: THREE.Object3D; update?(state: ObjectState | undefined, now: number): void; dispose?(): void }` (`view.ts`). `createObjectMesh` artık `ObjectView` döndürür; Renderer bütün görünümleri tutar, her karede `update` çağırır, `clearBoard`'da `dispose` çağırır.
  - `Materials`'a `rubber`, `metal` eklenir. Renderer, seviyeye özel oluşturulan bütün malzemeleri (renkli delik halkası dahil) `clearBoard`'da serbest bırakır (Plan 1 ertelenen küçük sorun).
- `pillar`: statik silindir (`height` varsayılan `board.wallHeight`), görsel `CylinderGeometry`.

- [ ] **Step 1: Failing testler:** `rubber wall returns a ball much faster than a default wall` (top 4 birim/s ile dik çarpar; geri dönüş hızı kauçukta ≥ 0.75×, varsayılanda ≤ 0.45× giriş); `metal collider resolves to friction 0.15 against the ball` (collider `friction()` = 0.15 ve `frictionCombineRule()` = Min); `pillar deflects a ball` (silindire çapraz çarpan topun x hızı işaret değiştirir ya da yönü ≥ 20° sapar); `materials dispose per-level ring materials` (renderer olmadan: `createMaterials` + iki renkli delik görünümü + `dispose` sonrası her malzemenin `dispose` olayı tetiklenmiş).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit: `feat(objects): surface materials, pillars and object views`.

---

### Task 3: Bumper

**Files:**
- Create: `src/game/objects/bumper.ts`, `src/game/rules/bumper.ts`
- Modify: `src/game/sim/simulation.ts`, `src/game/config.ts`
- Test: `tests/bumper.test.ts`

**Interfaces:**
- Produces:
  - `config.ts`: `bumperKickSpeed: 6`, `bumperCooldownMs: 120`, `bumperContactSlop: 0.03`.
  - `bumperKick(ball: { pos: Vec3; vel: Vec3 }, bumper: { pos: Vec2; radius: number }, ballRadius: number, kickSpeed: number): Vec3 | null` — topun merkezi bumper'a `radius + ballRadius + slop` kadar yakınsa düzlemsel normal `n` (bumper merkezinden topa) boyunca hız `v_n < kickSpeed` ise yeni hız `v + (kickSpeed − v_n)·n`; değilse `null`.
  - `SimEvent` + `{ type: 'bumperHit'; objectId: string; ballId: string }`; `ObjectState` + `{ hitAtMs?: number }` (sim saatinde).
- Simulation: fizik adımından **sonra** her top × bumper için kontrol; top-bumper çifti başına bekleme süresi.

- [ ] **Step 1: Failing testler:** `kick pushes along the normal to kick speed`; `kick ignores a ball that is already leaving fast`; `ball rolling into a bumper leaves at least at kick speed` (sim düzeyi); `one contact produces one bumperHit event` (bekleme süresi).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. Görsel: alçak silindir + üst halka; `update` son `hitAtMs`'den 180 ms boyunca emissive parlama (azaltılmış hareket açıksa yok). **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(objects): bumpers with kick and hit events`.

---

### Task 4: Rampa

**Files:**
- Create: `src/game/objects/ramp.ts`
- Test: `tests/ramp.test.ts`

**Interfaces:**
- Produces: rampa = 6 köşeli kama, `addStatic({kind:'hull'})`. Taban `size[0]` × `size[1]`, yerel −y kenarında yükseklik 0, +y kenarında `height`; `rotDeg` ile döner. Görsel: aynı köşelerden `BufferGeometry`.

- [ ] **Step 1: Failing testler:** `ball rolls up a ramp` (rampanın alçak ucuna doğru yuvarlanan topun en yüksek `y` değeri ≥ 0.6·height + yarıçap); `ball jumps off the high edge and lands beyond it` (rampanın yüksek kenarını geçen topun ilk zemin teması kenardan ≥ 0.3 ileride); `rotated ramp rises along its rotated axis` (rotDeg 90 → yükselme +x yönünde).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(objects): ramps`.

---

### Task 5: Tepe ve çukur (heightfield zemin)

**Files:**
- Create: `src/game/objects/terrain.ts`
- Modify: `src/game/physics/world.ts`, `src/game/engine/renderer.ts`, `src/game/config.ts`
- Test: `tests/terrain.test.ts`

**Interfaces:**
- Produces:
  - `config.ts`: `terrainCellsPerUnit: 4`.
  - `terrainHeight(hills: HillObject[], x: number, y: number): number` — her tepe için `d < r` ise `h·0.5·(1 + cos(π·d/r))`, toplam. Saf fonksiyon; fizik ve görsel ikisi de bunu kullanır.
  - `PhysicsWorld` kurucusu `floor?: { heights: Float32Array; nrows: number; ncols: number }` alır: verilirse kutu zemin yerine aynı büyüklükte heightfield (`HeightFieldFlags.FIX_INTERNAL_EDGES`) + altında y = −0.5'te ince güvenlik kutusu. Seviyede tepe yoksa davranış Plan 1 ile birebir aynı.
  - Renderer: tepe varsa zemin `PlaneGeometry(w, d, w·4, d·4)` köşeleri `terrainHeight` ile kaydırılmış.
- Heightfield satır/sütun yönü Rapier'in sütun-öncelikli düzenine göre; doğru yön testle sabitlenir (aşağıdaki ilk test yanlış yönde FAIL verir).

- [ ] **Step 1: Failing testler:** `terrain height peaks at the hill centre and is zero outside`; `ball on a hill slope rolls away from the peak` (tepe (2,0), top (1,0), düz masa → top −x yönünde gider); `ball rests inside a pit on a flat board`; `full tilt across a pit never tunnels below the floor` (45° eğim, 5 s, her adımda `y > −0.1`); `level without hills keeps the box floor` (`bodyCount`/collider türü değişmez).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(objects): hills and pits on a heightfield floor`.

---

### Task 6: Hareketli bariyer ve dönen çubuk

**Files:**
- Create: `src/game/sim/kinematics.ts`, `src/game/objects/mover.ts`, `src/game/objects/spinner.ts`
- Modify: `src/game/physics/world.ts`, `src/game/sim/simulation.ts`
- Test: `tests/kinematics.test.ts`

**Interfaces:**
- Produces:
  - `moverPose(o: MoverObject, tSec: number): { pos: Vec2; rotDeg: number }` — `from`→`to`→`from` gidip gelme, `s = 0.5 − 0.5·cos(2π·(t/period + phase))`.
  - `spinnerAngleDeg(o: SpinnerObject, tSec: number): number` = `speedDeg·t`.
  - `PhysicsWorld.addKinematicBox(id, center, half, rotY, material?)`, `setKinematicPose(id, center, rotY)` (Rapier `kinematicPositionBased` + `setNextKinematicTranslation/Rotation`).
  - Simulation'da **nesne saati** `objTime` (adım sayısından, ilk hamleyi beklemez; `restart()` sıfırlar). Her adımda fizikten önce bütün kinematik pozlar ayarlanır. `ObjectState` + `{ pos?: Vec2; rotDeg?: number }`.
  - Görsel: `update` gelen pozu uygular.

- [ ] **Step 1: Failing testler:** `mover starts at from and reaches to at half period`; `spinner angle grows with speed`; `moving barrier pushes a resting ball`; `restart resets the object clock`; `spinner pinning a ball against a wall keeps it inside the board` (çubuk topu duvara bastırır; 10 s boyunca top masa sınırları içinde ve y < kapak); `body count stays constant over 50 restarts`.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(objects): moving barriers and spinners`.

---

### Task 7: Zemin bölgeleri ve hızlandırıcı

**Files:**
- Create: `src/game/rules/zones.ts`, `src/game/objects/zone.ts`, `src/game/objects/booster.ts`, `src/game/objects/textures.ts`
- Modify: `src/game/physics/world.ts`, `src/game/sim/simulation.ts`, `src/game/config.ts`
- Test: `tests/zones.test.ts`

**Interfaces:**
- Produces:
  - `config.ts`:
    ```ts
    zones: {
      ice:    { friction: 0.02, linearDamping: 0,   angularDamping: 0.02 },
      sand:   { linearDamping: 2.5, angularDamping: 2.5 },
      rubber: { restitution: 0.85 },
    },
    boosterAccel: 14,
    ```
  - `pointInRect(p: Vec2, rect: { pos: Vec2; size: Vec2; rotDeg: number }): boolean`.
  - `zoneAt(zones: ZoneObject[], p: Vec2): ZoneMaterial | null` (üst üste binerse listede **sonraki** kazanır).
  - `PhysicsWorld.setBallSurface(id, s: { friction; restitution; linearDamping; angularDamping })` — topun collider ve gövdesine uygular; yalnızca değer değişince çağrılır.
  - Simulation her adımda: top merkezinin bölgesi → top yüzeyi (bölge yoksa Plan 1 top değerleri); hızlandırıcı içindeyse `applyForce(kütle·boosterAccel·yön)`; `restart()` bütün toplara varsayılan yüzeyi geri yükler.
  - `textures.ts`: canvas ile 128 px desenler — buz: ince çapraz çizgi, kum: nokta, kauçuk: ızgara, hızlandırıcı: chevron oklar. Node testlerinde çağrılmaz.

- [ ] **Step 1: Failing testler:** `point in rotated rect`; `later zone wins on overlap`; `ice lets a ball run farther than the plain floor under the same tilt` (20° eğim, 1 s, buzda alınan yol ≥ 1.2× düz zemin); `sand stops a moving ball quickly` (3 birim/s başlayan top kumda ≤ 0.5× düz zemindeki yolu alır); `rubber zone bounces a dropped ball higher`; `booster accelerates a resting ball along its arrow` (düz masada, 0.5 s sonra hız yönü rotDeg ile ±5° içinde ve ≥ 3 birim/s); `leaving a zone restores the default surface`.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. Görsel: bölge = zeminin 0.003 üstünde desenli düzlem (spec renkleri); hızlandırıcı = mercan chevron'lu düzlem, doku `offset` ile akar (azaltılmış harekette durur). **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(objects): ice, sand and rubber zones and booster pads`.

---

### Task 8: Hedef türleri, ek koşullar ve dokunmatik hamle düzeltmesi

**Files:**
- Create: `src/game/rules/goals.ts`
- Modify: `src/game/sim/simulation.ts`, `src/game/rules/moves.ts`, `src/game/types.ts`, `src/game/input/manager.ts`
- Test: `tests/goals.test.ts`, `tests/moves.test.ts`, `tests/input.test.ts`

**Interfaces:**
- Produces:
  - `TiltInput` + `instantRelease?: boolean` (InputManager dokunmatikte `true` verir). `MoveCounter.update(engaged, dtMs, instantRelease = false)`: `instantRelease` ve `engaged=false` → hemen serbest. Böylece her parmak inişi ayrı hamle.
  - ```ts
    type FailReason = 'trap' | 'wrongColor' | 'moves' | 'time' | 'order';
    interface GoalState { goal: GoalSpec; balls: { color?: BallColor; capturedIn?: { kind: 'goal'|'trap'; color?: BallColor } }[];
                          moves: number; timeMs: number; checkpointsDone: boolean; orderBroken: boolean }
    function evaluateGoal(s: GoalState): { status: 'playing' } | { status: 'won' } | { status: 'failed'; reason: FailReason };
    ```
  - Kurallar (sırayla, ilk eşleşen kazanır):
    1. `orderBroken` → failed `order`.
    2. `matchColors` ve bir top kendi renginde olmayan goal deliğinde → failed `wrongColor`.
    3. Tuzaktaki top sayısı > `toplar − minBalls` → failed `trap` (`minBalls` yoksa = top sayısı, yani tek tuzak yeter).
    4. `maxMoves` ve `moves > maxMoves` → failed `moves`.
    5. `timeLimitSec` ve `timeMs > timeLimitSec·1000` → failed `time`.
    6. goal deliğindeki (doğru renkteki) top sayısı ≥ `minBalls` ve `checkpointsDone` → won.
  - `SimEvent.levelFailed.reason: FailReason`.
- Simulation, adım sonunda bir kez `evaluateGoal` çağırır (aynı adımdaki yakalamalar birlikte değerlendirilir).

- [ ] **Step 1: Failing testler:** goals: her kural için bir test; `trap wins over goal in the same step`; `minBalls lets one ball be lost`; `checkpoints must be done before winning`. moves: `two touch taps 100 ms apart are two moves`; `a 100 ms gyro dip stays one move`. input: `touch input is marked instantRelease`. sim: `exceeding maxMoves fails with reason moves`; `time limit fails with reason time`.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. Mevcut 104 test yeşil kalmalı (w1 seviyeleri `allBallsInGoals` + varsayılanlarla aynı davranır). **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit: `feat(rules): goal types, extra conditions and per-touch moves`.

---

### Task 9: Kontrol noktaları ve kilitli hedefler

**Files:**
- Create: `src/game/rules/checkpoints.ts`, `src/game/objects/checkpoint.ts`
- Modify: `src/game/sim/simulation.ts`, `src/game/objects/hole.ts`, `src/game/engine/renderer.ts`
- Test: `tests/checkpoints.test.ts`, `tests/simulation.test.ts`

**Interfaces:**
- Produces:
  - `class CheckpointTracker { constructor(order: string[], strict: boolean); pass(id: string): 'advanced' | 'ignored' | 'broken'; get done(): boolean; get next(): string | null; reset(): void }` — sıradaki id → `advanced`; başka bir id: strict ise `broken`, değilse `ignored`; zaten geçilmiş id → `ignored`.
  - Geçiş: top merkezi halkanın yarıçapı içine **girdiği** an (dışarıdan içeri kenar), herhangi bir top.
  - Simulation: `checkpoints` tanımlıysa goal delikleri `done` olana kadar kilitli: `evaluateHole` çağrılmaz (ne yakalama ne çekim). Olaylar: `{ type: 'checkpointPassed'; objectId; index }`, `{ type: 'goalsUnlocked' }`. `ObjectState` + `{ passed?: boolean; isNext?: boolean }`; delikler için `holeLocked(id): boolean`.
  - Görsel: halka = zemine yatık ince torus + üstünde sıra numarası (canvas sprite); geçilince `success` rengi, sıradaki hafif nabız. Kilitli delik: üstünde `wall` renginde kapak diski; açılınca 250 ms'de kayarak kaybolur.

- [ ] **Step 1: Failing testler:** tracker: `advances in order`, `strict breaks on a skipped checkpoint`, `loose ignores out-of-order passes`, `repeat pass is ignored`. sim: `locked goal hole neither captures nor pulls`; `goal unlocks after the last checkpoint and emits goalsUnlocked`; `strict order broken fails with reason order`; `restart resets every object state` (kontrol noktaları, nesne saati, bumper bekleme süresi, top yüzeyi — Task 3/6/7 durumlarıyla birlikte).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(rules): ordered checkpoints and locked goals`.

---

### Task 10: Yıldızlar, ilerleme kaydı ve dünya kilitleri

**Files:**
- Create: `src/game/rules/scoring.ts`, `src/game/rules/unlock.ts`, `src/game/store/progress.ts`
- Modify: `src/levels/index.ts`, `src/game/config.ts`
- Test: `tests/scoring.test.ts`, `tests/progress.test.ts`

**Interfaces:**
- Produces:
  - `config.ts`: `worldStarGates: [0, 15, 40]`.
  - `starsFor(r: { timeMs: number; moves: number }, par?: { moves?: number; timeSec?: number }): 1 | 2 | 3` — par'ın eksik bileşeni "sağlanmış" sayılır.
  - `interface LevelRecord { stars: 1|2|3; bestTimeMs: number; bestMoves: number }`; `interface Progress { v: 1; levels: Record<string, LevelRecord> }`.
  - `recordResult(p: Progress, levelId: string, r: { timeMs; moves; stars }): { progress: Progress; improved: { stars: boolean; time: boolean; moves: boolean } }` — her alan bağımsız olarak en iyisini tutar; girdiyi değiştirmez.
  - `loadProgress(storage: Storage): Progress`, `saveProgress(storage, p)`; anahtar `tilt.progress.v1`; bozuk veri → boş ilerleme.
  - `interface World { id: 'w1'|'w2'|'w3'; levels: LevelData[] }`; `WORLDS: World[]` (`w1` = 3 öğretici, `w2`/`w3` şimdilik boş, Plan 5 doldurur); `LAB: LevelData[]`.
  - `totalStars(p)`, `isWorldUnlocked(worldIndex, p)`, `isLevelUnlocked(worlds, worldIndex, levelIndex, p)` — dünyanın ilk seviyesi dünya açıksa açık; diğerleri önceki seviye bitmişse açık.

- [ ] **Step 1: Failing testler:** `one star for finishing over par`, `two stars within par time`, `three stars within par time and moves`, `missing par counts as met`; progress: `keeps the best of each field independently`, `reports what improved`, `corrupt storage returns empty progress`, `round-trips`; unlock: `world 2 opens at 15 stars, world 3 at 40`, `finishing a level opens the next`, `first level of world 1 is always open`.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(progress): stars, saved progress and world unlocks`.

---

### Task 11: Oyun içi arayüz — yıldızlı sonuç, neden, sınırlar, renk sembolleri

**Files:**
- Modify: `src/ui/App.tsx`, `src/ui/hud/{ResultOverlay,TopBar,BottomBar}.tsx`, `src/ui/hud/hud.css`, `src/ui/Icon.tsx`, `src/game/game.ts`, `src/game/engine/renderer.ts`, `src/game/objects/{hole,textures}.ts`
- Test: `tests/format.test.ts` (yardımcılar), `e2e/smoke.spec.ts`

**Interfaces:**
- Produces:
  - `failReasonText(r: FailReason): string` — `trap` "Tuzağa düştü", `wrongColor` "Yanlış renk deliği", `moves` "Hamle hakkın bitti", `time` "Süre doldu", `order` "Sıra bozuldu" (Türkçe; Plan 4 i18n'e taşır).
  - `formatCountdown(msLeft: number): string` (`0:09` biçimi, 10 s altında `9.4`).
  - ResultOverlay: kazanınca 3 yıldız (dolu sayısı = kazanılan, `--star` renkli Lucide `star`), "Yeni rekor" rozeti (`improved` herhangi biri), süre/hamle; kaybedince neden satırı. Sonraki seviye kilitliyse "Sonraki" yerine "Dünya 2 için 15★ gerekiyor" metni.
  - TopBar: `timeLimitSec` varsa geri sayım (son 5 s'de `--accent`); BottomBar: `maxMoves` varsa "3 / 5 hamle" ve son hamlede vurgulu.
  - App: `WORLDS` + `progress` ile akış; `?lab` → `LAB` listesi (kilitsiz, ilerleme kaydetmez); `?level=<id>` her ikisinde de çalışır. Kazanınca `recordResult` + `saveProgress`.
  - Renderer: renkli top ve renkli delikte sembol (● ▲ ■ ◆ ✚) — delikte halkanın içinde düz sprite, topta küçük çıkartma dokusu.

- [ ] **Step 1: Failing testler:** `failReasonText covers every reason`; `formatCountdown switches to tenths under ten seconds`; e2e: `winning shows stars and saves progress` (w1-01 kazan → 1–3 yıldız görünür; sayfa yenilenince `localStorage['tilt.progress.v1']` w1-01 kaydını içerir); `lab level list loads` (`?lab` → ilk lab seviyesinin adı görünür).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** `npm test`, `npm run build`, `npm run e2e` → PASS.
- [ ] **Step 5:** Commit: `feat(ui): stars, fail reasons, limits and colour symbols`.

---

### Task 12: Laboratuvar seviyeleri, doğrulama ve yayın

**Files:**
- Create: `src/levels/lab/lab-01.json` … `lab-10.json`
- Modify: `src/levels/index.ts`, `tests/levels/solutions.ts`, `tests/levels.test.ts`, `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: bütün önceki task'lar.
- Produces: her biri **tek mekanik, güvenli** (spec 5.8 kuralı), 10×16 masa:

| id | Ad (tr / en) | Mekanik | Hedef |
|---|---|---|---|
| lab-01 | Sekme / Bounce | kauçuk ve metal duvarlar | allBallsInGoals |
| lab-02 | Bumper / Bumper | direk + 3 bumper | allBallsInGoals |
| lab-03 | Rampa / Ramp | rampa ile alçak duvarın üstünden atlama | allBallsInGoals |
| lab-04 | Tepeler / Hills | 2 tepe + 1 çukur | allBallsInGoals |
| lab-05 | Zamanlama / Timing | hareketli bariyer + dönen çubuk | allBallsInGoals |
| lab-06 | Zeminler / Floors | buz, kum, kauçuk bölgeler | allBallsInGoals |
| lab-07 | Hız / Boost | hızlandırıcı ped | allBallsInGoals |
| lab-08 | Sırayla / In order | 3 kontrol noktası, strict | checkpoints |
| lab-09 | Renkler / Colours | 2 renkli top, 2 renkli delik | matchColors |
| lab-10 | Sınırlar / Limits | 3 top, minBalls 2, maxMoves 4, timeLimitSec 40 | allBallsInGoals |

- [ ] **Step 1: Failing testler** (`tests/levels.test.ts`): `every lab level validates`; `%s is solvable by its scripted input` (LAB için, `SOLUTIONS[id]` zaman çizelgesi); `lab-09 putting a ball in the wrong colour fails`; `lab-10 losing two balls fails, losing one does not`.
- [ ] **Step 2:** FAIL (seviyeler yok). **Step 3:** Seviyeleri tasarla; her biri için çözüm zaman çizelgesini bul (Plan 1'deki gibi geçici rastgele arama testiyle; arama dosyası commit edilmez). Par değerleri: bulunan çözümün süresi yukarı yuvarlanır (+%25), hamle = çözümdeki hamle sayısı. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: e2e:** her lab seviyesinin dikey 390×844 ekran görüntüsü (`e2e/__shots__/lab-XX.png`); görüntüler incelenir: nesneler okunur mu, renk sembolleri görünür mü, HUD taşmıyor mu.
- [ ] **Step 6:** `npm test && npm run build && npm run e2e` → PASS. Commit + push: `feat(levels): lab levels for every mechanic`. Doğrula: `gh run list -R egesudo/tilt-game -L 1` → success.

---

### Task 13: Telefon testi (kullanıcıyla)

- [ ] **Step 1:** Kullanıcıya `https://egesudo.github.io/tilt-game/?lab` + kontrol listesi: (a) kauçuk duvar belirgin sekiyor, metal kaygan; (b) bumper itişi tatmin edici, aşırı değil; (c) rampadan atlama okunur; (d) tepe/çukur zemin eğimi gözle seçiliyor; (e) hareketli engeller akıcı, takılma yok; (f) buzda kayma, kumda yavaşlama hissediliyor; (g) hızlandırıcı yönü belli; (h) kontrol noktası sırası ve kilitli delik anlaşılır; (i) renk sembolleri seçilebiliyor; (j) yıldızlar ve "Yeni rekor" doğru; (k) `?debug` fps lab-05 ve lab-06'da.
- [ ] **Step 2:** Geri bildirime göre yalnızca `config.ts` değerleri ve lab seviyeleri değişir; her değişiklikte `npm test` PASS. Commit: `tune: obstacle feel from device test`.

---

## Kararlarım (onayına sunulanlar)

Spec bunları açıkça söylemiyor; ben şöyle karar verdim:

1. **Yanlış renkli deliğe düşen top (matchColors) seviyeyi kaybettirir.** Delikler fiziksel olarak her topu yutar; "bu delik bu topu almaz" davranışı gerçekçi görünmez. `allBallsInGoals` seviyelerinde delik rengi önemsizdir.
2. **`minBalls`** = kaç topun hedefe girmesi yettiği. Fazla toplar tuzağa düşebilir; kayıp ancak kalan toplar `minBalls`'a yetmeyecek hale gelince olur.
3. **Kilitli hedef deliği** kapaklıdır: top üstünden yuvarlanıp geçer, çekim de yoktur.
4. **Kontrol noktasını herhangi bir top geçebilir** (çok toplu seviyelerde ortak ilerleme).
5. **Zemin bölgeleri ayrı collider değil**, topun o anki yüzey değerlerini değiştirir. Böylece bölge kenarında tümsek oluşmaz.
6. **Tepe/çukur için bütün zemin heightfield olur**, ama yalnızca seviyede tepe varsa. Diğer seviyeler Plan 1'deki kutu zeminle birebir aynı kalır.
7. **İlerleme `localStorage`'da** (ayarlar gibi). `idb-keyval`, hayalet kayıtları büyük olacağı için Plan 3'te gelir.
8. **Şema sürümü 1 kalır.** Yalnızca opsiyonel alan ve yeni tür eklendiği için eski seviyeler bozulmaz; henüz kayıtlı oyuncu seviyesi de yok.
9. **Başlangıç sayıları** (telefon testinde ayarlanır): bumper çıkış hızı 6 birim/s, hızlandırıcı ivmesi 14 birim/s², buz sürtünmesi 0.02, kum sönümü 2.5.
10. **Laboratuvar seviyeleri** (`?lab`) yalnızca deneme içindir: ilerlemeye ve yıldızlara sayılmaz, Plan 5'teki gerçek seviyelerin taslağıdır.

## Self-review notları
- Spec kapsamı: 5.5'in bütün öğeleri Task 2–7 ve 9'da; 5.6'nın hedef türleri, ek koşulları, yıldızları ve kilitleri Task 8–10'da; 6.1 zemin renkleri ve semboller Task 7 ve 11'de; 6.6 bumper parlaması Task 3'te. Ses/titreşim Plan 4'te.
- Ertelenen küçük sorunlardan bu plana alınanlar: dokunmatik hamle sayımı (Task 8), seviyeye özel malzeme temizliği (Task 2), başlangıçta delik/duvar içindeki top (Task 1).
- Tip tutarlılığı: `ObjectState` Task 2'de tanımlanır, Task 3/6/9 alan ekler; `FailReason` Task 8'de, Task 11'de kullanılır; `GoalSpec` Task 1'de, Task 8'de kullanılır; `WORLDS`/`LAB` Task 10'da, Task 11–12'de kullanılır.
