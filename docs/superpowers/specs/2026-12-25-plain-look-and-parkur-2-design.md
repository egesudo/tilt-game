# Sade görünüm ve Parkur 2 — tasarım

**Durum:** taslak, onay bekliyor.
**Tarih:** 2026-12-25.
**Sıra:** Plan 7c'den (Parkur) sonra, Plan 7b'den (yarış) önce.

## 1. Amaç ve neden

Oyuncu Parkur'u oynadı ve beğendi: "gayet zevkli, zorluk katman katman artıyor". İki istek getirdi.

**A — Sade görünüm.**
- Gökyüzü, dağ ve uzay mekânları oyuna görsel zevk katmıyor, tuhaf duruyor. Hepsi kalkıyor.
- Oyun her zaman sade ve düz renkli bir arka planda oynanıyor. Basit arayüz felsefesi korunuyor.
- Dünya 1–3'te her bölümün kendi yalın arka plan rengi var.
- Parkur dünyalarında arka plan her zaman krem ve tek seçenek.
- Parkur'da yolun rengi bölümden bölüme değişiyor. Yeni renge geçiş yumuşak bir animasyonla oluyor.

**B — Parkur 2.**
- 10 yeni yol bölümü, 5. dünya olarak geliyor.
- İlerledikçe yeni engeller çıkıyor. Oyun zorlaşıyor ve el-göz koordinasyonunu, yani hassas denetimi olabildiğince zorluyor.

**Başarı ölçütü:** oyuncu telefonda oyunu sade, tutarlı ve hoş buluyor. Parkur 2'de her bölüm yeni bir şey öğretiyor ya da öncekileri birleştiriyor, ve zorluk hissedilir biçimde artıyor.

## 2. Hedefler, hedef olmayanlar, kaçınılacaklar

**Hedefler**
- Mekân sistemi tamamen kalkacak: seçici, görseller, canlılık, ortam sesleri ve kilit bildirimi.
- Dünya 1–3: bölüm başına düz pastel arka plan. Parkur dünyaları (4 ve 5): krem.
- Parkur yolu bölüm başına bir renk alacak ve renk değişimi yumuşak olacak.
- Parkur 2: 10 bölüm. Yeni engeller sırayla tanıtılacak ve zorluk eğrisine uyacak.

**Hedef olmayanlar**
- Yeni fizik mekaniği yok: kayan yol parçası ya da eğilen köprü eklenmiyor. Kullanıcı motorda hazır engellerle ilerlemeyi seçti.
- Menüler ve bölüm listesi renklenmiyor, hep krem kalıyor.
- Yıldızların yeni bir ödülü yok. Mekânlar gidince yıldızlar yalnızca skor olarak kalıyor (oyun hyper-casual, yıldızlar zaten kozmetik).
- Oyun sırasında yolun rengi akmıyor. Renk yalnızca bölüm değişirken değişiyor.

**Kaçınılacaklar**
- Analitik yok, sunucu yok.
- Alıntılanan oyunun kopyası yok: onun adı, paleti, mücevherleri, kendi kendine koşan topu, düşen karoları veya parkurları kullanılmıyor. Bölüm başına renk ve yumuşak geçiş genel bir tekniktir.
- Göz yoran, doygun ya da yazıyı okunmaz yapan renk yok.
- Dünya 1–3'ün 30 bölümü ve lab'in çözümleri değişmiyor. Dünya 4'ün bölüm tasarımı değişmiyor. Yalnız bölüm 6.4'teki yan duvarlar yüzünden kayıtlı çözümleri ve toleransları yeniden ölçülebilir (bkz. 6.4).

## 3. Kısıtlar

- Hyper-casual kuralları aynen geçerli:
  - süre sınırı yok;
  - tuzak ya da düşüş: başarısız paneli ve tek dokunuşla "Tekrar";
  - yıldızlar kozmetik.
- `main`'e doğrudan gönderim, pull request yok. Test önce yazılır. Her karar deftere yazılır.
- Oyunun "hareketi azalt" ayarı açıksa **veya** sistem azaltılmış hareket istiyorsa renk geçişi anında olur. Bu, mevcut yardımcıyla (`look/motion.ts`) aynı kuraldır *(builder'ın kararı)*.
- Okunabilirlik:
  - koyu arayüz metni (`--text` #1F2328) her arka plan renginde en az 4,5:1 kontrastla okunmalı;
  - tepsi ve yol kendi zeminlerinden açıkça ayrılmalı.

## 4. Yaklaşımlar

| | Yaklaşım | Kazanç | Bedel |
|---|---|---|---|
| **Seçilen** | **A önce, sonra B.** Renkler sabit bir pastel paletten bölüm sırasıyla gelir. Yol düz renk yüzeyli olur. Parkur 2 motorda hazır engellerle yapılır. | Hızlı ve sade. Mevcut motor ve bot yeniden kullanılır. | Yeni mekanik yok. Yenilik engel düzeninden gelir. |
| — | Aynı sıra, ama Parkur 2'ye kayan yol parçası ve eğilen köprü gibi yeni mekanikler eklenir. | Daha taze his. | Belirgin biçimde daha büyük iş: yeni fizik, yeni bot desteği. |
| — | Önerilenle aynı, ama yol düz renk yerine mevcut keçe dokusunun renklendirilmiş hâli olur. | Dokulu görünüm korunur. | Sade felsefeyle daha az uyumlu. Doku renkleri bulanıklaştırır. |

Kullanıcı ilkini seçti.

Kullanıcının bu tasarım için verdiği kararlar:
- mekânlar tamamen kalkar;
- arka plan rengi yalnız oyun ekranında görünür;
- yol rengi bölüm bölüm değişir, oynarken akmaz;
- yeni bölümler 5. dünya "Parkur 2" olur ve Parkur bitince açılır.

## 5. A — Sade görünüm

### 5.1 Mekânların kaldırılması

Kalkanlar:
- **Mekân kodu:** `src/game/places/` (sahneler, plakalar, canlılık katmanları), yükleyici (`placeLoader`), arka plaka (`backplate`), canlılık sunucusu (`lifeHost`).
- **Ses ve görsel:** ortam sesleri (`audio/ambience.ts` ve ses motorundaki ortam yolu), mekân görselleri (`public/assets/places`, 7,8 MB) ve bunları üreten betik işleri (`scripts/fetch-assets.mjs` içindeki places, thumbs ve stars işleri).
- **Arayüz:** mekân seçici ekranı, menüdeki "Mekân" düğmesi, "Yeni mekân açıldı" bildirimi ve mekân metinleri.
- **Bunlara ait testler:** birim ve e2e.

Ayrıca:
- Kayıtlı mekân seçimi (`tilt.place.v1`) artık okunmuyor. Varsa açılışta bir kez silinir.
- Kilit kuralındaki "yıldızlar mekân açar" yorumu güncellenir.

**Kalanlar:**
- oda ortam ışığı (`roomEnv`), güneş ve gölge yakalayan zemin düzlemi;
- kamera ve tepsi.

Renderer her zaman bugünkü "Sade" durumunda çalışır; arka plan rengi bölüme göre verilir.

Kalkan dosyalar hafıza ya da hata riski taşımamalı: bir bölüm yükleme e2e testi GPU kaynak sayılarının sabit kaldığını zaten denetliyor; o test geçmeye devam eder.

### 5.2 Bölüm başına arka plan rengi

**Yeni yardımcı:** `backdropColour(worldIndex, levelIndex): string`.
- **Parkur dünyaları** (4 ve 5): her zaman krem `PALETTE.bg` (#F4F1EA).
- **Dünya 1–3:** 10 renklik açık pastel bir paletten. Bölüm sırası `(worldIndex * 3 + levelIndex) mod 10` bir rengi seçer. Böylece aynı dünyadaki komşu bölümler hiç aynı renkte olmaz ve dünyalar aynı sırayla başlamaz.
- **Lab** bölümleri kremdir.

**Palet kuralları** (renkler builder'ın seçimi, kurallar bağlayıcı):
- hepsi açık, düşük doygunlukta pastel;
- `--text` ile kontrast ≥ 4,5:1;
- birbirinden gözle ayırt edilir;
- tepsinin ahşabından ve keçesinden ayrışır (ton farkı yeterli).

**Nereye uygulanır:** oyun ekranının tamamı. Bu, sahne arka planı ile oyun alanını çevreleyen sayfa zeminidir (üst çubuk ve alt çubuk dahil). Panellerin beyaz yüzeyleri, sonuç paneli ve duraklatma menüsü kendi renklerinde kalır.

**Nereye uygulanmaz:**
- menüler, dünya ve bölüm listesi ile ayarlar kremdir;
- menünün arkasında oynayan demo kremdir. Menü krem kalmalı; demonun bölüm rengi menüyü renklendirmez.

**Geçiş:**
- bir bölümden ötekine ("Sonraki") geçerken arka plan rengi yaklaşık 0,4 s'de yumuşakça değişir;
- menüden oyuna girerken renk doğrudan bölümün rengidir;
- azaltılmış harekette geçiş anlıktır.

### 5.3 Parkur yolunun rengi

Yol kirişi ve üst yüzeyi bölümün **yol rengini** alır:
- **Üst yüzey:** düz renk, dokusuz, mat. Bugünkü keçe dokusu yolda kullanılmaz.
- **Kirişin yanları:** aynı rengin koyu tonu (yaklaşık %25 koyu). Böylece yol hacimli okunur.
- **Delikler** koyu kalır, kenarları okunur. Tuzak ve hedef işaretleri bugünkü gibi.

**Renk seçimi:** `pathColour(worldIndex, levelIndex)`. Parkur 1 ve Parkur 2 için toplam 20 renk, renk çemberinde yumuşak adımlarla ilerler. 4-1'den 5-10'a renk sırayla döner; ardışık iki bölüm komşu tonlardır, uç uca zıt değil.
- Renkler krem zeminde açıkça okunmalı: orta doygunlukta ve orta açıklıkta. Çok açık tonlar krem zeminde kaybolur.
- Top (gümüş) her renkte seçilebilmeli.

**Yumuşak geçiş:**
- Parkur'da bir bölümden ötekine geçerken, ya da başarısız/kazanç panelinden "Sonraki" ile ilerlerken, yeni bölümün yolu önceki bölümün renginde başlar.
- Yaklaşık 0,8 s içinde kolay bir eğriyle (ease-in-out) yeni renge akar. Arka plan krem kaldığı için yalnız yol rengi akar.
- Aynı bölümü "Tekrar" ile yeniden başlatmak rengi değiştirmez.
- Listeden doğrudan bir bölüm açmak geçişsiz olur; yol doğrudan kendi rengindedir.
- Azaltılmış harekette geçiş anlıktır.
- Geçiş yalnız görünümü etkiler: fizik, süre ve hamle sayacı etkilenmez. Oyuncu geçiş sürerken oynayabilir.

Dünya 1–3'teki tepsi bugünkü ahşap ve keçe görünümünü korur. Yalnız arka plan rengi değişir.

## 6. B — Parkur 2 (5. dünya)

### 6.1 Dünya

- `WORLDS[4] = { id: 'w5', levels: WORLD5 }`, bölümler `w5-01 … w5-10`.
- İsim: TR "Parkur 2", EN "Path II".
- **Açılış:** Parkur'un (dünya 4) bütün bölümleri bitince. Bu, varsayılan "önceki dünya bitince" kuralıdır; `open` bayrağı yoktur.
- Yıldızlar toplama sayılır.
- Arka plan kremdir; yol renkleri bölüm 5.3'teki çemberin ikinci yarısıdır.

### 6.2 Engeller ve sıra

Hepsi motorda bugün çalışıyor. Yol üstünde ilk kez kullanılıyorlar. Her bölüm bir şeyi öğretir ya da birleştirir. Zirve ve mola rolleri bugünkü eğri kuralını izler: indeks 0 ve 5 mola, 4 ve 9 zirve.

| Bölüm | Rol | Yeni engel | Hassasiyeti nasıl zorlar |
|---|---|---|---|
| 5-1 | mola | **Kontrol noktaları** | Yolun belli yerlerinden sırayla geçmek: rota zorunlu olur. |
| 5-2 | normal | **Buz zemin** | Kayar, fren geç tutar; eğimi önceden geri almak gerekir. |
| 5-3 | normal | **Kum zemin** | Yavaşlatır; kumdan çıkınca birden hızlanan topu yakalamak gerekir. |
| 5-4 | normal | **Sektirici** | Yol kenarındaki sektirici topu boşluğa doğru iter; ondan uzak durmak gerekir. |
| 5-5 | zirve | Buz, dar köprü ve tuzak birlikte | Kaygan dar köprüde tuzaklardan kaçmak. |
| 5-6 | mola | **Hızlandırıcı** | Geniş yolda hızlanıp kontrolü korumak. |
| 5-7 | normal | **Hareketli blok** | Yolu süpüren blok: zamanlama. Beklemek ve geçiş anını yakalamak gerekir. |
| 5-8 | normal | **Dönen kol** | Dönen kol yolu kesiyor: ritmi okuyup geçmek. |
| 5-9 | normal | Kum, sektirici ve hareketli blok | Hız değişimiyle zamanlama birlikte. |
| 5-10 | zirve | Hepsinden seçmeler ve 1,0 genişlikte köprüler | Son sınav. |

Builder bölümleri tasarlarken engelleri bu sırayla tanıtır. Bir bölümün engel karışımını eğri tutmazsa değiştirebilir ve bunu deftere yazar.

### 6.3 Yol üstündeki engeller için kurallar (doğrulama)

Plan 7c'de ertelenen bir eksik burada zorunlu hale geliyor: bugün yol tahtasında başka nesnelerin yalnız merkezi bir parçanın üstünde olmalı. Parkur 2 için:
- **Zemin yamaları** (buz, kum, lastik) ve **hızlandırıcı:** dikdörtgenin tamamı yol üstünde olmalı. Birden çok parçaya taşabilir, ama hiçbir köşesi ve kenar noktası boşlukta olmamalı.
- **Hareketli blok:** gidiş ve geliş uçlarındaki kutu, yani bütün süpürme yolu, yol üstünde olmalı. Rayı keçeye çizildiği için havada ray kalmamalı.
- **Sektirici, duvar, blok ve direk:** taban izi yol üstünde olmalı.
- **Dönen kol:** göbeği yol üstünde olmalı. Kol boşluğun üstünden geçebilir, çünkü bu görsel olarak doğaldır ve oyuncuyu iten şey zaten koldur.
- **Kontrol noktası halkası:** bugünkü gibi bütünüyle yol üstünde.

Yol tahtasında yalnızca köşeden değen iki parça reddedilir. Bu Plan 7c'nin ertelenmiş eksiğiydi; bu bağlantıdan geçilemez.

Her kural için birer doğrulama testi yazılır.

### 6.4 Kirişlerin yan duvarı (fizik)

Plan 7c'de ertelenen bir görüntü hatası burada önem kazanıyor: sektirici topu hızla boşluğa itebilir. Hızlı bir top 1 birimlik bir boşluğa düşerken bir an sonraki kirişin tahtasının içinden geçerek görünüyor.

**Düzeltme:** her parçanın dış kenarları boyunca ince statik yan kutular eklenir. Kutular kiriş altından üst yüzeyin hemen altına kadar uzanır (y −0,6 ile −0,02 arası); üst yüzeye değmez. Böylece birleşim yerinde top yine zıplamaz.

**Kapsam:** yan duvarlar bütün yol tahtalarına, yani dünya 4'e de uygulanır, çünkü aynı görüntü hatası orada da var *(builder'ın kararı)*. Duvarlar üst yüzeyin altında kaldığı için yolda yuvarlanan topa değmez; temiz çözümlerin değişmesi beklenmez. Yine de dünya 4 `ONLY=w4-` ile yeniden çözülür ve ölçülür:
- bölüm dosyaları değişmez;
- toleranslar bantlarında kalmalıdır;
- kalmazsa önce yan duvarın üst sınırı ayarlanır, bölümler değil.

Testler:
- 7c'deki birleşim yeri testi yeşil kalmalı;
- yeni bir test: hızlı bir top boşluğa düştüğünde karşı kirişin içinden geçmemeli.

### 6.5 Bot ve zorluk

Plan 7c'deki kapalı döngü pilot (`solver/pilot.ts`) kullanılır: rota `solver/paths.json`'da, çözüm ve par en hızlı temiz uçuştan, tolerans en sabırlı stilin gürültülü uçuşlarından gelir.

**Eksik:** pilot hareketli engelleri bilmiyor. Hareketli blok ve dönen kol bölümlerinde rotaya **bekleme adımı** eklenir. Bu, "bu noktada dur, şu zaman aralığına kadar bekle" ya da "engel şu konumdan geçince ilerle" anlamına gelir; pilotun gözlemlediği engel konumu kullanılır. Biçimi builder seçer. Gürültülü insan modeli bekleme anında da tepki gecikmesi taşır.

Bant ve süre kuralları bugünküyle aynıdır (mola ≥ 0,6 ve ≤ 10 s; normal ≥ 0,35 ve ≤ 12 s; zirve 0,1–0,35 ve ≤ 18 s). Eğim 25–35°.

Dünya 1–3 ve lab çözümleri değişmez: `ONLY=w5-` ile yeni bölümler çözülür, dünya 4 ise bölüm 6.4'teki gibi `ONLY=w4-` ile yeniden ölçülür.

## 7. Metinler

- `'world.name.5'`: "Parkur 2" / "Path II".
- Parkur 2'nin bölüm adları ve ipuçları TR/EN. İpucu her yeni engeli bir cümleyle tanıtır (ör. "Buz kaygandır: eğimi erken bırak.").
- Mekân metinleri kalkar.

## 8. Test ve kabul

**Birim**
- `backdropColour`:
  - Parkur dünyaları ve lab kremdir;
  - dünya 1–3'te aynı dünyadaki komşu bölümler farklıdır;
  - her renk `--text` ile ≥ 4,5:1 kontrast verir.
- `pathColour`:
  - 20 bölümün her biri bir renk alır;
  - ardışık renkler komşu tonlardır;
  - her renk kremde okunur.
- Renk geçişi:
  - "Sonraki"de önceki renkten başlar;
  - "Tekrar"da ve listeden açılışta geçiş olmaz;
  - azaltılmış harekette anlıktır.
- Doğrulama: bölüm 6.3'teki her kural için bir test.
- Fizik: yan duvar ve birleşim yeri testleri.
- Dünya 5 kilidi: Parkur bitince açılır, bölümleri sırayla açılır.
- Mekân kalıntısı: kod ve testlerde mekân modülü, ortam sesi veya mekân metni kalmaz; eski kayıtlı mekân anahtarı silinir.
- Eğri: dünya 5'in 10 bölümü çözülür ve bantlarına uyar.

**Uçtan uca**
- menüde "Mekân" düğmesi yok; yüklenen görsel dosyaları arasında mekân görseli yok;
- 1-1 ile 1-2 farklı arka plan renginde, menü krem;
- 4-1'de arka plan krem, 4-1'den 4-2'ye "Sonraki" sonrası yol rengi yumuşakça değişiyor (iki ara karede farklı renkler);
- Parkur 2 kartı Parkur bitmeden kilitli, bitince açık;
- 5-7'de hareketli blok topu yoldan itebiliyor ve sonuç başarısız paneli oluyor.

**Telefon testi**
- a. Arka plan renkleri sade ve hoş mu, tepsi okunuyor mu?
- b. Parkur'un krem zemininde yol renkleri ve geçiş hoş mu?
- c. Parkur 2'de her yeni engel anlaşılır mı?
- d. Zorluk artışı ve hassasiyet hissi nasıl?
- e. Genel olarak uygulama daha sade ve tutarlı mı?

## 9. Builder'a kalanlar

- İki paletin gerçek renk değerleri (kurallara uyarak).
- Geçiş eğrisi ve sürelerinin ince ayarı.
- Parkur 2 bölümlerinin şekilleri, engel yerleri, eğimleri, adları ve ipuçları.
- Pilotun bekleme adımının biçimi.
- Mekân kaldırılırken başka kullanımı olan ortak yardımcılar (`look/assets.ts` gibi) yerinde kalır; yalnız mekâna ait girişleri silinir.
