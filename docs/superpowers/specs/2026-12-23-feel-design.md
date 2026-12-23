# TILT! — Plan 4b: Ses, titreşim ve oyun hissi — Tasarım

**Tarih:** 2026-12-23
**Durum:** kullanıcı onayladı ("Tasarımı onaylıyorum").
**Ana spec:** `2026-12-22-tilt-design.md` §6.6 (hareket ve geri bildirim), §6.7 (ses), §6.5 (ayarlar listesi), §8 tablosundaki 4b satırı.
**Dinleme sayfası:** "TILT! ses denemesi" (claude.ai'de, yalnız kullanıcıya açık). Kullanıcı bütün sesleri telefonda dinledi ve hepsini onayladı ("it is all good"). Sayfanın kaynağı depoda: `docs/superpowers/specs/assets/2026-12-23-sound-reference.html`. Bütün sentez sayıları oradadır. **Bu sayfa sesin ölçüsüdür:** oyundaki her ses, sayfadaki numaralı sesle aynı tınıda olmalı.

## 1. Amaç ve neden

- Oyun bugün sessiz. Görüntüsü "gerçekçi oyuncak / diorama" yönünde (Plan 2b), ama elde tutulan bir oyuncağın sesi ve titreşimi yok.
- Ana spec'in başarı ölçütleri:
  - "Fizik gerçek bir masa gibi hissettiriyor."
  - "Ambiyans ferah, sade ve sakin."
  - Oyuncu başarısızlıktan sonra yarım saniyede yeniden deniyor.
- Ses, bu üç ölçüte hizmet eder:
  - top ile masanın malzemesini kulağa taşır;
  - sakin bir fon kurar;
  - tekrar denemeyi yormaz.
- **Ses karakteri: gerçekçi oyuncak** (kullanıcı kararı). Ahşap masada çelik top: duvarda ahşap "tok", keçede uğultu, deliğe yumuşak düşüş, müzik kutusu ödül sesleri.

## 2. Hedefler

1. **Yuvarlanma sesi:**
   - Topun hızı ve altındaki zemin belirler (keçe, ahşap, buz, kum, kauçuk).
   - Top havadayken ya da duruyorken sessizdir.
2. **Çarpma sesleri:**
   - Duvar ya da engel malzemesine göre çalar: ahşap, metal, kauçuk. Top topa çarpınca da ses vardır.
   - Çarpma gücüyle sürekli değişir: hafif çarpma yumuşak ve kısadır; sert çarpma yüksek, parlak ve biraz daha uzundur.
3. **Olay sesleri:**
   - bumper;
   - hedef deliği;
   - kenardan sekme;
   - yanlış renk;
   - tuzak;
   - kontrol noktası;
   - hedeflerin açılması;
   - yıldız sayısına göre kazanma melodisi;
   - yeni rekor.
4. **Müzik:** sakin, yavaş akorlu pad (dinleme sayfasındaki M1). Menüde ve oyunda kesintisiz sürer; ekran geçişinde baştan başlamaz.
5. **Titreşim** (destekleyen cihazlarda): bumper 10 ms, deliğe düşme 20 ms, kazanma deseni, tuzak deseni.
6. **Görsel his:**
   - hedef deliğine düşüşte küçük parçacık halkası;
   - sert çarpmada çok hafif kamera sarsıntısı.

   Bumper parlaması zaten var (Plan 2b).
7. **Ayarlar:** ayarlar ekranına "Ses" bölümü eklenir:
   - Ses kaydırıcısı;
   - Müzik kaydırıcısı;
   - Titreşim anahtarı (yalnız titreşimi destekleyen tarayıcıda görünür).

## 3. Hedef olmayanlar

- Ses dosyası yok. Bütün sesler çalışırken kodla üretilir (ana spec §2).
- Dünya başına ayrı müzik yok. Dinleme sayfasındaki M2 ve M3 ileride dünya 2 ve 3'ün müziği olabilir; Plan 5'te konuşulur.
- iPhone'da titreşim yok: web sayfası titreşemez. Sessizce atlanır, bildirim gösterilmez.
- Menü demosu ses çıkarmaz (bkz. §8). Hayaletler (rekor, çözüm) ses çıkarmaz.
- Sandbox editörünün sesleri bu planda yok (Plan 6).

## 4. Kesin olarak istenmeyenler

- **Yoran ses:** anında yeniden başlama yüzünden tuzak sesi, çarpmalar ve kazanma melodisi çok sık tekrarlanır. Hiçbiri uzun, cezalandırıcı ya da hüzünlü olmamalı. Tuzak sesi kısa ve tok kalır, melodi taşımaz.
- **Kulağı tırmalayan yığılma:** top bir duvara titreyerek yaslandığında ses makineli tüfek gibi üst üste binmemeli.
- **Kare düşmesi:** ses yüzünden oyun takılmamalı; ses, fizik ve çizimden pay çalmamalı.
- **Sürpriz yükseklik:** ilk dokunuşta ya da sekme geri gelince ses patlaması olmamalı. Müzik yavaşça girer.
- **Analitik:** hiçbir ses ya da ayar verisi bir yere gönderilmez (kullanıcının değişmez kuralı).

## 5. Kısıtlar

- **Web Audio**, ana spec §6.7: ses ilk dokunuşta açılır, sekme gizlenince durur.
- **iOS Safari:** ses bağlamı yalnız bir kullanıcı hareketiyle başlatılabilir. `navigator.vibrate` yoktur.
- **Fizik belirlenimci kalmalı:** bot, hayaletler ve çözümler aynı simülasyonu kullanır. Çarpma gücünü ölçmek fiziği değiştirmemeli. Mevcut bütün bot/çözüm testleri aynen geçmeli.
- **Azaltılmış efekt** (ana spec §6.6, diorama tasarımı §8): sarsıntıyı ve parçacıkları kapatır. Ses ve titreşim ondan etkilenmez; onların kendi ayarları vardır.
- **Ayarlar** localStorage'da sürümlü tutulur. Eski sürümden göç, eski anahtarı silmez (Plan 4a'nın kuralı). Depolama kapalıysa bellek içi yedeğe düşülür (Plan 4a'daki `safeStorage`).
- **Çeviri:** yeni bütün metinler Türkçe ve İngilizce (`src/i18n/strings.ts`).

## 6. Yaklaşımlar

1. **Canlı sentez — seçilen** (kullanıcı kararı: "Live as on the page"). Her ses, çaldığı anda dinleme sayfasındaki gibi Web Audio düğümleriyle üretilir.
   - Artısı:
     - Kullanıcının onayladığı ses birebir oyuna gelir.
     - Çarpma gücü sürekli bir değerdir; ses de onunla sürekli değişir.
   - Eksisi: her vuruş birkaç düğüm kurar. Bunu ses sınırı ve bekleme süreleri dengeler (§7.6).
2. **Açılışta bir kez üretip saklamak.** Vuruş başına maliyet daha düşük olurdu. Ama ilk dokunuştan sonra bir hazırlık adımı gerekir ve çarpma gücü sabit birkaç seviyeye iner. Seçilmedi.
3. **Hazır ses dosyaları.** Ana spec'in "kodla üretilir, dosya yok" kararına aykırı, indirme boyutunu büyütür. Elendi.

## 7. Tasarım

### 7.1 Ses haritası (oyundaki olay → dinleme sayfasındaki ses)

| Olay | Ses | Titreşim | Görsel |
|---|---|---|---|
| Top duvara/engele çarpar | Malzemeye göre 1–6 (ahşap, metal, kauçuk), güçle sürekli | — | Güç ≥ eşik: hafif kamera sarsıntısı |
| Top topa çarpar | 7 | — | — |
| Bumper | 13 (lastik + yay) | 10 ms | Parlama (var) |
| Hedef deliğine düşme | 16 (tahta + küçük çan) | 20 ms | Parçacık halkası |
| Kenardan sekme (`ballSkimmed`) | 17 | — | — |
| Yanlış renk (`ballRejected`) | 18 | — | — |
| Tuzak | 19 (tok düşüş) | 60-40-60 ms | — |
| Kontrol noktası | 21 | — | (var) |
| Hedefler açıldı | 22 | — | (var) |
| Kazanma | 23 / 24 / 25 (1–3 yıldız) | 30-60-30-60-90 ms | (var) |
| Yeni rekor | Kazanma melodisinin ardından 26 | — | — |
| Yuvarlanma | 8–12, zemine ve hıza göre | — | — |

- Seçimler: bumper 13, hedef 16, tuzak 19, müzik M1. Bunlar benim önerim; kullanıcı itiraz etmedi.
- Zemin eşlemesi:
  - Bölge malzemeleri doğrudan eşlenir: buz → 10, kum → 11, kauçuk → 12.
  - Bölge yoksa masanın yüzeyine bakılır:
    - keçe yüzeyleri (`felt`, `feltNeutral`, `ramp`, `chevron`) → 8;
    - `wood` → 9;
    - `brushed` (metal) → 9, ahşabın parlak tınısı.

  Son eşleme benim kararım; telefon testinde değişebilir.

### 7.2 Çarpma gücü

- Simülasyon yeni bir olay yayar: top bir statik ya da hareketli gövdeye çarptığında `ballHit`.
  - Olay şunları taşır: hangi top, çarptığı malzeme (`wood` | `metal` | `rubber` | `ball`) ve 0–1 arası güç.
  - Güç, topun çarpma yönündeki hız kaybından gelir. Dinleme sayfasında güç = darbe hızı / 11 birim/s, üstü 1'e kırpılır.
- **Eşik:** dinleme sayfasında 0.6 birim/s altı sessizdir. Böylece duvara yaslanıp titreyen top ses yağdırmaz.
- **Bekleme:**
  - aynı top ve aynı yüzey için 50 ms (dinleme sayfasındaki değer);
  - bumper için mevcut bekleme süresi.
- Olay fiziği değiştirmez; yalnızca gözlemdir. Bot, hayalet ve kayıt sistemi bu olayı yok sayar.
- Malzeme seviyedeki engelin `material` alanından gelir:
  - `default` → ahşap;
  - `metal` → metal;
  - `rubber` → kauçuk;
  - masanın çerçevesi ahşaptır.
- **Zemine düşüş** (rampadan, tepe kenarından, çukura; benim kararım): zemine dikey çarpmalar duvar sesi çalmaz.
  - Daha yüksek bir eşiği geçen düşüşler, altındaki zeminin yuvarlanma tınısından kısa ve boğuk bir "pat" çalar:
    - keçede yumuşak;
    - ahşapta tok;
    - kumda en boğuk;
    - buzda ince.
  - Eşiğin altı sessizdir: zeminde seken ya da duran top tıkırdamaz.
  - Dinleme sayfasında bu ses yoktu; telefon testinde ayrıca sorulur.
- **Görünmez cam kapak:** sessizdir. Görünmeyen bir şeyden ses gelmesi tuhaf olurdu.
- **Ölçek** (benim kararım): oyunun fiziği dinleme sayfasından yavaştır (yerçekimi ve en çok 45° eğim). "Sayfadaki gibi" demek aynı hafiften serte aralığı demektir, aynı birim/s değil. Plan önce oyundaki gerçek çarpma ve yuvarlanma hızlarını ölçer, sonra güç ve hız ölçeğini öyle kurar:
  - oyunda sık görülen sert çarpma ≈ 1;
  - sık görülen hızlı yuvarlanma ≈ 1.

  Sarsıntı eşiği 0.55 bu ölçeğe göre anlam taşır.

### 7.3 Müzik

- M1 "Sıcak pad", dinleme sayfasındaki gibi:
  - dört akorluk döngü (Fmaj9, Cmaj7, Dm9, B♭maj7), her biri 8 s;
  - yavaş giriş ve çıkış.
- **Ne zaman başlar:** ilk kullanıcı hareketinde (ses açıldığında) başlar ve uygulama açık kaldıkça sürer. Ekranlar arası geçişte kesilmez.
- **Ne zaman durur:**
  - Sekme gizlenince bütün ses bağlamı askıya alınır; görünür olunca kaldığı yerden sürer.
  - Müzik kaydırıcısı 0'da ise müzik motoru hiç çalışmaz (boşuna işlemci harcamaz).

### 7.4 Yuvarlanma

- Her top için bir yuvarlanma sesi, en çok 3 top.
- Hız 0–1'e ölçeklenir. Dinleme sayfasında hız / 11 birim/s.
- Top havadayken (zeminle teması yokken), bir deliğe yakalanmışken ya da oyun duraklatılmışken sessizdir.
- Zemin değişince ses yumuşak geçer: tını anında atlamaz, 40 ms kadar kayar.

### 7.5 Görsel his

- **Parçacık halkası:** top hedef deliğine yakalanınca, deliğin ağzından dışa açılan 12–16 küçük parçacık, 0.6 s içinde söner. Renk: mercan ve beyaz (dinleme sayfasındaki gibi).
- **Kamera sarsıntısı:** güç ≥ 0.55 olan çarpmalarda kamera çok az titrer (birkaç milimetre ölçeğinde), 150 ms içinde söner. Kameranın konumunu kalıcı değiştirmez.
- Azaltılmış efekt açıkken ikisi de kapalıdır.

### 7.6 Ses sınırı

- Aynı anda en çok belirli sayıda tek-atımlık ses çalar (öneri: 24).
- Sınır dolunca yeni gelen sesin şiddeti en düşük olanın yerine geçer ya da düşer. Kullanıcı bunun farkına varmamalı.

### 7.7 Ayarlar

- **Ayarlar v3:**
  - `sfxVolume` (0–1, varsayılan 0.8);
  - `musicVolume` (0–1, varsayılan 0.35);
  - `vibration` (varsayılan açık).

  v2'den göç: yeni alanlar varsayılanla eklenir, v2 anahtarı silinmez.
- **Ayarlar ekranı:** yeni "Ses" bölümü, "Görünüm" ile "Dil" arasında:
  - Ses kaydırıcısı;
  - Müzik kaydırıcısı;
  - Titreşim anahtarı (yalnız `navigator.vibrate` varsa görünür).
- **Ses kaydırıcısı** bırakılınca örnek olarak orta güçte bir ahşap çarpma (ses 2) çalar. **Müzik kaydırıcısı** canlı etkilidir.
- 0 = kapalı; ayrıca "sessiz" düğmesi yok.

### 7.8 Sesin açılması

- İlk `pointerdown` ya da `keydown`'da ses bağlamı kurulur ya da sürdürülür.
- İlk açılışta (doğrudan seviye 1) oyuncunun ilk dokunuşu masayı eğer; ses de o an açılır. Ayrı bir "sesi aç" düğmesi yok.
- iPhone'da hareket izni kartındaki dokunuş da sesi açar.
- **iPhone sessiz anahtarı** (kullanıcı kararı: "Follow silent switch"): telefon sessizdeyken oyun ses çıkarmaz. Oyuncunun kendi müziği ya da podcast'i alttan çalmaya devam eder, oyun onu durdurmaz.
  - Bu, web sayfasındaki sesin varsayılan davranışıdır; ses oturumunu değiştiren bir kod eklenmez (`navigator.audioSession` ya da sessiz medya hilesi yok).

## 8. Benim kararlarım (kullanıcının kontrolü için)

1. **Sürüm seçimleri:** bumper 13, hedef 16, tuzak 19, müzik M1.
2. **Menü demosu sessiz:** yalnız müzik çalar. Demo kendi kendine oynarken çarpma sesleri menüde gürültü olurdu.
3. **Hayaletler sessiz:** rekor ve çözüm hayaleti yalnız görseldir.
4. **Yeni rekor:** kazanma melodisinin hemen ardından kısa bir koşu (26) gelir; ayrı titreşim yok.
   - Yalnız kayıtlı bir önceki en iyi süre geçildiğinde çalar.
   - İlk bitirişte ve yalnız hamle iyileşmesinde çalmaz. Neredeyse her yeni seviyede çalsa yorardı.
   - "Rekor" rozeti bugünkü kuralıyla kalır.
5. **Duraklatma:** müzik sürer, yuvarlanma susar.
6. **Zemin eşlemesi:** `brushed` metal zemin ahşap yuvarlanma sesi (9) alır. Ayrı bir metal yuvarlanma sesi dinletilmedi.
7. **Titreşim anahtarı:** desteklemeyen tarayıcıda (iPhone) hiç görünmez.
8. **Varsayılanlar:** ses 0.8, müzik 0.35, titreşim açık.
9. **Sesin açılması:** ilk dokunuşla açılır, ayrı düğme yok.
10. **Azaltılmış efekt:** sesi ve titreşimi etkilemez.
11. **Zemine düşüş:** kendi kısa, boğuk "pat" sesi var (§7.2); cam kapak sessiz.
12. **Ölçek:** oyunun gerçek hızlarına göre ölçülüp kurulur, sayfanın birim/s değerleri doğrudan alınmaz (§7.2).

## 9. Uygulayıcıya bırakılanlar

- Çarpma gücünü ölçme yolu: adım öncesi ve sonrası hız farkı, ya da Rapier temas kuvveti olayları. Şart: fiziği değiştirmemesi ve belirlenimci olması.
- Kod düzeni: ana spec `src/game/audio/` (sfx, rolling, ambience) ve `src/game/fx/` (parçacıklar, sarsıntı) öneriyor.
- Test yolu:
  - Web Audio birim testlerinde yok. Olay → ses eşlemesi, güç hesabı, ses sınırı ve ayar göçü saf fonksiyonlar olarak birim testlenir.
  - Ses grafiği e2e'de `?debug` üzerinden sayılan "çalınan ses" kayıtlarıyla doğrulanır.
- Tını ince ayarları: dinleme sayfasındaki sayılar başlangıç noktasıdır. Değerler `CONFIG.audio` altında toplanır; telefon testinde yalnız bunlar değişir.

## 10. Başarı ölçütleri

- **Telefon testi** (kullanıcıyla, Plan 4b'nin son görevi):
  - Masayı eğince yuvarlanma sesi zemine göre değişiyor mu?
  - Duvar sesleri çarpmanın gücünü yansıtıyor mu?
  - Duvara yaslanmış top ses yağdırıyor mu?
  - Hedefte, tuzakta ve kazanmada sesler sayfadaki gibi mi?
  - Müzik menüden oyuna kesintisiz mi?
  - Android'de titreşimler doğru anda mı?
  - Ayarlar → Ses ve Müzik kaydırıcıları anında etkili mi, 0'da tamamen sessiz mi?
  - Sekmeyi değiştirip dönünce ses susup geri geliyor mu?
  - iPhone'da: test için sessiz anahtarı kapalı olmalı. Açıkken oyun sessiz kalıyor ve arkada çalan müziği durdurmuyor mu?
  - Rampadan ya da tepeden düşen topun "pat" sesi doğal mı?
  - Oyun ses açıkken takılıyor mu?
- Mevcut birim ve e2e testlerinin hepsi geçer. Bot ve çözüm testleri aynı sonuçları verir (fizik değişmedi).
