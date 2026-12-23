# TILT! — Plan 4a: Arayüz kabuğu — Tasarım

**Tarih:** 2026-12-23
**Durum:** kullanıcı onayladı. "Doğrudan seviye 1" seçimiyle, önerilen tasarımın bütünü kabul edildi.
**Ana spec:** `2026-12-22-tilt-design.md` §6.1–6.5, §8 madde 8 (arayüz kısmı). Plan eşlemesi: §8 sonundaki tablo.

## 1. Amaç ve neden

- Oyun bugün doğrudan bir seviyede açılıyor. Menüsü, seviye seçimi ve ayarlar ekranı yok; bütün metinler Türkçe ve koda gömülü.
- Plan 4a, oyunu ilk açılışta bile tamamlanmış bir ürün gibi hissettirmeli.
- Hyper-casual ruhu korunmalı: oyuncu ile ilk deneme arasına engel konmamalı (kullanıcı kararı: ilk açılışta doğrudan seviye 1).

## 2. Hedefler

1. **İlk açılış:**
   - Hiç seviye bitirmemiş bir oyuncu menüyü görmeden doğrudan seviye 1'e girer (kullanıcı kararı).
   - Bir seviye bitirmiş oyuncu sonraki açılışlarda ana menüye gelir.
2. **Ana menü:**
   - "TILT!" logosu, büyük "Oyna", küçük "Ayarlar".
   - Arkada canlı demo: gerçek bir seviye, botun çözümüyle kendi kendine oynanır ve döngüde tekrar eder. Masa çözümle birlikte eğilir.
3. **Seçim ekranları:**
   - Dünya seçimi: 3 dünya kartı; her birinde kilit durumu ve toplanan yıldız sayısı.
   - Seviye ızgarası: dünyanın 10 seviyesi.
     - Bitmiş seviyede yıldızları görünür.
     - Sıradaki seviye açıktır.
     - Kilitli seviyede kilit ikonu bulunur.
4. **Ayarlar ekranı:**
   - kontrol modu, hassasiyet, jiroskop kazancı, ters eksenler, kalibrasyon;
   - hayalet;
   - azaltılmış efekt;
   - dil (TR/EN).
5. **Oyun içi:**
   - Duraklat menüsü: Devam, Yeniden başla, Kalibre et, Ayarlar, Çık.
   - Sonuç kartında seviye ızgarasına dönüş düğmesi.
6. **Geri davranışı:** tarayıcının ve telefonun geri tuşu her zaman bir üst ekrana döner. Yönlendirme adres çubuğu üzerinden yapılır (hash).
7. **Dil:** bütün arayüz Türkçe ve İngilizce. Varsayılan, telefonun dili Türkçe ise Türkçe, değilse İngilizce.
8. **Masaüstü yerleşimi:** spec §6.4'teki yatay düzen.
   - Masanın solunda: hedef, yıldız hedefi, rekor.
   - Masanın sağında: eğim göstergesi, hamle, tekrar.
9. **Logo:** spec §6.3, bir SVG bileşeni.

## 3. Hedef olmayanlar

- Ses, müzik, titreşim ve bunların ayarları: Plan 4b.
- Parçacıklar ve kamera sarsıntısı: Plan 4b.
- "Uygulamayı yükle", PNG uygulama ikonları, manifest ve çevrimdışı çalışma: Plan 7.
- Sandbox: Plan 6. Menüdeki Sandbox düğmesi Plan 6'ya kadar gizlidir (benim kararım).
- 30 seviyenin içeriği: Plan 5. 2. ve 3. dünyanın seviyesi henüz yok.

## 4. Kesin olarak istenmeyenler

- Analitik, hesap, sunucu yok. Dil ve ayarlar yalnızca cihazda saklanır.
- İlk deneme önüne konan engeller yok: ilk açılışta zorunlu öğretici, dil seçtirme ya da izin ekranı yok.
  - Tek istisna: iPhone'un hareket izni kartı ("Hareket kontrolünü aç / Dokunmatikle oyna"). Kalır.
  - iOS jiroskop iznini yalnızca bir dokunuşla verir; spec'in "önce jiroskop" kararı bu tek dokunuşu gerektirir.
  - Kart iki seçenekli olduğu için oyuncuyu bekletmez.
- İkinci bir WebGL bağlamı yok. Menü demosu oyunun kendi tuvalini ve renderer'ını kullanır. Telefonda iki 3D sahne aynı anda çalışmaz.
- Metin duvarı yok.

## 5. Kısıtlar (ana spec'ten)

- **Görsel kurallar:** tokenlar §6.1, tipografi §6.2, biçim dili §6.3.
  - Dokunma hedefleri ≥ 48×48 px.
  - 12 px altı metin yok.
  - Lucide ikonları; emoji yok.
- **Hareket (§6.6):**
  - Geçişler 180–240 ms ease-out; çıkış girişten hızlıdır.
  - Düğmeye basınca %96 ölçek, 120 ms.
  - `prefers-reduced-motion` ve "Azaltılmış efekt" bu geçişleri kısaltır ya da kaldırır.
  - "Azaltılmış efekt" ayrıca düşük kalite kademesini seçer (§6.6).
- **Ayar kaydı:**
  - Plan 1'den beri `v: 1`. Bu plan `v: 2`'ye geçer.
  - Eski kayıt göçle korunur. Kullanıcının seçtiği kontrol modu, hassasiyet ve hayalet ayarı kaybolmaz.
- **Mevcut davranış korunur:**
  - kilit kuralları (`rules/unlock.ts`);
  - yıldız ve rekor kaydı;
  - hayaletler;
  - `?lab`, `?debug`, `?quality=`, `?level=` adres parametreleri.

## 6. Yaklaşımlar

**İlk açılış akışı** (kullanıcı seçti):

| | Yaklaşım | Artı | Eksi |
|---|---|---|---|
| **A (seçildi)** | İlk açılışta doğrudan seviye 1. Menü, bir seviye bitince devreye girer. | Hyper-casual: 1 saniyede eğmeye başlanır. | Spec'teki "Açılış → Ana menü" akışından küçük bir sapma. |
| B | Her zaman menü. | Baştan tamamlanmış ürün görüntüsü. | İlk denemeden önce fazladan bir dokunuş. |

**Nasıl yapılacağı (benim kararlarım, kullanıcı "ne"yi konuştu):**

- **Yönlendirme:** hash tabanlı küçük bir yönlendirici (spec §6.5).
  - Rotalar:
    - `#/` (menü);
    - `#/play` (dünya seçimi);
    - `#/world/<n>` (seviye ızgarası);
    - `#/level/<id>` (oyun);
    - `#/settings`.
  - Elenenler:
    - History API: GitHub Pages'te alt yol yenilemesi 404 verir.
    - Yalnızca bellek içi durum: geri tuşu çalışmaz.
- **Dil:** kendi yazdığımız küçük, tipli bir sözlük.
  - Bir anahtar iki dilde de yoksa derleme hata verir.
  - Yeni paket yok. i18n kütüphaneleri iki dil ve birkaç düzine metin için fazla ağır.
- **Menü demosu:** oyunun kendi `Game` nesnesi "otomatik pilot" modunda çalışır. Girdi oyuncudan değil, botun çözüm anahtar karelerinden gelir.
  - Bu bir girdi tekrarıdır. Spec, hayaletlerin cihazlar arası fizik determinizmine bağlı olmamasını şart koşar.
  - Demo yalnızca süs olduğu için bu şart burada aranmaz. Çözüm o cihazda tutmazsa (topun tuzağa düşmesi ya da 30 s'de bitmemesi), demo sessizce sonraki seviyeye geçer.
  - Elenenler:
    - Konum kaydını oynatmak: hareketli engeller kayıtla uyuşmaz.
    - Ayrı bir mini sahne: ikinci WebGL bağlamı gerektirir.

## 7. Tasarım (oyuncunun gördüğü)

**İlk açılış ve sonraki açılışlar**

- **İlk açılış:** hiçbir seviye bitirilmemişse (`progress.levels` boş) uygulama doğrudan `#/level/w1-01` ile açılır.
- **Sonraki açılışlar:** adreste rota yoksa menü açılır.
- **Doğrudan link:** adreste rota varsa (ör. paylaşılmış bir `#/level/w1-03`), ilk açılış kuralı uygulanmaz ve o rota açılır.
  - Kilitli bir seviyenin linki seviye ızgarasına yönlendirilir.
  - Bilinmeyen rota menüye yönlendirilir.
- **Logo:** sayfa yüklenirken (JS hazır olana kadar) `index.html` içindeki statik logo görünür. Yapay bekleme yok.

**Ana menü**

```
┌──────────────────────────┐
│                          │
│        T I L T !         │  ← logo (ünlem mercan)
│                          │
│   [ arkada demo masası ] │  ← bulanık değil; menü kartı üstünde
│                          │
│      ┌────────────┐      │
│      │   ▶ Oyna   │      │  ← birincil, büyük
│      └────────────┘      │
│        ⚙ Ayarlar         │  ← ikincil
└──────────────────────────┘
```

- **Demo:** dünyaların içindeki, çözümü olan seviyeleri sırayla oynar. Her seviye bitince kısa bir duraksama olur, sonra sıradaki gelir.
- **Demo ve oyuncu:**
  - Oyuncunun girdisini almaz, hiçbir şey kaydetmez, rekor ve hayalet yazmaz.
  - Demo masası, menü düğmeleri dokunmayı engellemesin diye etkileşimsizdir.
- **Demo durur:** sekme gizlenince ve "Oyna"ya basılınca. Ekran uyanık kilidi menüde istenmez.

**Dünya seçimi (`#/play`)**

- 3 kart, telefonda alt alta, masaüstünde yan yana.
- Kart içeriği:
  - dünya numarası ve adı (spec §5.8: Başlangıç, Hareket, Usta);
  - "★ 12 / 30" toplanan yıldız;
  - kilitliyse kilit ikonu ve "1. dünyayı bitir".
- Seviyesi olmayan dünya (2 ve 3, Plan 5'e kadar) "Yakında" etiketiyle gösterilir ve açılmaz.

**Seviye ızgarası (`#/world/<n>`)**

- Telefonda 2×5, masaüstünde 5×2 yuvarlak köşeli kare.
- Her karede seviye kodu (1-4), ad ve yıldızlar (bitmişse).
- Durumlar:
  - bitmiş: yıldızlar dolu;
  - açık: vurgulu kenar;
  - kilitli: soluk, kilit ikonu, dokunulamaz.
- Kilit kuralı mevcut `isLevelUnlocked` ile aynıdır.

**Oyun (`#/level/<id>`)**

- Bugünkü oyun ekranı aynen kalır.
- Duraklat menüsüne "Ayarlar" (ayarlar ekranını açar) ve "Çık" (seviye ızgarasına döner) eklenir.
- Sonuç kartına küçük bir "Seviyeler" düğmesi eklenir (ızgara ikonu ve metin).
- Masaüstü (yatay, geniş ekran) yerleşimi spec §6.4 gibidir.
  - Sol panel:
    - hedef cümlesi, seviyenin hedef türünden üretilir (ör. "Topu deliğe sok", "3 topun 2'sini deliğe sok");
    - yıldız hedefi (par süre ve hamle);
    - rekor.
  - Sağ panel: eğim göstergesi, hamle, "R Tekrar".
- Telefon (dikey) yerleşimi bugünkü gibi kalır.

**Ayarlar ekranı (`#/settings`)**

- Bölümler: Kontrol, Oyun, Görünüm, Dil.
  - **Kontrol:** mod, hassasiyet, jiroskop kazancı, ters eksenler, kalibrasyon.
  - **Oyun:** hayalet.
  - **Görünüm:** azaltılmış efekt.
  - **Dil:** Türkçe / English.
- Değişiklik anında uygulanır ve kaydedilir. "Kaydet" düğmesi yoktur.
- Geri, geldiği ekrana döner: menüye ya da duraklatılmış oyuna.
- "Kalibre et" yalnızca ayarlar duraklatılmış bir oyundan açıldığında görünür ve o koşuya uygulanır. Kalibrasyon kaydedilmez: bugünkü gibi her seviye başında sıfırlanır.
- Menüden açıldığında "Kalibre et" görünmez; açıklama satırı: "Kalibrasyon her seviyenin başında kendiliğinden yapılır".
- Duraklat menüsündeki hızlı ayarlar paneli kalkar; yerine bu ekran açılır.

**Dil**

- Bütün arayüz metinleri, seviye adları (`name.tr/en`), ipuçları (`hint.tr/en`) ve renk ipuçları seçilen dilde görünür.
- `<html lang>` dile göre güncellenir. Türkçe büyük harf dönüşümünde `tr` yerel ayarı kullanılır (İ/ı).
- Dil değişince ekran yeniden yüklenmeden güncellenir.

**Azaltılmış efekt**

- Açıkken:
  - `prefersReducedMotion()` true döner (mevcut ezilme/nabız/akış animasyonları ve hayalet izi kapanır);
  - arayüz geçişleri kapanır;
  - kalite kademesi düşük seçilir.
- `?quality=` adres parametresi bu ayardan önce gelir.
- Menü demosu da durur: menünün arkasında demo seviyesi kıpırdamadan durur (WCAG 2.2.2, kendiliğinden oynayan hareket).

## 8. Benim kararlarım (kullanıcının kontrolü için)

1. **Sandbox düğmesi:** Plan 6'ya kadar gizli.
2. **Ayar kaydı:**
   - Yeni anahtar `tilt.settings.v2`: `{ v: 2, controlMode, sensitivity, invertX, invertY, gyroGain, ghost, reducedEffects, lang }`.
   - `v2` yoksa `tilt.settings.v1` okunur ve göç edilir.
   - `reducedEffects` varsayılan `false`. `lang`, cihaz diline göre belirlenir.
3. **Varsayılan dil:** `navigator.language` "tr" ile başlıyorsa `tr`, değilse `en`.
4. **"İlk açılış" tanımı:** hiç bitmiş seviye yok. Seviye 1'i bitirmeden çıkan oyuncu bir dahaki açılışta yine doğrudan seviye 1'e girer.
5. **`?level=<id>`:** geliştirme için kalır ve `#/level/<id>` ile aynı işi görür. `?lab` lab seviyelerini aynı ekranlarda tek bir "Lab" dünyası olarak gösterir.
6. **Demo seviyeleri:** dünyalardaki seviyelerden çözümü olanlar sırayla oynar (şimdilik w1-01..03). Plan 5 vitrin seviyelerini seçer.
7. **Menüye dönüş:** dünya seçiminde ve seviye ızgarasında üst çubukta bir "geri" düğmesi vardır. Geri tuşu da aynı işi yapar.
8. **Dünya adları** iki dilde: Başlangıç / Basics, Hareket / Motion, Usta / Master.
9. **Masaüstü yerleşimi:** genişlik ≥ 900 px ve yatay olduğunda devreye girer.
10. **Builder kontrolünden sonra verdiğim kararlar:**
    - **iPhone hareket izni kartı:** ilk açılışta kalır (§4).
    - **Ayarlar ekranındaki kalibrasyon:** yalnızca duraklatılmış oyundan açılınca görünür; kaydedilmez (§7).
    - **Azaltılmış efekt:** menü demosunu durağan gösterir (§7).
    - **Geçmişsiz geri tuşu:** ilk açılışta ya da doğrudan linkte, geçmiş bir üst ekranla tohumlanır. Geri tuşu uygulamadan çıkmak yerine seviye ızgarasına döner.
    - **Kilitli seviye linkleri:** `?level=` geliştirme parametresi kilitli seviyeleri de açar (testler buna dayanır). Yalnızca `#/level/<id>` kilit kuralına uyar.
    - **Henüz seviyesi olmayan dünyalar:** yıldız toplamı mevcut seviye sayısı üzerinden gösterilir (ör. "★ 7 / 9").
    - **Demo girdisi:** demo, `InputManager` yerine kendi girdisini verir. Bu yüzden izin kartını ve ekran uyanık kilidini tetiklemez.

## 9. Uygulayıcıya bırakılanlar

- Bileşen ve dosya düzeni (mevcut `src/ui/` desenini izleyerek).
- Geçiş animasyonlarının tam eğrileri (§6.6 sınırları içinde).
- Logo SVG'sinin çizimi (§6.3 kuralları içinde).
- Hedef cümlelerinin tam metni (iki dilde, kısa).
- Demo seviyeleri arasındaki duraksama süresi.

## 10. Başarı ölçütleri

- **İlk açılış:**
  - Boş depolamayla açılış doğrudan seviye 1'e girer.
  - Seviye 1 bitirildikten sonra yeniden açılış menüyü gösterir.
- **Geri:** menü → dünya → ızgara → seviye yolunda tarayıcının geri tuşu her adımda bir üst ekrana döner ve sayfa yeniden yüklenmez.
- **Dil:**
  - TR ve EN sözlükleri aynı anahtarlara sahiptir; eksik anahtar derlemeyi kırar.
  - Dil değişimi bütün görünür metni değiştirir.
- **Göç:** eski `v1` ayar kaydı `v2`'ye kayıpsız geçer.
- **Bellek:** menü ↔ oyun arasında 20 gidip gelişte GPU sayaçları sabit kalır.
- **Demo:** menüde topun gerçekten hareket ettiği ve bir seviyenin kazanıldığı görülür. Oyuncunun ilerleme kaydı ve hayaletleri değişmez.
- **Erişilebilirlik:**
  - Bütün düğmeler klavyeyle ulaşılabilir ve odak halkası görünür.
  - Dokunma hedefleri ≥ 48 px.
- **Telefon testi:**
  - İlk açılış hızı.
  - Menü demosunun hissi.
  - Seviye ızgarasının okunabilirliği.
  - Geri tuşu.
  - Dil değişimi.
