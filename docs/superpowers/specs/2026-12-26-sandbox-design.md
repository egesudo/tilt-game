# TILT! Sandbox 1.0 — tasarım

Tarih: 2026-12-26. Kaynak: ana tasarım §5.10 ve `TILT_PLAN.md` Faz 8a/8b, bu konuşmada güncellendi. Bu belge o iki metnin yerine geçer; oradaki kararlar burada aynen ya da güncellenmiş olarak yer alır.

## 1. Amaç

Oyuncu telefonunda kendi bölümünü kurar, dener, bitirerek doğrular ve linkle arkadaşına gönderir. Link açılınca bölüm doğrudan oynanır. Amaç oyuncuyu geri getirmektir: "bunu geç" diye bölüm göndermek (ana tasarım §5.7-5).

Başarı: telefonda yalnız parmakla, birkaç dakikada oynanabilir bir bölüm kurulur; link başka telefonda aynı bölümü açar.

## 2. Hedefler, hedef dışı, karşı hedefler

**Hedefler**
- Tepsi bölümleri ve Parkur bölümleri kurulabilir (kullanıcı kararı: "Tepsi ve Parkur").
- Paletteki her nesne türü kullanılabilir: top, hedef delik, tuzak delik ve şemadaki 12 nesne türü (`OBJECT_TYPES`).
- Editörün ürettiği veri, oyunun bugün okuduğu `LevelData` biçimiyle birebir aynıdır ve `validateLevel` ile denetlenir.
- Sunucu yok. Bölüm yalnız linkin içinde taşınır.

**Hedef dışı**
- Kullanıcı bölümlerinde yarış modu ve "Nasıl yapılır?" (ikisi de bot çözümü ister; kullanıcı bölümünde çözüm yok).
- Bölüm galerisi, beğeni, arama, sıralama, hesap, yazar adı.
- Yeni ses ya da müzik (editör mevcut arayüz seslerini kullanabilir, yenisi yapılmaz).
- Kullanıcı bölümleri dünya ilerlemesini, kilitleri ve yıldız toplamlarını etkilemez.

**Karşı hedefler (çalışsa bile başarısızlık sayılır)**
- Herhangi bir analitik, iz ya da dışarıya veri gönderimi ("Asla analitik olmasın").
- Bozuk ya da kötü niyetli bir linkin oyunu çökertmesi veya dondurması.
- Telefonda parmakla kullanılamayan, yalnız masaüstünde rahat bir editör.
- Ulaşılamayan yıldız süreleri.

## 3. Kısıtlar

- Hiper-casual kurallar geçerli: süre sınırı yok; tuzak ya da düşme başarısız panelini ve tek dokunuşla yeniden denemeyi getirir; yıldızlar yalnız süstür.
- Yığın aynı kalır: Vite, TypeScript, Preact + signals, three, Rapier. Yeni bağımlılık yalnız `lz-string` (kullanıcının planında adıyla geçer).
- Test önce yazılır; her karar kayıt defterine yazılır; `main`'e doğrudan gönderilir.
- Arayüz TR/EN, mevcut bileşenler (TopBar, BottomBar, kart, düğme stilleri) kullanılır.

## 4. Yaklaşımlar

| Yol | Ne | Artı | Eksi |
|---|---|---|---|
| A | Oyunun 3B çizimi üstten; tutamaçlar 3B sahnede | Ne görürsen onu oynarsın; "Dene" anında | Tutamaçlar küçük ekranda bulanık ve zor; dokunuş için 3B ışın hesabı |
| B | Ayrı düz 2B şema çizimi | Hafif, net tutamaçlar | Her nesnenin iki çizimi; editör oyundan farklı görünür; geçişte sahne baştan kurulur |
| **C** | **Karma: tahta oyunun 3B çiziminde üstten; ızgara, seçim ve tutamaçlar üstte düz, keskin bir katmanda** | **Ne görürsen onu; "Dene" anında; tutamaçlar telefonda net** | **Sürüklerken önce çerçeve hareket eder, 3B görüntü parmak bırakılınca yenilenir** |

Kullanıcı **C**'yi seçti ("Karma yolla git"). Dokunuşun hangi nesneye denk geldiği tahta düzlemindeki koordinatlardan hesaplanır (nesneler tahtada düz şekillerdir), 3B ışınla değil.

## 5. Editör (Plan 9a)

### 5.1 Kullanıcının kararları (ilk plandan)
- Tahta üstten, düz (ortografik) görünür; ızgara 0,5 birime yapışır, yapışma kapatılabilir.
- Telefonda iki parmakla yakınlaştırma ve kaydırma; masaüstünde tekerlek ve sürükleme.
- Palet: telefonda alt çekmece, masaüstünde yan panel.
- Paletten öğe seç, tahtaya dokun: yerleşir. Nesneye dokun: seçilir (çerçeve ve tutamaçlar). Sürükle: taşınır. Döndürme 15° adımla; boyut tutamaçları; sil düğmesi.
- Seçili nesnenin yalnız kendi alanlarını gösteren özellik paneli (renk, malzeme, yükseklik, hız, hareketlinin başlangıç ve bitiş noktası gibi).
- Bölüm ayarları: ad, tahta boyutu, en fazla eğim, yerçekimi ölçeği, hedef seçenekleri.
- Geri al / yinele, en az 50 adım. Taslak kendiliğinden kaydedilir.
- Canlı doğrulama: hatalar listelenir; bir hataya dokununca ilgili nesne seçilir.

### 5.2 Onaylanan önerilerim
- **Yeni bölüm** 10×16 tahta, bir top ve bir hedefle açılır (oyundaki bölümlerin boyutu). Parkur zemini seçiliyse altlarına kısa bir yol parçası da eklenir. Böylece her zaman oynanabilir bir başlangıç olur.
- **Zemin seçimi** bölüm ayarlarındadır: "Tepsi / Parkur" (`board.floor`). Parkur'a geçince tepsi duvarları kalkar, palette "Parkur" grubu görünür.
- **Palet beş grup:** Top ve delikler · Duvar ve engeller · Zeminler · Hareketliler · Parkur (yalnız Parkur zemininde).
- **Hatalar:** liste kapalıyken üst çubukta yalnız sayı görünür ("⚠ 2").
- **Par elle girilmez.** Ayarlarda par alanı yoktur; §6.2'de doğrulama koşusundan hesaplanır.

Ekran taslağı (telefon, dikey):
```
┌──────────────────────────────┐
│ ←  Bölümüm   ⚠2   ↶ ↷   ▶ Dene│
├──────────────────────────────┤
│        tahta (üstten)        │
│   ızgara + seçim + tutamaç   │
├──────────────────────────────┤
│ seçili: Duvar  ⟲15° ⟳15°  🗑 │
├──────────────────────────────┤
│ [Top·Delik][Engel][Zemin]... │
└──────────────────────────────┘
```

### 5.3 Benim kararlarım (kullanıcıya bildirildi)
- **Tahta boyutu** editörde 6–14 genişlik, 8–20 derinlik ile sınırlıdır (doğrulayıcı 2–40'a izin verir, ama telefonda okunur kalması için). Adım 1 birim.
- **Ad** tek metin kutusudur; `name.tr` ve `name.en`'e aynı metin yazılır; en fazla 40 karakter.
- **Kontrol noktaları:** tahtadaki tüm kontrol noktaları kendiliğinden `goal.checkpoints` listesine girer; ayrıca seçilmez.
- **`minBalls`** yalnız birden fazla top varken ayarlarda görünür.
- **Yol parçaları** döndürülmez (şema eksene hizalı ister); yalnız taşınır ve boyutlanır. Değme ve üst üste binme kuralını mevcut doğrulayıcı denetler.
- **Hareketli:** `from` ve `to` iki ayrı tutamaçtır; nesne ikisinin arasında gösterilir.
- **Nesne sayısı** en fazla 120 (fizik ve çizim telefonda akıcı kalsın diye). Sınıra gelince palet sönükleşir.
- **Kimlikler:** yeni bölüm `u-` ile başlayan rastgele bir kimlik alır; nesne kimlikleri bölüm içinde tekildir.
- **Menü:** gizli duran "Sandbox" düğmesi görünür olur. Laboratuvar (`?lab`) modunda gizli kalır.

## 6. Deneme, kayıt, paylaşım (Plan 9b)

### 6.1 Kullanıcının kararları (ilk plandan)
- "▶ Dene" taslağı hemen oynatır; "Düzenle" editöre döner, görünüm ve seçim korunur. Kurucunun en iyi süresi ve hamlesi gösterilir.
- Bölüm, kurucusu deneme sırasında mevcut haliyle bitirince "Doğrulandı" olur ve rozet alır. Her düzenleme doğrulamayı siler.
- "Seviyelerim" cihazda saklanır: kaydet, aç, çoğalt, yeniden adlandır, sil.
- Paylaşım kodu: `LevelData` → JSON → `lz-string` `compressToEncodedURIComponent`. Link `<site>/#lvl=<kod>`. Açılınca bölüm doğrudan oynanır, "Seviyelerime kaydet" düğmesi çıkar.
- "Kod gir" penceresi kod da, tam link de kabul eder.
- Gelen veri denetlenir ve temizlenir: 50 KB sınırı, şema denetimi; bozuk girdi asla çökertmez.
- Yalnız doğrulanmış bölüm paylaşılabilir (arkadaştan gelen bölüm, kurucusu doğruladığı için bu sayılır; §6.2).
- Şema sürümü korunur; ileride biçim değişirse eski linkler için `migrate()` vardır.

### 6.2 Onaylanan önerilerim
- **Par:** doğrulama koşusundan hesaplanır: `timeSec = ceil(süre × 1.5)`, `moves = ceil(hamle × 1.5)` (oyunun kendi bölümlerindeki "botun yaklaşık 1,5 katı" kuralının aynısı). Kurucu daha iyi bir koşu yaparsa par yeniden hesaplanmaz; doğrulandığı andaki koşu esas alınır.
- **Paylaş** düğmesi telefonun paylaşım menüsünü açar (`navigator.share`); yoksa link panoya kopyalanır ve "Link kopyalandı" yazar.
- **Arkadaştan gelen bölüm** "Seviyelerim"de "Arkadaştan" etiketiyle durur. Düzenlemeye başlamak kişinin kendi kopyasını yaratır (yeni kimlik, doğrulama silinir); gelen bölüm olduğu gibi kalır.
- **Gelen bölüm olduğu gibi iletilebilir** (kullanıcı kararı: "Olduğu gibi iletilsin"). Arkadaştan gelen bölümde de "Paylaş" düğmesi vardır; kurucu onu zaten doğrulamıştı. İletilen veri, gelen verinin aynısıdır (aynı kimlik, aynı par). Gelen bölüm düzenlenirse kopyası kişinin kendi bölümü olur ve yeniden doğrulanmadan paylaşılamaz.
- **Arkadaşın bölümünde** yıldızlar (kurucunun parıyla) ve rekor hayaleti çalışır; yarış ve "Nasıl yapılır?" yoktur. Sonuç panelinde "Sonraki" yerine "Seviyelerime kaydet" (kaydedilmemişse) ve "Seviyelerim" vardır.
- **İlk kez açan** biri linke tıklarsa 1. bölüm yerine gelen bölüm açılır.
- **Bozuk link:** "Bu bölüm açılamadı" yazan bir kart ve menüye dönüş düğmesi.

### 6.3 Benim kararlarım
- **Saklama:** bölümler, hayaletlerin kullandığı IndexedDB sarmalayıcısıyla ayrı bir depoda tutulur. Kullanıcı bölümlerinin yıldız ve rekorları `progress` deposuna değil, kendi deposuna yazılır (§2 hedef dışı).
- **Doğrulama işareti** bölüm verisinin parmak izine bağlıdır (`replay/key.ts`'deki parmak izi). Parmak izi değişince doğrulama düşer; ayrı bir "kirli" bayrağı tutulmaz.
- **Temizleme:** kod çözülmeden önce kod uzunluğu, çözüldükten sonra JSON boyutu (50 KB) denetlenir; `validateLevel` geçmeyen veri reddedilir; bilinmeyen alanlar atılır; ad 40 karaktere kırpılır; nesne sayısı 120'yi aşarsa reddedilir. Gelen bölüm `u-` ile başlamayan ya da oyunun kendi bölüm kimlikleriyle çakışan bir kimlik taşıyorsa yeni kimlik alır.
- **Aynı kimlikli bölüm zaten cihazdaysa** (kurucu kendi linkini açtı ya da aynı bölüm tekrar geldi): parmak izi aynıysa mevcut kayıt kullanılır; farklıysa yeni kimlikle ayrı bir kopya kaydedilir. Hiçbir kayıt üzerine yazılmaz, böylece taslaklar ve rekorlar kaybolmaz.
- **Paylaşılan veride par** bulunur; doğrulama bayrağı bulunmaz (alıcı bölümü yalnız oynar).
- **Yollar:** `#/sandbox` (Seviyelerim), `#/sandbox/<id>` (editör), deneme editörün içinde bir durumdur (ayrı yol değil, böylece geçiş anında olur), `#lvl=<kod>` (gelen bölüm). Geri tuşu her zaman bir üst ekrana döner.

## 7. Plan sırası

Kullanıcının ilk planındaki gibi iki plan, her birinin kendi telefon testi:
- **Plan 9a — Editör:** §5. Menüden Sandbox tek bir taslağı açar; taslak kendiliğinden kaydedilir; editörde "Yeni bölüm" (taslağı sıfırla, onay sorar) vardır. Benim kararım: 9a canlı sitede yarım bir özellik göstermesin diye Sandbox düğmesi 9a'da yalnız adrese `?sandbox` eklenince görünür; 9b herkese açar.
- **Plan 9b — Deneme, Seviyelerim, paylaşım:** §6.
Ardından PWA planı gelir.

## 8. Telefon testleri

**9a**
- a. Telefonda parmakla bölüm kurulabiliyor mu (yerleştir, taşı, döndür, boyutlandır, sil, geri al)?
- b. Tutamaçlar parmakla rahat tutuluyor mu? Yakınlaştırma ve kaydırma doğal mı?
- c. Bir Parkur bölümü kurulabiliyor mu (yol parçaları birbirine oturuyor mu)?
- d. Hatalar anlaşılır mı; hataya dokununca doğru nesne seçiliyor mu?
- e. Uygulamayı kapatıp açınca taslak yerinde mi?

**9b**
- a. Dene ↔ Düzenle geçişi hızlı ve kayıpsız mı?
- b. Doğrulanmamış bölüm paylaşılamıyor mu?
- c. Paylaşım linki başka telefonda aynı bölümü açıyor mu?
- d. Bozuk kod girince oyun çökmeden hata gösteriyor mu?
- e. Yıldız süreleri ulaşılabilir mi?

## 9. Kurucuya bırakılanlar

- Ortografik kameranın renderer'a nasıl ekleneceği ve "Dene"de oyun kamerasına geçiş.
- Sürüklemede çerçeve/önizleme ile 3B sahne yenilemesinin ayrıntısı (yenileme süresi ölçülür; telefonda bırakmadan sonra 100 ms altında olmalı).
- Geri al yığınının biçimi (anlık görüntü ya da komut), en az 50 adım şartıyla.
- Tutamaç boyutları (en az 44×44 px dokunma alanı), özellik panelinin alan düzeni, sayı alanlarının artırma adımları.
- Doğrulayıcı hata yollarının (`objects[3].size` gibi) nesneye eşlenmesi ve hata metinlerinin TR/EN çevirisi.
