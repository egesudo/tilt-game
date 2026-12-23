# TILT! — Tasarım Belgesi

Tarih: 2026-12-22 · Durum: **Onay bekliyor**

> Masayı eğ, topu yönlendir, doğru deliğe ulaştır. Şans değil; açı, hız ve zamanlama hissi belirler.

---

## 1. Amaç ve neden

Mobil öncelikli, PWA olarak kurulabilen, 3D fizik tabanlı bir beceri oyunu. Oyuncu bütün oyun yüzeyini (90°'ye kadar) eğerek bir veya daha fazla topu engellerin, bumper'ların ve arazinin üzerinden doğru deliğe götürür.

Başarı ölçütü:
- Oyuncu **10 saniye içinde** oynamaya başlıyor.
- Başarısız olduktan sonra "bir kere daha" diyerek **yarım saniyede** yeniden deniyor.
- Fizik "gerçek bir masa" gibi hissettiriyor: zorluk adil, ustalık hissediliyor.
- Ambiyans ferah, sade ve sakin.

## 2. Hedefler / hedef olmayanlar / anti-hedefler

**Hedefler (v1.0)**
- 3 dünyada 30 elle tasarlanmış seviye. İlk 3 seviye aynı zamanda öğretici.
- Jiroskopla kontrol (ana), dokunmatik sürükleme (yedek), masaüstünde klavye ve fare.
- Gerçekçi fakat hafif affedici 3D fizik.
- Kişisel rekor ve **hayalet tekrar** (ghost). 5 başarısızlıktan sonra **çözüm hayaleti**.
- Ana menünün arkasında gerçek bir oynanışın canlı tekrarı (attract demo).
- **Sandbox 1.0**: seviye kur, test et, cihazda kaydet, link ile paylaş.
- PWA: kurulum, tamamen çevrimdışı oyun, güncelleme bildirimi.
- Türkçe ve İngilizce arayüz. Efekt sesleri ve sakin ambiyans müziği kodla üretilir.

**Hedef olmayanlar (v1.0'da yok, kod yapısı sonra eklemeye uygun)**
- Sunucu, hesap, bulut kayıt, liderlik tablosu, topluluk listesi.
- Gelir modeli (reklam ya da satın alma).
- Günlük meydan okuma, başarımlar, kozmetik açılanlar.

**Anti-hedefler (teknik olarak çalışsa bile başarısızlık sayılır)**
- Herhangi bir analitik ya da veri toplama. **Hiçbir veri cihazdan çıkmaz**; analitik altyapısı da eklenmez.
- Şansa bağlı sonuçlar: aynı hareket aynı sonucu vermeli. Rastgele itki yok.
- Kalabalık arayüz: oyun ekranında aynı anda en fazla 4 bilgi öğesi.
- Topun duvarın içinden geçmesi, titremesi veya masadan kaçması.
- Mobilde 50 fps altına düşen akıcılık.
- **Cezalandırıcı ek kurallar** (2026-12-22, kullanıcı kararı; oyunun ruhu hyper casual): süre sınırı, hamle sınırı, yanlış renk ya da yanlış sıra yüzünden kaybetme yok. Zorluk yalnızca engellerden, zeminlerden, toplardan ve parkur tasarımından gelir. Tek kayıp anı tuzak deliktir ve anında yeniden başlar. Ödüle (yıldız, yeni dünya) ulaşmak hiçbir zaman ekstrem çaba gerektirmez.

## 3. Kısıtlar

- Barındırma: GitHub Pages (`https://egesudo.github.io/tilt-game/`), alt yol `/tilt-game/`. HTTPS olduğu için jiroskop ve PWA çalışır.
- Sunucu yok. Bütün durum cihazda tutulur (localStorage ve IndexedDB).
- Ekran yönü: telefonda **dikey**, masaüstü veya web'de **yatay** pencere. Masa geometrisi aynı kalır, yalnızca arayüz yerleşimi değişir.
- iOS Safari'de jiroskop izni yalnızca bir dokunuşla istenebilir. Titreşim (`navigator.vibrate`) iOS'ta yok, sessizce atlanır.
- İlk yükleme bütçesi: sıkıştırılmış hâliyle 1.2 MB altı (Rapier WASM dahil).

## 4. Yaklaşımlar

| | Yaklaşım | Artı | Eksi |
|---|---|---|---|
| **A** | Vite + TypeScript + Three.js + Rapier + Preact | Küçük paket, tam kontrol. Rapier Node'da da çalışır: seviye çözen bot, par değerleri ve çözüm hayaletleri burada üretilebilir. CCD ile top duvardan geçmez. | Oyun motoru araçlarını (sahne, hata ayıklama) kendimiz yazarız |
| B | Babylon.js + Havok | Hazır motor, denetleyici araçlar | 3–4 kat büyük paket, mobilde yavaş ilk açılış |
| — | 2D fizik (matter.js) | Çok basit | Gerçek rampa, tepe ve zıplama yok. Elendi. |

**Seçim: A.** Kullanıcı "devam et" dedi, yaklaşımı açıkça seçmedi; bu nedenle A benim önerim olarak işaretlendi. Belge onaylanırsa kesinleşir.

---

## 5. Oyun tasarımı

### 5.1 Çekirdek döngü
Seviye açılır (masa düz, kısa kamera girişi ve hedef cümlesi) → oyuncu eğer → top(lar) deliğe → sonuç (yıldız, süre, hamle, rekor) → **Sonraki** ya da **Tekrar**. Başarısızlıkta otomatik "Tekrar" odaklı ekran gelir. Tek dokunuşla 0.5 saniyede yeniden başlanır.

### 5.2 Eğim modeli (fizik açısından en kritik karar)
- **Masa fizikte hiç dönmez, yerçekimi döner.** Masa statik bir collider'dır. Eğim, yerçekimi vektörünü masa yerel uzayına döndürür: `g_local = R(tilt)⁻¹ · (0, −9.81·gravityScale, 0)`.
- **Görsel eğim = gerçek eğim × 0.35.** Masa ekranda hafif döner, kamera sabit kalır. Gerçek açıyı ekrandaki **su terazisi göstergesi** gösterir (masa grubunun köşesinde, küçük).
- Eğim iki eksenlidir (pitch/roll). Toplam eğim, yani masa normali ile dünya yukarısı arasındaki açı, seviyenin `maxTiltDeg` değeriyle sınırlanır (varsayılan 45°, en fazla 90°).
- Gerçek eğim hedefe en fazla **200°/s** hızla yaklaşır ve kritik sönümlü bir yay gibi davranır. Bu, "fazla eğdim" ataletini hissettirir.
- Dik açılarda topların kaçmaması için duvarların üstünde görünmez bir **cam kapak** collider'ı bulunur.

### 5.3 Fizik değerleri (başlangıç, ayar dosyasında: `src/game/config.ts`)
| Parametre | Değer |
|---|---|
| Sabit adım | 1/120 s, kare başına en fazla 8 adım |
| Top yarıçapı / kütle | 0.3 birim / 1.0 (çelik hissi: yoğunluk yüksek) |
| Top sürtünme / sekme | 0.5 / 0.25 |
| Yuvarlanma direnci | angularDamping 0.15, linearDamping 0.05 |
| CCD | Açık (bütün toplarda) |
| Duvar sekmesi | 0.35; kauçuk 0.85; metal sürtünme 0.15 |
| Delik yakalama hızı | Düzlemsel hız 2.4 birim/s altı → düşer |
| Delik kenar çekimi | Yarıçapın 1.3 katı içinde, merkeze doğru zayıf kuvvet (affedici yardım) |
| Jiroskop | Kazanç 2.0, ölü bölge 1.5°, düşük geçiren filtre α = 0.25 |

"Hafif affedici" yardımlar yalnızca şunlardır: delik kenar çekimi, sensör titreşim filtresi, kalibrasyon. Bunların dışında yardım yok.

### 5.4 Kontroller
- **Jiroskop (ana):** `DeviceOrientationEvent` beta/gamma değerleri, kalibre edilmiş nötr duruşa göre. Ekran yönü telafi edilir. iOS'ta "Hareket kontrolünü aç" düğmesi gösterilir. Seviye başında otomatik kalibrasyon yapılır, duraklat menüsünde de "Kalibre et" bulunur.
- **Dokunmatik (yedek):** Ekranın herhangi bir yerinde sanal joystick. Parmak 90 px uzaklaşınca tam eğim. Parmağın altında ince bir halka çizilir.
- **Masaüstü:** WASD veya ok tuşları (yumuşak artış), fareyle sürükleme, R ile yeniden başlatma, Esc ile duraklatma.
- Ayarlar: kontrol modu (Otomatik / Jiroskop / Dokunmatik), hassasiyet, X/Y ters çevirme.
- **Hamle tanımı:** Bir sürekli eğme hareketi bir hamledir. Dokunmatikte parmak iner ve kalkar. Jiroskop ve klavyede eğim 3°'yi aşar, sonra 250 ms boyunca ölü bölgeye döner.

### 5.5 Seviye öğeleri
- **Delikler:** `goal` (hedef) ve `trap` (tuzak). Renkli hedef delik yalnızca kendi rengindeki topu yutar; başka renkteki top üstünden yuvarlanıp geçer (ceza yok). Hedef delikler bütün kontrol noktaları toplanana kadar kapaklıdır.
- **Duvar ve blok** (malzeme: varsayılan / kauçuk / metal), **direk**.
- **Bumper:** çarpışma normali yönünde itki verir, ışık ve ses geri bildirimi yapar.
- **Rampa** (eğimli kama), **tepe / çukur** (heightfield yaması).
- **Hareketli bariyer** (yol üzerinde, ileri-geri) ve **dönen çubuk** (kinematik).
- **Zemin bölgeleri:** buz (çok düşük sürtünme), kum (yüksek sönüm), kauçuk (yüksek sekme).
- **Hızlandırıcı ped:** ok yönünde kuvvet uygular.
- **Kontrol noktası:** toplanması gereken halka; sıra yoktur, hepsi toplanınca hedef deliklerin kapağı açılır.

### 5.6 Hedef türleri ve puanlama
- Hedef: `allBallsInGoals` (renkli delikler yalnızca kendi rengini aldığı için renk eşleştirme de bununla kurulur). Ek seçenekler, hepsi ceza içermez: `minBalls` (kaç topun yettiği, fazlası kaybedilebilir), `checkpoints` (toplanacak halkalar). Süre sınırı ve hamle sınırı yoktur.
- **Yıldızlar (yalnızca süs, kilit açmaz):** ★ bitir. ★★ süre ≤ par süre. ★★★ hem süre ≤ par süre hem hamle ≤ par hamle. Par değerleri çözen botun süresinin rahat bir katıdır (yaklaşık 1.5×), elle yuvarlanır.
- **Kilit açma:** bir seviyeyi bitirmek sonrakini açar. Bir dünyanın bütün seviyelerini bitirmek sonraki dünyayı açar. Yıldız eşiği yoktur.

### 5.7 Kalıcılık (oyuncuyu geri getiren tasarım)
1. **Anında yeniden başlama:** can yok, ceza yok, bekleme yok.
2. **Kişisel rekor + hayalet:** her seviyenin en iyi koşusu saklanır. Sonraki denemede yarı saydam hayalet top olarak yarışılır (ayarlardan kapatılabilir). Bitişte süre farkı gösterilir: "−0.42 s".
3. **Çözüm hayaleti:** aynı seviyede 5 başarısızlıktan sonra sessiz bir "Nasıl yapılır?" düğmesi çıkar. Tasarımcının çözümü hayalet olarak oynatılır. Bu yıldızları etkilemez.
4. **Yıldızlar ve dünya kilitleri:** yıldızlar "bir yıldız daha" isteği uyandıran süslerdir; ilerlemeyi asla engellemez, dünyalar bitirerek açılır.
5. **Sandbox ve paylaşım linki:** oyuncu kendi seviyesini arkadaşına gönderir. Link açılınca seviye doğrudan oynanır.
6. **Canlı demo:** ana menünün arkasında gerçek bir koşunun tekrarı oynar; oyunun ne olduğu sözsüz anlatılır.
- **Hayalet kaydı:** topların konum ve yönü 30 Hz'de örneklenir, int16 olarak nicelenir, delta ile sıkıştırılır. 60 saniyelik koşu yaklaşık 10 KB'tır. Tekrar oynatılırken ara değer hesaplanır. Bu yöntem cihazlar arası fizik determinizmine bağımlı değildir.

### 5.8 Dünyalar ve 30 seviyelik zorluk eğrisi
| Dünya | Tema / yeni mekanik | Seviyeler |
|---|---|---|
| 1 — Başlangıç | Eğme, yavaş giriş, tuzak, labirent duvarları, dar koridor | 1–3 öğretici (her biri tek fikir), 4–10 artan zorluk |
| 2 — Hareket | Bumper, rampa ve zıplama, tepe/çukur, hareketli ve dönen engeller | 11–20 |
| 3 — Usta | Buz, kum, kauçuk, hızlandırıcı, çoklu top, renkli toplar ve delikler, kontrol noktaları | 21–30 |

Kural: her dünyada her yeni mekanik önce **tek başına güvenli** bir seviyede tanıtılır, sonra mevcut mekaniklerle birleştirilir. Her dünyanın 5. ve 10. seviyesi bir "zirve" seviyesidir. Her seviye, çözen botun bulduğu bir çözüme ve elle oynanmış bir doğrulamaya sahip olmak zorundadır.

### 5.9 Öğretici (metin duvarı yok)
- **Seviye 1, "Eğ":** düz yol, tek hedef. Animasyonlu el/telefon ikonu eğme hareketini gösterir.
- **Seviye 2, "Yavaş gir":** delik kenarında hızlı geçilirse küçük bir ipucu çıkar: "Yavaşla".
- **Seviye 3, "Kaçın":** ilk tuzak delik. İlk tuzak düşüşünde tek satır ipucu gösterilir.

### 5.10 Sandbox 1.0
- **Editör ekranı:** üstten ortografik görünüm, ızgara (0.5 birime yapışma), iki parmakla yakınlaştırma ve kaydırma.
- **Palet:** mobilde alt çekmece, masaüstünde yan panel.
- **Etkileşim:** dokun-yerleştir, sürükle-taşı, döndürme (15° adım), boyut tutamaçları, sil, geri al/yinele (50 adım).
- **Panel ve doğrulama:** özellik paneli ve seviye ayarları (ad, boyut, maksimum eğim, hedef, par). Canlı doğrulama listesinde bir hataya dokunmak ilgili nesneyi seçer.
- **Test oyna ↔ düzenle:** tek dokunuşla geçilir. Seviye "Doğrulandı" sayılması için yaratıcısının seviyeyi bitirmesi gerekir; herhangi bir düzenleme doğrulamayı siler.
- **Kayıt ve paylaşım:** "Seviyelerim" IndexedDB'de tutulur. Paylaşım için JSON lz-string ile sıkıştırılır ve `#lvl=…` linkine eklenir. Yalnızca doğrulanmış seviyeler paylaşılabilir. İçe aktarmada 50 KB sınırı, şema doğrulaması ve temizleme yapılır.

---

## 6. Arayüz ve kullanıcı deneyimi

### 6.1 Renk paleti: "Gün ışığı pastel" (anlamsal tokenlar)
| Token | Hex | Kullanım |
|---|---|---|
| `--bg` | `#F4F1EA` | Uygulama arka planı (kirli beyaz) |
| `--surface` | `#FFFFFF` | Kartlar, paneller |
| `--board` | `#CFE0D3` | Masa yüzeyi (adaçayı) |
| `--board-edge` | `#B4CBBB` | Masa kenarı, duvar gölgesi |
| `--wall` | `#FBFAF7` | Duvarlar (mat beyaz) |
| `--accent` | `#FF6B5B` | Hedef delik halkası, birincil düğme (mercan) |
| `--on-accent` | `#1F2328` | Mercan üzerindeki metin (kontrast 4.6:1) |
| `--trap` | `#2E3440` | Tuzak delik |
| `--text` | `#1F2328` | Ana metin |
| `--text-muted` | `#5C6670` | İkincil metin (bg üzerinde 5.4:1) |
| `--star` | `#F5B83D` | Yıldızlar |
| `--ghost` | `#7FA8FF` | Hayalet top (yarı saydam) |
| `--success` | `#3E9B6E` | Başarı |
| `--ice` / `--sand` / `--rubber` | `#DCEFF7` / `#EAD9B5` / `#E9B8C8` | Zemin bölgeleri, her biri desenli doku ile |

Top renkleri (çoklu top): gümüş, mercan, mavi `#4C7BF4`, yeşil `#3E9B6E`, sarı `#F5B83D`. Renk körlüğüne karşı her topun ve renkli deliğin bir **sembolü** vardır (●, ▲, ■, ◆, ✚).

### 6.2 Tipografi
- **Başlıklar:** *Nunito* 800/900 (yuvarlak, oyuncaksı). **Metin ve sayılar:** *DM Sans* 500/700 (`tabular-nums`).
- İkisi de Türkçe karakterleri (ğ, ş, İ, ı) destekler. Fontlar `@fontsource` ile uygulamanın içinde gelir, CDN gerekmez.
- Ölçek: 40 / 28 / 20 / 16 / 14 px. Satır yüksekliği başlıklarda 1.15, metinde 1.5. 12 px altı metin yok.

### 6.3 Biçim dili
- Yumuşak, oyuncak hissi ("hafif kil" etkisi): köşe yarıçapı 20 px (kart), 999 px (düğme), çift yumuşak gölge, kalın çizgi yok.
- 8 px ızgara; boşluk ölçeği 4 / 8 / 12 / 16 / 24 / 32 / 48.
- Dokunma hedefleri en az 48×48 px, aralarında en az 8 px boşluk.
- **İkonlar:** Lucide tabanlı, 24 px, çizgi kalınlığı 2, yuvarlak uçlar. Oyuna özel ikonlar (top, delik, eğim, hayalet, masa) aynı kurallarla çizilir. Emoji kullanılmaz.
- **Logo:** eğik bir masa üzerinde top. "TILT!" yazısı Nunito 900, ünlem mercan rengi. SVG kaynak, PNG ikonlar 192 / 512 / maskable 512 ve apple-touch 180.

### 6.4 Ekran yerleşimi

**Telefon (dikey)**
```
┌──────────────────────────┐
│ ⏸   1-4  ★★☆     0:12.3  │  ← üst çubuk: duraklat, seviye, yıldız hedefi, süre
│                          │
│   ┌──────────────────┐   │
│   │                  │   │
│   │     3D MASA      │   │  ← masa ekranın ~%75'i
│   │       ●          │   │
│   │            ◎     │   │
│   └──────────────────┘   │
│  ⟲ 3 hamle   ◐ terazi    │  ← alt çubuk: hamle sayacı, eğim göstergesi
└──────────────────────────┘
```

**Masaüstü/web (yatay)**
```
┌───────────────────────────────────────────────┐
│ ⏸ Dünya 1 · 4      ┌─────────────┐     0:12.3 │
│                    │             │            │
│ Hedef:             │   3D MASA   │  ◐ terazi  │
│ Topu deliğe        │   (dikey)   │            │
│ ★★☆ 0:15 / 4 hmle  │             │  ⟲ 3 hamle │
│ Rekor 0:11.9       └─────────────┘  [R] Tekrar│
└───────────────────────────────────────────────┘
```

### 6.5 Ekranlar ve akış
```
Açılış (logo, <1 s) → Ana menü [arkada canlı demo]
  ├─ Oyna → Dünya seçimi → Seviye ızgarası (kilit, yıldız) → Oyun → Sonuç
  ├─ Sandbox → Seviyelerim / Yeni → Editör ⇄ Test oyna → Paylaş
  └─ Ayarlar (kontrol, hassasiyet, kalibrasyon, ses, müzik, titreşim,
              hayalet, azaltılmış efekt, dil, "Uygulamayı yükle")
Oyun içi: Duraklat (Devam, Yeniden başla, Kalibre et, Ayarlar, Çık)
Paylaşım linki açılırsa → doğrudan o seviye → "Seviyelerime kaydet"
```
Kurallar: Geri tuşu ve tarayıcı geri davranışı her zaman bir üst ekrana döner (hash tabanlı yönlendirme). Oyun ekranında arayüz minimumda tutulur; bilgi ancak değiştiğinde öne çıkar.

### 6.6 Hareket ve geri bildirim
- Geçişler 180–240 ms ease-out. Çıkış animasyonu girişten hızlıdır. Düğmeye basınca %96 ölçek ve 120 ms.
- **Oyun hissi:** deliğe düşüşte küçük parçacık halkası ve "tık" sesi. Sert çarpmada çok hafif kamera sarsıntısı (azaltılmış efektte kapalı). Bumper'da parlama.
- `prefers-reduced-motion` ve "Azaltılmış efekt" ayarı sarsıntıyı, parçacıkları, ezilme/nabız/akış animasyonlarını kapatır. Gölgeler açık kalır: hareket değil, derinlik ipucudur (diorama tasarımı §8). "Azaltılmış efekt" ayarı ayrıca düşük kalite kademesini seçer.
- **Titreşim** (destekleyen cihazlarda): bumper 10 ms, yakalama 20 ms, kazanma ve kaybetme deseni.

### 6.7 Ses (Web Audio, kodla üretilen)
- **Yuvarlanma:** filtrelenmiş gürültü; ses düzeyi ve tonu top hızına ve zemine göre değişir (buzda ince, kumda boğuk).
- **Diğer efektler:** çarpışma tıkı (darbe gücüyle), bumper "boing", deliğe düşme, tuzak, kazanma melodisi.
- **Ambiyans:** yavaş akorlu, düşük ses seviyeli bir pad döngüsü. Ayrı ses kontrolü vardır.
- Ses ilk dokunuşta açılır. Sekme gizlenince durur.

### 6.8 Erişilebilirlik ve dil
- Kontrast en az 4.5:1. Bütün düğmelerin etiketi var. Klavyeyle tam gezinme ve görünür odak halkası.
- Renk asla tek başına bilgi taşımaz (sembol + renk).
- i18n: `tr.json` / `en.json`. İlk açılışta cihaz diline göre seçilir, ayarlardan değiştirilir.

---

## 7. Teknik mimari

### 7.1 Paketler
- **Çalışma zamanı:** `three`, `@dimforge/rapier3d-compat`, `preact`, `@preact/signals`, `idb-keyval`, `lz-string`, `@fontsource/nunito`, `@fontsource/dm-sans`.
- **Geliştirme:** `vite`, `typescript`, `vite-plugin-pwa`, `vitest`, `@resvg/resvg-js` (ikon üretimi), `lucide-static` (ikon kaynakları, derlemede SVG olarak gömülür).
- **Ortamda kurulu:** Playwright/Chromium (uçtan uca test, ekran görüntüsü, demo kaydı doğrulama).

### 7.2 Klasör yapısı
```
src/
  main.ts                 giriş, Rapier init, uygulama kabuğu
  game/
    config.ts             bütün ayar değerleri
    engine/               loop (sabit adım), physics, renderer, camera, tilt
    input/                keyboard, pointer, gyro, manager → TiltInput {x,y}
    level/                schema.ts, validate.ts, migrate.ts, loader.ts
    objects/              tür başına bir dosya: mesh + collider fabrikası
    rules/                goals, moves, scoring, events
    replay/               recorder, codec (int16 + delta), player (ghost/demo)
    audio/                sfx, rolling, ambience
    fx/                   parçacıklar, kamera sarsıntısı
  editor/                 sandbox: araçlar, komut yığını, panel
  ui/                     Preact ekranları, HUD, bileşenler, tokens.css, icons/
  store/                  progress, settings, myLevels (sürümlü + migrate)
  i18n/                   tr.json, en.json
  levels/                 w1-01.json … w3-10.json, *.ghost (çözüm)
tools/
  solver/                 Node'da Rapier ile seviye çözen bot → çözüm, par
  icons/                  SVG → PNG ikon üretimi
tests/                    vitest birim testleri, playwright e2e
```
- **Oyun ve arayüz ayrımı:** oyun motoru Preact'ten bağımsızdır; arayüz yalnızca tipli bir API'yi (`loadLevel`, `pause`, `restart`, olaylar) kullanır. Fizik ve çizim döngüsü hiçbir zaman Preact render'ını tetiklemez. HUD 10 Hz'de güncellenir.

### 7.3 Seviye şeması
`LevelData { schemaVersion, id, name, author?, board {width, depth, wallHeight, maxTiltDeg, gravityScale}, balls[], holes[], objects[] (ayrımlı birleşim), goal, par }`
- Koordinatlar: masa merkezi orijin; x sağa, z ekranın üstüne doğru; birim = ızgara hücresi. Varsayılan masa 10 × 16.
- `validate()` okunur hata listesi döndürür. `migrate()` eski sürümleri yükseltir.

### 7.4 Performans bütçesi
- **Hedef:** orta seviye Android'de 60 fps.
- **Çizim:** devicePixelRatio en fazla 2. 50 fps altında 2 saniye kalınırsa çözünürlük otomatik düşer.
- **Sahne:** tek gölge ışığı. Statik geometri birleştirilir, tekrarlı nesnelerde InstancedMesh kullanılır.
- **Yaşam döngüsü:** sekme gizliyken döngü durur. WebGL bağlamı kaybolursa geri yüklenir.

### 7.5 PWA
- `vite-plugin-pwa` (Workbox) kullanılır. Derlenen bütün dosyalar, Rapier WASM ve fontlar önceden önbelleğe alınır, böylece tamamen çevrimdışı çalışır.
- **Manifest:** `display: fullscreen`, `display_override: ["fullscreen", "standalone"]`, `orientation: any`, `start_url` ve `scope` `/tilt-game/`.
- **Güncelleme ve kurulum:** yeni sürüm hazır olunca "Yeni sürüm hazır, yenile" bildirimi çıkar. `beforeinstallprompt` ile "Uygulamayı yükle" düğmesi gösterilir. iOS'ta tek seferlik "Paylaş → Ana Ekrana Ekle" ipucu verilir.
- **Ekran:** oynarken Wake Lock ile ekran açık tutulur. Sayfa kaydırma, yakınlaştırma ve uzun basma menüsü engellenir; güvenli alan boşlukları uygulanır.

### 7.6 Test ve doğrulama
- **Birim testleri (vitest, önce test yazılır):** şema doğrulama, hamle sayımı, yıldız hesabı, hayalet codec'i (kodla-çöz döngüsü), lz paylaşım kodu, kayıt göçü, eğimden yerçekimi hesabı.
- **Fizik testleri (Node + Rapier, başsız):** 90° eğimde top masadan kaçmıyor. En yüksek hızda duvardan geçmiyor. Yavaş top deliğe düşüyor, hızlı top kaçıyor.
- **Çözen bot:** 30 seviyenin her biri için bir çözüm bulunur ve par değerleri üretilir. Bulunamazsa CI kırmızı yanar.
- **Uçtan uca (Playwright):** menü → seviye → bitiş akışı, çevrimdışı açılış, paylaşım linki, mobil ve masaüstü ekran görüntüleri.
- **Manuel:** Android Chrome ve iPhone Safari'de jiroskop testi senin tarafından yapılır; ben sana kontrol listesi veririm.

### 7.7 Yayın
- GitHub Actions: `main` dalına her push'ta test → build → GitHub Pages.
- **Senin tek adımın:** repo Settings → Pages → Source: "GitHub Actions".

---

## 8. Kilometre taşları (ayrıntılı uygulama planı ayrıca yazılacak)
1. **İskelet ve yayın hattı:** Vite, TypeScript, testler, CI, Pages; boş sahne yayında.
2. **Çekirdek his:** masa, top, eğim modeli, klavye, fare, fizik testleri.
3. **Mobil kontrol:** jiroskop, dokunmatik, kalibrasyon. **Telefonda test (sen).**
4. **Seviye sistemi:** şema, delikler, kurallar, ilk 3 öğretici seviye.
5. **Engeller ve malzemeler.**
6. **Hedef türleri, hamle, yıldızlar, dünyalar.**
7. **Hayalet:** kayıt, rekor, çözüm hayaleti, menü demosu; çözen bot.
8. **Arayüz kabuğu:** tasarım tokenları, ekranlar, ikonlar, logo, i18n, ses, titreşim.
9. **30 seviyenin tasarımı**, bot doğrulaması ve par değerleri.
10. **Sandbox 1.0.**
11. **PWA**, performans, erişilebilirlik, son cilalama, v1.0 yayını.

**Plan eşlemesi** (2026-12-23'te kullanıcıyla kararlaştırıldı):

| Plan | Kilometre taşları |
|---|---|
| 1 | 1–4 |
| 2 | 5–6 |
| 2b | Diorama görünümü |
| 3 | 7 (menü demosu hariç: oynatıcı hazır olur, demo Plan 4a'da) |
| 4a | 8'in arayüz kısmı: menü, ekranlar, ayarlar, TR/EN, menü demosu |
| 4b | 8'in his kısmı: ses, titreşim, oyun hissi efektleri. Ayrı telefon testi. |
| 5 | 9. Zorluk, bot ile ölçülür; her zirveden sonra bir nefes seviyesi gelir. |
| 6 | 10 |
| 7 | 11 |

## 9. Benim kararlarım (kontrol etmen için)
- A yaklaşımı (açıkça seçmedin, önerim olarak işaretli).
- Görsel eğim katsayısı 0.35, eğim hızı 200°/s, jiroskop kazancı 2.0. Bunlar oyun hissini belirler; telefon testinden sonra birlikte ayarlarız.
- Yıldız kuralları (yalnızca süs). Dünya kilidi: önceki dünyayı bitirmek (kullanıcı kararı).
- 5 başarısızlıkta çözüm hayaleti, yıldızları etkilemiyor.
- Fontlar: Nunito + DM Sans. İkon tabanı: Lucide.
- Varsayılan masa 10 × 16. Yatayda masa dönmez, arayüz yanlara geçer.

## 10. Uygulayıcıya bırakılanlar
- Tek tek seviyelerin geometrisi (5.8'deki eğri ve kurallara uyarak).
- Ses sentezinin ayrıntıları ve ambiyans akorları.
- Parçacık ve ışık efektlerinin ince ayarı (6.6 sınırları içinde).
