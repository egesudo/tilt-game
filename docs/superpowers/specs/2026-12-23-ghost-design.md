# TILT! — Plan 3: Rekor hayaleti, çözüm hayaleti ve çözen bot — Tasarım

**Tarih:** 2026-12-23 · **Durum:** onaylandı. Kullanıcı tasarımı "Seninle birlikte" seçimiyle kabul etti.
**Ana spec:** `2026-12-22-tilt-design.md` §5.7 (kalıcılık), §5.6 (par), §8 madde 7.

## 1. Amaç ve neden

- Hyper-casual bir oyunda oyuncuyu geri getirmek.
- **Rekor hayaleti:** oyuncunun kendisiyle yarışmasını sağlar.
- **Çözüm hayaleti:** takılan oyuncuya yolu gösterir. Utandırmaz, ceza vermez, yıldızları etkilemez. Böylece oyuncu oyunu bırakmaz.

## 2. Hedefler

1. **Rekor hayaleti**
   - Her seviyenin en hızlı kazanılmış koşusu saklanır.
   - Sonraki denemede yarı saydam hayalet top olarak koşulur.
   - Bitişte rekora göre süre farkı gösterilir: "−0.42 s" ya da "+1.10 s".
   - Ayarlardan kapatılabilir. Varsayılan: açık.
2. **Çözüm hayaleti**
   - Aynı seviyede 5 başarısızlıktan sonra sessiz bir "Nasıl yapılır?" düğmesi çıkar.
   - Basılınca seviye baştan başlar. Çözüm hayaleti **oyuncuyla birlikte** oynar (kullanıcı kararı).
   - Eğim göstergesinde hayaletin eğimi ikinci bir nokta olarak görünür. Oyuncu hem nereye gideceğini hem nasıl eğeceğini görür.
   - Yıldızlar normal kazanılır.
3. **Çözen bot**
   - `npm run solve` her seviye için bir çözüm bulur.
   - Çözümün hayaletini kaydeder ve par önerir.
   - CI'daki test, kayıtlı her çözümün hâlâ kazandırdığını doğrular. Çözümü olmayan seviye CI'ı kırmızı yapar.

## 3. Hedef olmayanlar

- **Ana menü arkasındaki canlı demo:** menü Plan 4'te gelir. Hayalet oynatıcı, Plan 4'ün kullanabileceği biçimde yazılır.
- **Hayaleti paylaşmak ve başkasının hayaletiyle yarışmak:** backend yok.
- **Ayarlar ekranı:** Plan 4'te gelir. Bu planda anahtar hızlı ayarlar paneline girer.

## 4. Kesin olarak istenmeyenler

- Hayalet oyuncuyu engellemez, ona çarpmaz, fiziğe dokunmaz.
- Çözüm hayaleti ceza, işaret ya da "yardım aldın" damgası taşımaz.
- Hiçbir veri cihazdan çıkmaz. Analitik yoktur.
- Hayalet, seviye açılışını yavaşlatmaz. Çözüm kayıtları yalnızca gerektiğinde yüklenir.

## 5. Kısıtlar (ana spec'ten)

**Kayıt biçimi:**
- Topların konum ve yönü 30 Hz'de örneklenir.
- Değerler int16 olarak nicelenir ve delta ile sıkıştırılır. 60 saniyelik koşu yaklaşık 10 KB'tır.
- Oynatılırken ara değer hesaplanır.
- Cihazlar arası fizik determinizmine güvenilmez. Bu yüzden hayalet her zaman **konum kaydıdır**, girdi tekrarı değildir.

**Görünüm:** hayalet rengi `--ghost #7FA8FF`, yarı saydam.

**Kod düzeni:**
- `src/game/replay/`: recorder, codec, player.
- `solver/`: çözen bot.

**Par kuralı:** çözüm süresi × 1.5 yukarı yuvarlanır; hamle için çözümdeki hamle sayısı + 1 alınır (Plan 2'deki kural).

## 6. Yaklaşımlar

| | Yaklaşım | Artı | Eksi |
|---|---|---|---|
| **A (seçildi)** | Çözüm hayaleti oyuncuyla birlikte oynar. Eğim göstergesinde ikinci nokta olur. | Rekor hayaletiyle aynı mekanizma, ucuz. Kontrol oyuncuda kalır. Hem yolu hem eğimi gösterir. | Oyuncu aynı anda hem oynar hem izler. |
| B | Önce izle, sonra oyna: masa çözümü kendi oynar, sonra kontrol oyuncuya geçer. | Daha öğretici. | Oyuncu bekler. Ayrı izleme ekranı gerekir. |

Ayrıca **girdi tekrarı** (yalnızca eğim anahtar karelerini saklayıp telefonda yeniden simüle etmek) elendi. Fizik cihazlar arasında birebir aynı sonuç vermez; spec konum kaydını şart koşar.

## 7. Tasarım (oyuncunun gördüğü)

**Rekor hayaleti**
- Daha önce kazanılmış bir seviyede, oyuncunun süresi başladığı anda hayalet de başlar.
- Süre ilk eğimle başlar (`ready → playing`). Ondan önce hayalet topların başlangıç yerinde bekler.
- Hayalet her topun kaydını taşır. Deliğe giren hayalet top batar ve söner.
- Gölgesi yoktur, hiçbir şeye çarpmaz, yarı saydamdır.
- Oyuncu rekoru geçerse yeni koşu, hayaletin yerini alır.
- Sonuç kartında rekora göre fark görünür:
  - Hızlıysa yeşil "−0.42 s".
  - Yavaşsa nötr renkte "+1.10 s".
  - İlk bitirişte fark gösterilmez.

**Başarısızlık sayacı**
- Şunlar birer başarısızlık sayılır:
  - tuzağa düşmek (`levelFailed`);
  - oyun başladıktan sonra (`playing`) elle yeniden başlatmak.
- Sayaç seviye başına tutulur ve kazanınca sıfırlanır.

**Çözüm hayaleti**
- 5. başarısızlıktan sonra alt çubukta sessiz bir "Nasıl yapılır?" düğmesi çıkar: ikincil stil, ikon ve metin.
- Basılınca seviye baştan başlar. O koşuda rekor hayaleti yerine çözüm hayaleti oynar.
- Eğim göstergesinde hayaletin eğimi ikinci, soluk bir nokta olarak görünür.
- Seviye kazanılınca ya da başka seviyeye geçilince çözüm modu biter. Düğme, sayaç yeniden 5'e ulaşınca çıkar.

**Lab modu (`?lab`):** hiçbir şey kaydedilmez, rekor hayaleti yoktur. Çözüm hayaleti deneme için çalışır.

**Ayar:** hızlı ayarlar panelinde "Hayalet" anahtarı. Yalnızca rekor hayaletini açar ya da kapatır. Çözüm hayaleti her zaman kullanılabilir.

## 8. Benim kararlarım (kullanıcının kontrolü için)

1. **Saklama:**
   - Rekor hayaletleri tarayıcının veritabanında (IndexedDB) tutulur.
   - Bunun için ince, kendi yazdığımız bir sarmalayıcı kullanılır; yeni paket yok.
   - IndexedDB yoksa (gizli sekme) rekor hayaleti sessizce olmaz; oyun bozulmaz.
2. **Kayıt içeriği:**
   - Her top için konum (x, y, z), yön (dörtlü) ve "deliğe girdi" bilgisi saklanır.
   - Masanın eğimi (x, y) de saklanır; eğim göstergesindeki ikinci nokta için gerekir.
3. **Hayalet renkleri:**
   - Gümüş topun hayaleti `#7FA8FF`, renkli toplarınki kendi rengindedir. Saydamlık %35'tir.
   - Gümüş topun çözüm hayaleti lila `#B89CFF`'tir (hiçbir top rengiyle çakışmaz).
   - Çözüm hayaleti arkasında kısa, sönen bir iz bırakır. İki hayalet böylece ayırt edilir.
4. **Başarısızlık sayacı** `localStorage`'da, seviye başına küçük bir sayı olarak tutulur. Böylece takılıp çıkan, sonra geri dönen oyuncu da düğmeyi görür.
5. **Çözüm kayıtları:**
   - Bot, çözümleri (eğim anahtar kareleri ve hayalet kaydı) `src/levels/solutions.json` dosyasına yazar.
   - Oyun bu dosyayı ilk "Nasıl yapılır?" basışında dinamik import ile yükler.
   - Mevcut test çözümleri (`tests/levels/solutions.ts`) buraya taşınır.
6. **Çözen bot:**
   - Plan 1–2'de kullanılan rastgele aramayı tohumlu, tekrarlanabilir bir araca dönüştürür.
   - Mevcut çözüm başlangıç noktasıdır; bot, yalnızca daha hızlı bir çözüm bulursa onu değiştirir.
   - Vitest altyapısıyla Node'da çalışır.
7. **Ayar alanı:** `Settings`'e `ghost: boolean` (varsayılan `true`) eklenir. Kayıt `v: 1` kalır; eksik alan varsayılana döner. `v: 2` göçü Plan 4'ün işidir.
8. **Azaltılmış efekt:** hayalet bilgi taşıdığı için gösterilir. Yalnızca iz kapanır.

## 9. Uygulayıcıya bırakılanlar

- Codec'in tam bayt düzeni (int16 ölçekleri, delta biçimi, başlık).
- Botun arama parametreleri (deneme sayısı, anahtar kare değerleri), tekrarlanabilir olması şartıyla.
- Hayalet malzemesinin ayrıntıları ve izin uzunluğu.
- Fark rozetinin tam yerleşimi.

## 10. Başarı ölçütleri

- **Codec:** kodla-çöz döngüsü konumu 1 mm, yönü 0.01 içinde korur. 60 saniyelik tek toplu koşu ≤ 12 KB.
- **Çözümler:** her seviyenin (dünya 1 ve lab) kayıtlı çözümü Node'da yeniden simüle edilince kazanır, ve hayalet kaydı da kazanan koşuyla biter.
- **Rekor hayaleti:**
  - Kazanınca kaydedilir, yalnızca daha hızlıysa güncellenir.
  - Sayfa yeniden açılınca oynar.
  - Ayar kapalıyken görünmez.
- **Çözüm düğmesi:** 5. başarısızlıkta görünür, kazanınca sıfırlanır. Çözüm hayaleti yıldızları değiştirmez.
- **Bellek:** 20 seviye yüklemesinde GPU sayaçları sabit kalır. Hayalet malzemeleri de bu sayıma girer.
- **Telefon testi:**
  - Hayalet akıcı oynuyor mu?
  - Çözüm hayaletinin yolu ve eğim noktası anlaşılır mı?
  - Fark rozeti okunuyor mu?
