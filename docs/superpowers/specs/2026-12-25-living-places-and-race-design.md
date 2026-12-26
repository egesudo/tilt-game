# Canlı mekânlar, netlik ve Rakibe Karşı Yarış — tasarım

Tarih: 2026-12-25. Durum: taslak, kullanıcı onayı bekliyor. Okuyucu kontrolünün iki sorusu kullanıcıya soruldu ve cevaplandı (§5.2).
Uygulama iki ayrı planla yapılır: **Plan 7a** (netlik + canlı mekânlar) ve ardından **Plan 7b** (yarış). Her planın kendi telefon testi var. Sandbox ve PWA planları 8 ve 9'a kayar.

## 1. Neden

- Kullanıcı Plan 6'yı telefonda denedi: "genel olarak oldukça güzel". Ama görsellik daha net, yüksek kaliteli ve detaylı olmalı.
- Telefonda en çok iki şey göze battı: **arka plan (mekân) bulanık** ve **kenarlarda tırtık** var.
- Mekânlar durağan bir fotoğraf gibi duruyor. Kullanıcı canlılık istiyor: bulut geçişleri, yıldız parlaması, dağdan seken taşlar gibi çevresel hareketler. Yaratıcı seçimleri bana bıraktı.
- Yeni oyun modu: **Rakibe Karşı Yarış**. Oyuncu, yapay zekânın oynadığı bir rakipten önce hedef deliğe ulaşmaya çalışır.

## 2. Kullanıcının kararları (bu oturum)

| Konu | Karar |
|---|---|
| Rakip nasıl görünür | Senin tahtanda **hayalet top**. Rakip seviyenin kendi kopyasında oynar, topu senin tahtanda yarı saydam görünür. |
| Zorluk | **Oyuncu seçer**: Kolay, Orta, Zor. Rakip insan gibi oynar. |
| Yarışın yeri | **Ayrı "Yarış" modu**. Bitirilmiş her seviyede yarışılır; kazanınca o seviyeye **kupa** gelir. **Yıldızlar etkilenmez.** |
| Netlik sorunu | Arka plan ve kenar tırtığı. |
| Arka plan yolu | **Yüksek çözünürlüklü ön plaka**. Animasyonlar onun önünde 3D katmanlar olur. |
| Rakip altyapısı | **Yarış başında üretim**. Bot, insan gibi bir koşuyu arka planda hesaplar, sonra hayalet gibi oynatır. |
| Tırtık ölçümü | "Bakmadan ilerle". Çözümü ben seçerim, telefon testinde `?debug` satırıyla birlikte doğrularız. |

Bunlar daha önceki planlardan da geçerli:
- Hiper-casual kurallar: süre sınırı yok, yanlış renk deliği o topu almaz, tuzak anında baştan başlatır, yıldızlar kozmetik.
- Asla analitik yok. Arka uç yok. Çevrimdışı çalışır.
- Yalnızca CC0 varlıklar kullanılır.
- Testle önce, doğrudan `main` dalına.

## 3. Yaklaşımlar (değerlendirilen ve seçilen)

**Arka plan netliği**
- **A. Ön plaka (seçildi).** Yalnızca kameranın gördüğü bölüm çok yüksek çözünürlükte kesilir. Kamera hep aynı birkaç pozda durduğu için bu yeterli. Tam panorama yansıma ve kalan yönler için kalır.
- **B. Tam 8k panorama (seçilmedi).** Yalnızca 2 kat netleşir ve ekran kartında ~128 MB yer tutar; bazı iPhone'larda çökme riski var.
- **C. Mekânları 3D kurmak (seçilmedi).** Onaylı gerçek fotoğraf görünümünden uzaklaşır ve iş çok büyür.

**Rakip altyapısı**
- **A. Yarış başında, ayrı bir iş parçacığında (worker) koşu üretimi (seçildi).** Her yarış farklı olur, oyun kare hızı düşmez, sonucun süresi baştan bilinir.
- **B. Canlı ikinci fizik (seçilmedi).** Telefonda fizik yükü iki katına çıkar.
- **C. Hazır kayıtlar (seçilmedi).** Her yarış aynı geçer.

## 4. Plan 7a — Netlik ve canlı mekânlar

### 4.1 Ölçülen durum

- Mekân panoraması 360° için 4096 piksel. Bu derece başına ~11 piksel eder.
- Telefonda oyun kamerasının dikey görüş açısı 38°. Ekranı doldurmak derece başına 45–65 piksel ister. Arka plan bu yüzden 4–6 kat büyütülüyor.
- Kaynaklar (Poly Haven):
  - Tonemap'lenmiş JPG 8192×4096, yani derece başına ~22,8 piksel.
  - HDR 16k, yani derece başına ~45 piksel. Dosya başına 300–450 MB; yalnızca derleme zamanında indirilir, oyunla gelmez.
- Kalite basamakları (`CONFIG.look.tiers`):
  - Yüksek basamak en fazla 2× çözünürlükte çizer.
  - iPhone ekranı 3×.
  - Kare hızı 50'nin altına düşerse yönetici (governor) düşük basamağa ve 1–1,5× çözünürlüğe iner.
  - Tırtığın en olası sebebi bu iniş, ama ölçülmedi.

### 4.2 Ön plaka (backplate)

**Kaynak ve ton**
- Her mekân için 16k HDR'dan, kameranın gördüğü yönleri kapsayan bir bölge kesilir.
- Kesilen bölge, bugünkü panoramanın tonuna uydurulur. Yöntem: 8k JPG ile küçültülmüş HDR karşılaştırılarak kanal başına bir ton eğrisi (LUT) çıkarılır.
- Eğri tutmazsa (renk farkı belirgin kalırsa) kaynak 8k JPG olur. Bu durumda netlik "yalnızca" 2 kat artar ve bir karar satırına yazılır.

**Kapsam**
- Bölge, şu pozların görüş alanlarının birleşimidir:
  - oyun pozu,
  - uzak poz (giriş ve kazanma),
  - menü demosu,
  - yatay (masaüstü) ekran.
- Kapsam ve çözünürlük oyuncunun kararı değildir, inşa edenin işidir. Hedef derece başına ≥ 40 piksel. Görüntü dosyası en fazla 4096 piksel kenar.

**Gökyüzü mekânı**
- Oyun kamerası aşağı baktığı için görünen kısım çoğunlukla bulut denizi. Bulut denizi zaten derlemede sentezleniyor (`cloudSea`).
- Ön plaka için bulut denizi o bölgede yüksek çözünürlükte yeniden üretilir.

**Gösterim**
- Ön plaka, panoramanın önünde, kameraya göre sabit büyük bir küre parçası olarak çizilir.
- Ön plakanın kenarı panoramaya yumuşak bir geçişle (alfa) karışır.
- Yansımalar ve ortam ışığı (PMREM) eskisi gibi panoramadan gelir.

**Bütçe ve yükleme**
- Mekân başına ek varlık ≤ 2 MB (webp). Önce panorama gelir, ön plaka arkadan yüklenir.
- Ön plaka gelmezse oyun panoramayla aynen sürer. Hata ekranı çıkmaz.

### 4.3 Kenar tırtığı

Benim kararım; telefon testinde `?debug` satırıyla doğrulanır.

**Basamaklar**
- Yüksek basamak cihaz çözünürlüğüne kadar çıkabilir (en fazla 3×).
- Yönetici daha küçük adımlarla iner: 3 → 2,5 → 2 → 1,75 → 1,5. Bundan sonra düşük basamağa geçer: 1,5 → 1,25.
- Cihaz çözünürlüğü ≥ 2 olan bir telefonda 1,25'in altına inilmez.

**Kenar yumuşatma**
- MSAA (`antialias: true`) kalır.
- Çözünürlük 2'nin altına inerse, tahtanın kenarları için ucuz bir FXAA geçişi eklenir. Yalnızca düşük basamakta çalışır.

**Ölçüm satırı**
- `?debug` satırı etkin çözünürlüğü ve yöneticinin son iniş nedenini (fps değeri) de gösterir.

### 4.4 Canlı mekânlar (animasyonlar)

**Genel kurallar**
- Hepsi ön plakanın önünde, ucuz 3D katmanlar olarak çizilir. Varlıklar CC0 ya da kodla üretilir.
- **Yüksek basamakta** tam yoğunluk, **düşük basamakta** yarı yoğunluk.
- **"Efektleri azalt"** açıkken hiçbir animasyon oynamaz. Mekân durağan ama net kalır.
- Oyun sırasında hiçbir animasyon tahtanın önünden geçmez ve topu örtmez. Kameraya en yakın katman tahtanın arkasında ya da altında kalır.
- Kare bütçesi: orta sınıf telefonda animasyonların toplam payı ≤ 1 ms GPU. Bu, menüde masaüstünde ölçülen kare süresine oranla kontrol edilir.
- Animasyonlar menü demosunda ve uzak pozda daha görünür olur. Oyun pozunda tahtanın altında ve çevresinde akarlar.

**Bulutların üstü**
1. **Bulut katmanları:** 2–3 derinlikte yumuşak bulut kartları (doku bulut denizinin maskesinden), tahtanın altından ve yanlarından yavaşça geçer. Arada bir ince bir bulut tülü kameranın önünden, tahtanın arkasında kalarak süzülür.
2. **Kuş sürüsü:** ufukta, her 20–40 saniyede bir V düzeninde geçen küçük siluetler.
3. **Güneş parlaması:** güneş yönünde hafif nefes alan bir parlama (lens flare değil, yumuşak bir halka).

**Dağ başı**
1. **Seken taşlar:** fotoğraftaki yamaçlara elle yerleştirilmiş birkaç iz boyunca küçük 3D taşlar kopar, sekerek yuvarlanır. Her sekmede küçük bir toz bulutu çıkar. Her 8–15 saniyede bir taş düşer.
2. **Kartal:** uzakta geniş çemberler çizerek süzülen bir kuş.
3. **Rüzgârda bitki:** ön plandaki çalı ve otlara hafif salınım. Bu, ön plaka katmanında bir bozulma (distortion) maskesiyle yapılır.
4. **Bulut gölgeleri:** yamaçlardan yavaşça geçen yumuşak gölgeler.

**Uzay**
1. **Göz kırpan yıldızlar:** öne çıkan parlak yıldızların üstünde, kendi ritmiyle ışıldayan nokta parçacıklar.
2. **Kayan yıldız:** her 10–25 saniyede bir kısa bir iz.
3. **Gezegen:** bir köşede yavaşça dönen, gece tarafı karanlık bir gezegen. Doku kodla üretilir ya da CC0 olur.
4. **Asteroitler:** uzakta çok yavaş süzülen birkaç küçük taş.

**Ses**
- Kuş, kartal ve kayan yıldız için ortam sesine nadir, kısık ipuçları eklenir.
- Bu sesler müzik veriyolunda (bus) kalır, yani müzik kaydırıcısına uyar.

### 4.5 Test ve kabul (7a)

**Birim testleri**
- Her mekânın animasyon tarifi (yoğunluk ve aralıklar).
- "Efektleri azalt" açıkken hiçbir şey üretilmez.
- Düşük basamak yarı yoğunluktadır.
- Yönetici adımları doğru sırada iner.
- Cihaz çözünürlüğü ≥ 2 olan telefonda 1,25'in altına inilmez.
- Varlık bütçesi ve CC0 lisansları.

**Uçtan uca (e2e) testler**
- Ön plaka yüklenir ve gösterilir.
- Ön plaka 404 dönerse oyun panoramayla sürer.
- Mekânlar arasında geçerken doku belleği düz kalır.
- Animasyonlar zamanla ilerler, "Efektleri azalt" açıkken durur.

**Telefon testi (7a)**
- a. Arka plan artık net mi?
- b. Kenar tırtığı kayboldu mu? Kullanıcı `?debug` satırını paylaşır.
- c. Animasyonlar canlı ama dikkat dağıtmıyor mu?
- d. Kare hızı ve tepki önceki gibi mi?
- e. "Efektleri azalt" hepsini durduruyor mu?

## 5. Plan 7b — Rakibe Karşı Yarış

### 5.1 Oyuncu için akış

**1. Menü**
- Menüde "Yarış" düğmesi olur (`#/race`).

**2. Yarış ekranı**
- Üstte zorluk seçici olur: Kolay, Orta, Zor. Son seçim hatırlanır.
- Altında dünya sekmeli seviye ızgarası olur (mevcut ızgara bileşeni). Yalnızca **bitirilmiş** seviyeler seçilebilir.
- Her karede o seviyede kazanılmış en yüksek kupa görünür: Kolay **bronz**, Orta **gümüş**, Zor **altın**.

**3. Yarışın başlaması**
- Seviye seçilince seviye açılır (`#/race/<seviyeId>`) ve mekânda giriş kamerası oynar.
- Aynı anda rakibin koşusu arka planda üretilir.
- Üretim 300 ms'yi aşarsa kısa bir "Rakip hazırlanıyor" göstergesi çıkar.

**4. Geri sayım**
- Tahtanın ortasında **3‑2‑1‑Başla** geri sayımı, her adımda bir ses.
- Geri sayım boyunca eğim uygulanmaz ve top yerinde tutulur.
- Kamera girişi geri sayımdan önce biter. Geri sayımda dokunuş girişi atlatır.

**5. Yarış sırasında**
- Rakibin topu senin tahtanda **rakip renginde** yarı saydam bir hayalet olarak görünür. Renk, oyuncunun topundan ve hedef renklerinden açıkça ayrılır.
- Rakibin eğimi, göstergede ikinci nokta olarak görünür (çözüm hayaletindeki gibi).
- Üst çubukta iki saat durur: "Sen 0:04.2 · Rakip".
- Rakibin bir topu deliğe girince küçük bir işaret ve ses çıkar.

**6. Tuzak**
- Oyuncunun topu tuzağa düşerse yalnız oyuncu anında baştan başlar. Yarış saati durmaz, rakip devam eder.
- Rakibin koşusunda da tuzak hataları ve baştan başlamalar olabilir.

**7. Bitiş**
- **Oyuncu önce bitirirse:** "Kazandın!" çıkar. Rakibin o anki durumuna göre süre farkı gösterilir: rakibin bitirme süresi eksi seninki.
  - O zorlukta kupa yoksa ya da daha düşük bir kupa varsa, kupa verilir ya da yükseltilir.
  - Düğmeler: "Tekrar", "Zorluğu artır" (Zor değilse), "Seviyeler".
- **Rakip önce bitirirse:** yarış o an biter, benim kararım. "Rakip kazandı · 0:05.3" çıkar.
  - Düğmeler: "Tekrar" (yeni bir rakip koşusu), "Seviyeler".
  - Kaybetmenin bedeli yoktur.

**8. Yarışın normal oyuna etkisi**
- Yarışlar yıldız, en iyi süre, oyuncu hayaleti, kilit açma ya da mekân açılışı üretmez ve değiştirmez.
- Yarış sırasında çözüm hayaleti ve rekor hayaleti gizlidir.

### 5.2 Rakip yapay zekâ

**Temel**
- Temel, botun o seviye için kayıtlı çözümüdür (`solutions.json` içindeki anahtar kareler, `keys`).
- Rakip "insan gibi" oynar. Bunun için bu anahtar karelere tohumlu (seeded) bir rastgelelik uygulanır. Bu, Plan 5'teki tolerans ölçümüyle (`solver/tolerance.ts`, ±200 ms oynatma) aynı fikirdir:

Hedef bitiş süresi seviyenin yıldız süresine (`par.timeSec`) göredir. Kullanıcı kararı. Oyunda tek bir süre eşiği vardır: 2 ve 3 yıldız aynı süreyi paylaşır ve yalnızca hamle sayısıyla ayrılır. Botun çözümü bu sürenin yaklaşık yarısıdır (1-1: bot 2,7 sn, yıldız süresi 5 sn). Bu yüzden rakip, botun anahtar karelerini hedefe ulaşacak kadar uzatır: aralara duraksama ekler ve zamanı uzatır.

| Zorluk | Hedef bitiş süresi | 1-1 örneği | Zamanlama sapması | Duraksama |
|---|---|---|---|---|
| Zor | ≈ yıldız süresi × 1,0 | ≈ 5 sn | küçük | az |
| Orta | ≈ yıldız süresi × 1,3 | ≈ 6,5 sn | orta | ara sıra |
| Kolay | ≈ yıldız süresi × 1,7 | ≈ 8,5 sn | büyük | sık |

Yıldız alan iyi bir oyuncu Zor'u yener.

**Hata ve tekrar**
- Sapma bir hataya yol açarsa (tuzak ya da duvara takılma) koşu insan gibi baştan başlar ve yeni bir tohumla devam eder.
- Bu, rakibin bazen hata yapmasını doğal olarak sağlar.

**Hedef ve üst sınır** (kullanıcı kararı: insan gibi hatalar, hedef süreye sadakatten önemli)
- Sapmalar ve duraksamalar, hatasız bir koşunun hedef süreye yakın bitmesi için ayarlanır.
- Gerçek hatalar (tuzak, baştan başlama) bu süreyi uzatabilir. Bu bilerek kabul edilir; zirve seviyelerde rakip daha sık hata yapar.
- Yalnızca bir **üst sınır** vardır: hedefin 2 katını aşan koşu, yeni bir tohumla yeniden üretilir (en fazla 6 deneme).
- Yine de olmazsa yedek kullanılır: botun kayıtlı çözümü, hatasız biçimde hedef süreye uzatılır.
- Hedefin altında biten (fazla hızlı) koşu yoktur, çünkü uzatma hedefe göre yapılır.

**Üretim**
- Bir worker içinde, mevcut `Simulation` ile gerçek zamandan hızlı çalışır.
- Sonuç bir `Ghost`'tur (pozlar). Mevcut kaydedici (`GhostRecorder`) ve hayalet görünümü (`ghostView`) bunu oynatır. Yeni hayalet türü: `'race'`.

**Ayar**
- Zorluk değerleri `CONFIG.race` içindedir ve telefon testinde ayarlanır.
- Birim testi: her seviyede (çok toplu seviyeler dahil) yedek koşu, her zorlukta yıldız süresinin altında bitirilmez. Böylece yıldız süresinde bitiren oyuncu her zorluğu yener.

### 5.3 Kayıt

- `tilt.race.v1`: her seviye için kazanılmış en yüksek zorluk ve son seçilen zorluk.
- Bozuk ya da engellenmiş kayıt boş sayılır. Uygulama yine açılır.

### 5.4 Test ve kabul (7b)

**Birim testleri**
- İnsanlaştırıcı (humanizer):
  - tohumlu ve tekrarlanabilir,
  - hatasız koşu hedef süreye (yıldız süresi × 1,0 / 1,3 / 1,7) ±%15 yakın biter,
  - zorluk sırası Kolay > Orta > Zor süreleri,
  - hedefin 2 katını aşan koşu yeniden üretilir; 6 denemeden sonra yedek kullanılır.
- Kupa kaydı:
  - yalnız yükselir,
  - bozuk kayıt boş sayılır.
- Yönlendirici: `#/race` ve `#/race/<id>`.
- Yarış yıldız ve en iyi süreyi değiştirmez.

**Uçtan uca (e2e) testler**
- Yarış ekranında kilitli seviye seçilemez.
- Geri sayımda top hareket etmez.
- Kolay rakibe karşı 1-1 kazanılır, bronz kupa görünür ve yeniden yüklemede kalır.
- Zor rakip beklenince "Rakip kazandı" çıkar ve kupa verilmez.
- Rakip hayaleti görünür.

**Telefon testi (7b)**
- a. Rakip insan gibi mi hissettiriyor?
- b. Zorluklar doğru ayrışıyor mu? Zor, zorlayıcı ama yenilebilir mi?
- c. Geri sayım ve bitiş akışı net mi?
- d. Kupa sevindirici mi?
- e. Kare hızı yarışta da aynı mı?

### 5.5 Güncelleme (2026-12-26): bugünkü oyuna göre

Plan 7c (Parkur), Plan 8 (sade görünüm, Parkur 2) ve mekânların kaldırılması bu bölümden sonra geldi. §5.1–5.4 aşağıdaki değişikliklerle geçerlidir; çelişkide bu alt bölüm kazanır.

**Kapsam (kullanıcı kararı):** yarış 5 dünyanın 50 bölümünün tamamını kapsar; Parkur 1 ve 2 dahildir. Lab bölümleri yarışta yoktur.

**Mekân yok:**
- Yarış seviyesi normal açılış kamerasıyla açılır.
- Renkler normal oyundaki gibidir: bölümün kendi arka planı, Parkur'da krem zemin ve yol rengi.
- §5.1/8'deki "mekân açılışı" maddesi düşer; yarış yıldız, en iyi süre, oyuncu hayaleti ve kilit açmayı yine değiştirmez.

**Düşme (Parkur):**
- Oyuncu yoldan düşerse tuzaktaki gibi yalnız oyuncu anında baştan başlar; yarış saati durmaz. Normal oyundaki başarısız paneli yarışta çıkmaz.
- Rakibin koşusunda düşme de bir hatadır: rakip insan gibi baştan başlar.
- Rakip hayaleti düşerken görünür biçimde aşağı iner, sonra başlangıçta yeniden belirir (ışınlanma gibi görünmemesi için kısa bir kaybolma ile).

**Hareketli engeller (2-6…2-10, 5-7…5-9):**
- Zamanı uzatılmış bir koşu, blok ya da kolla zamanlaması bozulduğu için sık hata yapar. Bu kabul edilir: hatalar ve üst sınır §5.2'deki gibi işler.
- Yedek koşu da simülasyonda doğrulanır. Benim kararım: yedek, botun kayıtlı çözümünü değiştirmeden oynar ama başına bir "düşünme" beklemesi koyar. Bekleme, hedef süreye en yakın ve simülasyonda kazanan değer olarak 0,1 sn adımlarla aranır. Hiçbiri kazanmazsa beklemesiz çözüm oynar.
- Her üretilen koşu (insanlaştırılmış ya da yedek) oyuncuya verilmeden önce simülasyonda sonuna kadar oynatılır; sonucu (kazandı, hatalar) koşuyla birlikte gelir.

**Rakip çözümleri:** dünya 4–5'in çözümleri kapalı döngü pilotla üretildi ama `solutions.json` içinde aynı anahtar kare biçimindedir; rakip bunları diğerleri gibi kullanır.

## 6. Hedef dışı ve karşı-hedefler

**Hedef dışı**
- Çevrimiçi ya da gerçek insan rakip.
- Aynı tahtada ikinci kontrol edilen top.
- Yeni mekânlar (orman, okyanus, gece şehri sonraki plan).
- Yarışta kademeli ligler ya da seri.

**Karşı-hedefler (çalışsa bile başarısızlık sayılır)**
- Animasyonlar topu ya da hedefi örter veya oyunu yavaşlatır.
- Rakip "hile yapar" gibi görünür: ışınlanma ya da imkânsız hız.
- Yarış normal ilerlemeyi bozar.
- Herhangi bir analitik.

## 7. İnşa edene kalanlar (benim kararlarım, onay sırasında düzeltilebilir)

- Ön plaka kapsamı, çözünürlüğü ve kenar karışımı.
- Ton eşleme yöntemi ve 8k JPG'ye düşme eşiği.
- Animasyonların dokuları, sayıları, hızları ve yol izleri. Seken taş izleri fotoğrafa göre elle yerleştirilir.
- Yönetici adımları, FXAA eşiği ve `?debug` satırının biçimi.
- Rakip rengi ve rakip için ses ipuçları.
- `CONFIG.race` değerleri ve yarış ekranının düzeni (mevcut ızgara ve kart desenleriyle).
- Rakip önce bitirince yarışın hemen bitmesi.
