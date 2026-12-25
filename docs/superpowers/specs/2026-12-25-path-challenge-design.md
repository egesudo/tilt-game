# Parkur — havada duran dar yol (tasarım)

Tarih: 2026-12-25. Durum: kullanıcı onayladı ("Tasarımı onaylıyorum").

## 1. Amaç ve neden

Oyuncu, bildiği eğme oyununda yeni bir meydan okuma istiyor:

- Duvarlı tahta yerine boşlukta duran, dar ve zikzak bir yol.
- Topu bu yolda tutmak için dengeyi korumak.
- Top kenardan çıkarsa yer çekimiyle düşer.

Kullanıcı esin kaynağı olarak dar yol oyunlarından birini (ZigZag) gösterdi. **Anti-hedef:** o oyunun adını, mavi blok görünümünü, elmaslarını, kendiliğinden ilerleyen topunu, düşen karolarını ya da parkurlarını kopyalamak. Parkur, TILT!'in kendi ahşap oyuncak dünyasında özgün bir türdür.

## 2. Kullanıcı kararları

- **Tek ekran:** yol, bugünkü tahta kadar bir alana sığar. Kamera sabittir, yolun tamamı baştan görünür.
- **Hazır bölümler:** elle tasarlanmış 10 parkur, kolaydan zora. Sonsuz üretim yok.
- **Yer:** dünya seçiminde 4. kart "Parkur" (EN: "Path"). Baştan açıktır, içindeki bölümler sırayla açılır. Parkur yıldızları toplam yıldıza sayılır (mekân kilitleri dahil).
- **Sıra:** Parkur, Rakibe Karşı Yarış'tan (Plan 7b) önce yapılır. Yarış daha sonra parkur bölümlerinde de çalışabilir.
- **Yaklaşım A:** duvarsız tahta ve ahşap yol parçaları (bkz. §4).

## 3. Oyuncunun gördüğü

```
  Dünyalar:  [1] [2] [3] [Parkur]
  Parkur bölümü (tek ekran, kamera sabit, seçili mekân ya da Sade):

        ▓▓▓▓ ◎        ◎ hedef deliği (yolun üstünde)
       ▓▓             ▓ ahşap yol: üstü keçe, yanları ahşap
        ▓▓▓▓          çevresi boşluk: zemin yok, dış duvar yok
           ▓▓
        ▓▓▓▓
       ▓▓ ●           ● top
```

- **Kontrol değişmez:** tahtanın yerine yol eğilir; jiroskop, dokunma ve sıfırlama aynı kalır.
- **Kenar:** yolun kenarında korkuluk yoktur. Kenardan çıkan top fiziksel olarak düşer. Düşüş kısa süre görünür (aşağıdaki kural), sonra bölüm **anında yeniden başlar**. Hiper-gündelik kural korunur: süre ya da can cezası yok.
- **Mevcut kurallar aynen çalışır:**
  - hedef ve tuzak delikleri (yolun üstünde);
  - renkli toplar ve delikler;
  - kontrol noktaları;
  - yıldızlar, en iyi süre, hayalet, çözüm hayaleti;
  - mekânlar ve Sade zemin.
- **Zorluk eğrisi:**
  - yol genişliği geniş başlar (yaklaşık 2,4) ve son bölümlerde 1,0'a kadar daralır (top çapı 0,6);
  - dönemeçler artar;
  - sonlara doğru tuzak delikleri ve dar köprüler gelir;
  - her zirve bölümünden sonra bir nefes bölümü gelir (Plan 5 kuralı).
  - Zorluk, Plan 5'teki çözen bot ve tolerans ölçümüyle doğrulanır.

## 4. Yaklaşımlar

| | Yaklaşım | Artısı | Eksisi |
|---|---|---|---|
| **A (seçildi)** | Bölüm dosyasında yeni tahta türü: zemin ve dış duvar yok, yalnız ahşap yol parçaları. Top yol altına düşünce "düştü" kuralı. | Gerçek havada yol, gerçek düşüş. Oyunun bütün sistemleri paylaşılır. | Yeni yol nesnesi, düşme kuralı, görünüm ve doğrulama işi. |
| B | Mevcut tepe/çukur zeminiyle yol dışını çukur yapmak | En ucuzu | Tahta ve duvarlar kalır; top boşluğa düşmez. İsteği karşılamaz. |
| C | Ayrı mini oyun sahnesi | Bağımsız | Yıldız, hayalet, bot ve menüleri yeniden yazmak gerekir. En pahalı, en kırılgan. |

## 5. Kurucunun kararları (benim önerilerim, kullanıcı düzeltebilir)

1. **Şema:**
   - `BoardSpec` isteğe bağlı `floor: 'board' | 'path'` alır; varsayılan `'board'`, eski bölümler değişmez.
   - Yol parçaları yeni nesne türüdür: `{ type: 'path', id, pos, size }`, eksene hizalı dikdörtgen. Dönemeçler, kenardan kenara değen (üst üste binmeyen) dikdörtgenlerle, merdiven gibi kurulur; böylece köşelerde keçe yüzeyler çakışıp titremez. (Plan aşamasında netleşti.)
   - `board.width/depth` yolun kapladığı alanı verir; kamera buna göre sığdırır.
2. **Doğrulama:**
   - `floor: 'path'` bölümünde en az bir yol parçası bulunur.
   - Her topun başlangıcı, her delik (tümüyle) ve her kontrol noktası bir yol parçasının üstündedir.
   - `floor: 'board'` bölümünde yol parçası bulunmaz.
3. **Fizik:**
   - Yol parçaları, tahta grubuyla birlikte eğilen kutu çarpıştırıcılardır.
   - Üst yüzey eski zeminle aynı yükseklikte (y = 0) ve kalınlığı yaklaşık 0,6'dır.
   - Delikler, üstünde durdukları parçaya oyulur (zemindeki delik kesme mantığıyla aynı).
   - Dış duvar ve zemin yaratılmaz.
4. **Düşme kuralı:**
   - Topun merkezi yol üstünün `CONFIG.path.fallDepth` (öneri 1,5) kadar altına inince top "düştü" sayılır. Sonrası tuzakla birebir aynıdır: başarısız paneli ve tek dokunuşla "Tekrar dene" (oyundaki tuzak bugün böyle çalışır). Bu süre doğal düşüşte yaklaşık 0,5 s'dir; yani düşüş kısaca görünür.
   - Geri bildirim tuzağınkiyle aynı ses ve titreşim ailesinden, ama kendi kısa "düşüş" sesi.
   - Mevcut "tahta dışı" yedek kontrolü, yol bölümlerinde bu kuralla değiştirilir.
5. **Görünüm:**
   - Yol, oyuncakla aynı ahşap ve keçe malzemelerinden: üstü keçe, yanları ve kenar pervazları ahşap. Böylece "oyuncağın parçası" olarak okunur.
   - Tahta çerçevesi ve tabanı çizilmez.
   - Sade zeminde gölge yere düşer; mekânlarda zemin olmadığı için gölge yalnız yolun kendi üstünde kalır.
6. **Eğim:** bölüm başına `maxTiltDeg` korunur. Dar yolda denetim için daha küçük değerler (öneri 25–35°) bot ölçümüyle seçilir.
7. **Dünya ve kilit:**
   - `WORLDS` dördüncü dünyayı alır; kilit kuralı onu baştan açık sayar.
   - 3. dünyanın son bölümündeki "Sonraki", Parkur'un ilk bölümüne götürür. Parkur'un son bölümünde "Sonraki" yoktur.
8. **Menü demosu:** parkur bölümleri de çözüm hayaletleri hazır olunca demoya girer.
9. **Bot:** çözen bot ve tolerans ölçümü yol bölümlerinde de çalışır. Düşmek, bot için tuzak gibi başarısızlıktır.
10. **Metinler:** dünya adı "Parkur" / "Path". Bölüm adları ve ipuçları TR/EN.

## 6. Hedef dışı

- Sonsuz ya da rastgele üretilen yol, mesafe puanı.
- Kamera takibi, ekrandan uzun parkur.
- Kendiliğinden ilerleyen top ya da dokunarak yön değiştirme.
- Geçtikten sonra düşen karolar.
- Toplanabilir elmas ya da para.
- Hareketli yol parçaları (ileride ayrı bir istek olabilir).
- Yükseklik farkı olan, rampalı yollar (v1 düz).

## 7. Kısıtlar

- Analitik asla yok. Sunucu yok. Doğrudan `main`'e gönderilir.
- Hiper-gündelik: süre sınırı yok, düşmek anında yeniden başlatır, yıldızlar süs.
- Test önce yazılır. Her karar deftere yazılır.
- Mevcut 30 bölüm ve kayıtlar bozulmaz: şema sürümü aynı kalır, alanlar isteğe bağlıdır.
- Telefon: ekran-dışı taşma yok. Yol, mevcut tahta boyutlarına (genişlik 8–12, derinlik 12–18) sığar.

## 8. Test ve kabul

**Birim:**
- şema ve doğrulama (yol üstünde olmayan delik veya top reddedilir);
- düşme kuralı (eşik, anında yeniden başlama, yakalanmış top sayılmaz);
- kilit (4. dünya baştan açık, içindekiler sırayla açılır);
- parkur yıldızlarının toplamda sayılması;
- 10 bölümün botla çözülebilirliği ve zorluk eğrisi.

**Uçtan uca:**
- dünya seçiminde Parkur kartı açık;
- parkur bölümünde zemin ve duvar çizilmez;
- topu yoldan düşürmek bölümü yeniden başlatır ve hata vermez;
- hedefe giden top bölümü bitirir.

**Telefon testi:**
- a. yol dar ama adil mi;
- b. düşüş görünüyor ve hızlı yeniden başlıyor mu;
- c. eğme denetimi yolda yeterince hassas mı;
- d. mekânlarda ve Sade'de yol iyi okunuyor mu;
- e. zorluk eğrisi.
