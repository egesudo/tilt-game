# TILT! — Gerçek ahşap oyuncak ve mekânlar — Tasarım

Durum: kullanıcı onayladı ("Tasarımı onaylıyorum", 2026-12-24). Ana belge: `2026-12-22-tilt-design.md`. Görünüm denemesi 2026-12-24'te yapıldı; kullanıcı "Yön doğru" dedi.

## 1. Amaç ve neden

Kullanıcı oyunu telefonda denedi: oynanış iyi, ama zemin, kenarlar ve engeller sahte duruyor. İki istek var:

1. Tahta **gerçek bir ahşap labirent oyuncağı** gibi görünsün.
2. Oyun **farklı mekânlarda** oynanabilsin: bulutların üstü, dağ başı, uzay. Amaç göz zevki ve sıkılmamak.

## 2. Kullanıcı kararları (2026-12-24)

- **Ahşap:** gerçek bir ahşap labirent oyuncağı. Açık renk sert ağaç, görünür damarlar. Denemede dişbudak (Poly Haven `ash_veneer`) onaylandı.
- **Oyuncak her mekânda aynı.** Yalnızca etrafındaki mekân, ışık ve yansımalar değişir.
- **Mekânlar toplam yıldızla açılır, oyuncu seçer:**
  - bulutların üstü baştan açık;
  - dağ başı 15 yıldızda;
  - uzay 40 yıldızda (toplam 90 yıldız var).
- **Kamera oyun sırasında aynı kalır.** Mekân seviye açılışında, kazanınca ve menüde tam görünür.
- **Yöntem:** gerçek fotoğraf dokuları ve gerçek panoramalar (yaklaşım A, §6).
- **Bu planda üç mekân.** Orman, okyanus ve gece şehri sonraki bir plana kalır.
- Kullanıcı şu önerilerimi de onayladı ("Hepsi doğru"):
  - menüde "Mekân" seçicisi;
  - yeni mekân açılınca kutlama ve otomatik geçiş;
  - mekâna göre ışık;
  - mekâna göre ortam sesi (müzik aynı kalır);
  - kayın ya da benzeri açık renk ahşap, yuvarlatılmış kenarlar, parlak çelik bilyeler;
  - kilitli mekân hiçbir seviyeyi kilitlemez.

## 3. Hedefler

1. **Gerçek ahşap oyuncak:**
   - zemin, çerçeve, duvarlar, bloklar ve rampalar gerçek taranmış ahşap dokuyla kaplanır (renk, damar kabartısı ve pürüzlülük haritaları);
   - damarlar parçanın uzun kenarı boyunca uzanır, gerilmiş görünmez;
   - kenarlar yuvarlatılmıştır;
   - hafif vernik parlaması vardır;
   - köşelerde ortam gölgesi, güneş ışığından net gölgeler düşer.
2. **Üç mekân.** Her biri gerçek bir panoramadan arka planı, ışığı ve tahtadaki yansımaları alır:
   - **Bulutların üstü:** canlı mavi gökyüzü ve tahtanın altında bir bulut denizi.
   - **Dağ başı:** gerçek bir dağ tepesi panoraması, alçak gün batımı ışığı.
   - **Uzay:** yıldızlı boşluk ve galaksi, soğuk yıldız ışığı, koyu gölgeler.
3. **Mekân seçici:**
   - menüde "Mekân" düğmesi;
   - üç kart: küçük resim, ad, kilitliyse "N yıldız daha";
   - seçim kaydedilir; menü demosu da seçili mekânda oynar.
4. **Açılış anı:** yeni bir mekân açılınca kısa bir kutlama ("Yeni mekân: Dağ başı!") ve otomatik geçiş.
5. **Kamera hareketi:**
   - seviye açılışında kamera mekânı gösteren bir uzak açıdan başlar ve yaklaşık 1.5 saniyede oyun açısına iner;
   - kazanınca yeniden geri çekilir.
6. **Ortam sesi:** gökyüzünde rüzgâr, dağda esinti ve uzak kuşlar, uzayda derin bir uğultu. Ses ayarındaki müzik kaydırıcısına bağlıdır.
7. Türkçe ve İngilizce metinler.

## 4. Hedef olmayanlar

- Yeni mekânlar (orman, okyanus, gece şehri): sonraki plan.
- Oynanış, fizik, seviyeler, kamera açısı: değişmez.
- Mekâna göre farklı malzeme (metal, taş): kullanıcı istemedi.
- Çevrimdışı önbellek ve PWA: Plan 7.

## 5. Anti-hedefler

- Oyunu yavaşlatan görünüm. Telefonda kare hızı bugünkünden belirgin biçimde düşmemeli.
- Oynamayı geciktiren sinema: kamera hareketi bir dokunuşla atlanır. Yeniden başlatmada (`restart`) hiç oynamaz. "Hareketi azalt" ayarında yoktur.
- Ceza: kilitli mekân hiçbir şeyi engellemez; yıldızlar yine cezasız.
- Analitik.
- Lisansı belirsiz görüntü. Yalnızca CC0 ya da kamu malı kaynaklar.

## 6. Yaklaşımlar

| Yaklaşım | Artısı | Eksisi |
|---|---|---|
| **A. Gerçek fotoğraf dokuları ve panoramalar (seçilen)** | En gerçekçi. Işık ve yansımalar panoramadan otomatik gelir | İndirme boyutu (her mekân birkaç MB) |
| B. Her şeyi kodla üretmek (bugünkü yöntem) | İndirme yok | Koddan ahşap sahte duruyor; şikâyet tam bu |
| C. Gerçek ahşap, kodla çizilmiş mekânlar | Küçük indirme | Mekânlar A kadar gerçek değil, ışık zayıf |

## 7. Denemeden öğrenilenler (2026-12-24)

- Gerçek dişbudak dokusu, kodla üretilen kumaş ve boyalı ahşaptan belirgin biçimde daha gerçek duruyor. Ama yuvarlatılmış kenar, vernik ve gölge olmadan hâlâ biraz düz.
- Oyun kamerası neredeyse tepeden baktığı için panoramanın alt yarısını görür. Yalnızca gökyüzünden oluşan bir panoramada bu kısım düz renktir. Bu yüzden her mekânın tahtanın **altında da** bir şeyi olmalı:
  - bulut denizi;
  - dağ panoramasının yer kısmı (gerçek panoramada var);
  - uzayda yıldızlar (her yönde).
- Poly Haven'da (CC0):
  - dağ başı için iyi panoramalar var (ör. `pizzo_pernice`, `kiara_8_sunset`);
  - bulutların üstü için yalnızca gökyüzü olan panoramalar var (ör. `kloofendal_48d_partly_cloudy_puresky`), bulut denizi ayrıca yapılmalı;
  - uzay panoraması yok; uzay ayrı bir CC0 ya da kamu malı kaynaktan (ör. NASA yıldız haritaları) ya da gerçek fotoğraf parçalarıyla kurulmalı.
- Ağ: Poly Haven ve ambientCG için `tilt-game` adlı kişisel ortam açıldı. Uzay kaynağı için bir adres daha gerekebilir.

## 8. Benim kararlarım

1. **Boyut bütçesi:**
   - ahşap dokuları toplam ≤ 3 MB;
   - her mekân ≤ 4 MB;
   - yalnızca seçili mekân indirilir. Mekân yüklenene kadar tahta bugünkü düz arka planla oynanabilir, oyun beklemez.
2. **Seçim ayrı bir kayıtta durur:** `tilt.place.v1`. Bozuk ya da kilitli bir değer bulutların üstüne düşer.
3. **Mekânın açılma eşiği toplam yıldızdır.** Yıldızlar ilerleme kaydından sayılır; ayrı bir sayaç yok.
4. **Ortam sesi kodla sentezlenir** (Plan 4b ses motoru), dosya indirmez.
5. **Düşük güçlü cihazlar** (bugünkü `low` katmanı) aynı ahşabı daha küçük dokularla alır.
6. **Plan sırası:** bu iş Plan 6 olur, Sandbox Plan 7'ye, PWA ve cila Plan 8'e kayar. Sandbox da yeni ahşap görünümü kullanacağı için önce bu yapılmalı.
7. Bu belge, token tasarrufu için ayrı bir okuyucuya değil, bana kontrol ettirildi.

## 9. Uygulayıcıya kalanlar

- Hangi panoramanın, hangi dokunun seçildiği (yukarıdaki adaylar arasından ya da benzerleri). Her mekân telefon ekran görüntüsüyle kullanıcıya gösterilir.
- Bulut denizinin ve uzay sahnesinin nasıl kurulacağı (gerçek fotoğraf parçalarıyla).
- Doku sıkıştırma biçimi (ör. KTX2 ya da WebP) ve çözünürlük.
- Yuvarlatılmış kenarların geometrisi, gölge ayarları.

## 10. Telefon testi

- a. Ahşap gerçek bir labirent oyuncağı gibi görünüyor mu? Sahte duran bir yer kaldı mı?
- b. Her mekân açılışta ve kazanınca gerçekten o mekânda gibi hissettiriyor mu?
- c. Oyun sırasında kare hızı ve tepki bugünkü gibi mi?
- d. 15 ve 40 yıldızda mekân açılıyor mu, seçici çalışıyor mu, seçim hatırlanıyor mu?
- e. Kamera hareketi rahatsız ediyor mu? Dokununca atlanıyor mu?
- f. Ortam sesleri hoş mu, müzik kaydırıcısıyla kısılıyor mu?
