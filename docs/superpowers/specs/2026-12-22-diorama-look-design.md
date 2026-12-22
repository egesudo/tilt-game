# TILT! — Diorama Görünümü (3D gerçekçilik) — Tasarım

Tarih: 2026-12-22 · Ana tasarım: `2026-12-22-tilt-design.md` (bu belge onun 6. ve 7.4. bölümlerini genişletir)

## 1. Amaç ve neden
Kullanıcı, oyundaki yapıların (rampa, direk, dönen çubuk, bumper, hareketli bariyer, çukur, tepe, buz/kum/kauçuk/normal zemin) 3D görünümünü yetersiz buldu. Şu an hepsi keskin köşeli, aynı kırık beyaz renkte kutu ve silindir. Zeminler düz basılı desen gibi, ışık zayıf, kamera neredeyse tepeden bakıyor.

İstenen sonuç: oyun, **gün ışığında fotoğraflanmış gerçek bir masa oyuncağı (diorama)** gibi görünmeli. Her yapı bakınca ne olduğu ve nasıl davranacağı anlaşılacak gerçeklikte olmalı. Ayrıntılar önemsenmeli; buz, kum ve kauçuk gerçekten o malzeme gibi görünmeli.

Amaç oyuncuyu oyunda tutmak: göze hitap eden ve okunması kolay bir sahne. Pastel ve sakin kimlik korunur.

Kullanıcı kararları:
- Yön: "Gerçekçi oyuncak / diorama". Fotogerçekçi ahşap masa yönü seçilmedi.
- Deneme örneğinin genel görünümü "güzel" bulundu. Zeminler yeniden yapıldı ve onaylandı ("Zeminler tamam").

Görsel referans: yerel `spike/diorama` dalı (atılacak deneme kodu, main'e girmez) ve kullanıcıya gönderilen ekran görüntüleri.

## 2. Hedefler
1. **Masa:** krem rengi boyalı ahşap, köşeleri yuvarlatılmış bir tepsi; zemini adaçayı yeşili, dokulu keçe.
2. **Işık:** sıcak ve biraz alçak güneş (uzun, yumuşak gölgeler), yumuşak ortam ışığı ve ortam yansıması. Her nesnenin altında yumuşak bir değme gölgesi.
3. **Kamera:** masaya biraz daha yandan bakar (dikeyden 46°). Masanın görsel eğimi gerçek eğimin %50'si. Tepedeki delikler ve bütün nesneler ekranda kalır.
4. **Nesneler** (deneme örneğindeki gibi):
   - **Duvar ve blok:** yuvarlatılmış köşeli, ahşap damarlı krem.
   - **Kauçuk duvar:** yumuşak parlak pembe. **Metal duvar:** fırçalanmış krom.
   - **Direk:** tabanı genişleyen, tepesi yuvarlatılmış.
   - **Bumper:** cilalı mercan gövde, kauçuk halka ve beyaz kubbe. Çarpınca ezilir ve parlar; azaltılmış harekette yalnızca renk değişir.
   - **Rampa:** şeftali rengi, kaymaz çizgili, yan profili okunur.
   - **Hareketli bariyer:** yuvarlatılmış blok. Zeminde yolunu gösteren bir oluk ve iki uçta durak işaretleri var.
   - **Dönen çubuk:** kalın, yuvarlak uçlu bir kol. Ortada mercan bir göbek ve metal kapak, zeminde dönüş alanını gösteren silik bir halka.
5. **Zeminler** (onaylanan deneme örneğindeki gibi):
   - **Buz:** kalın, kenarları yuvarlatılmış levha. Berrak yerlerde derin turkuaz, bulutlu yerlerde süt beyazı. Dallanan kırık çatlakları, hava kabarcığı kümeleri ve mat kırağı lekeleri var. Yüzey parlak, kırağılı yerler mat.
   - **Kum:** ince ahşap çerçeveli bir yatak. Yüzeyinde kabartmalı rüzgâr dalgaları ve çok tonlu taneler var.
   - **Kauçuk:** koyu kenarlı, kabarık tırtıllı, yumuşak parlak bir paspas.
   - **Normal zemin:** keçe.
   - Desen ölçeği dünya birimine bağlı: her bölge boyutunda tane ve çatlak aynı boyda görünür.
6. **Eksik kalanlar** (deneme örneğinde zayıftı, bu işte tamamlanır):
   - **Tepe ve çukur:** şekli tepeden okunur. Keçe dokusu üzerlerinde devam eder, hafif eş yükselti halkaları ("topografik maket" çizgileri) vardır, gölgelendirme yüksekliğe göre yapılır.
   - **Delikler:** gerçek derinlik görünür. Yuvarlatılmış bir dudak, koyu bir iç duvar ve daha koyu bir dip vardır. Renkli delik halkası ve sembolü korunur.
   - **Hızlandırıcı:** hafif yükseltilmiş, cilalı bir ped; okları ışıkla akar.
   - **Kontrol noktası halkası:** yerde duran, parlak mercan bir halka. Toplanınca yeşile döner ve söner.
   - **Kapaklı delik:** kapak, masa malzemesiyle uyumlu bir ahşap disk.
7. **Performans:** orta seviye Android'de 60 fps (ana tasarım 7.4).
   - İki kalite kademesi var: **yüksek** ve **düşük**.
   - Kademe otomatik seçilir. 50 fps altında 2 saniye kalınırsa önce çözünürlük, sonra kademe düşer.
   - Deneme ve test için `?quality=low|high` ile zorlanabilir.

## 3. Hedef olmayanlar
- Fizik, oyun hissi ya da seviye yerleşimi değişmez: çarpışma şekilleri, ölçüler ve kurallar aynı kalır. Bu iş yalnızca görüntüyle ilgilidir.
- Ekran sonrası efekt yok: SSAO, bloom ya da alan derinliği eklenmez. Mobilde maliyetleri yüksek; değme gölgesi ucuz bir yolla verilir.
- İndirilen 3D model (glTF) ya da fotoğraf tabanlı doku kullanılmaz.
- Kalite ayarı için menüde bir seçenek eklenmez; ayar ekranı Plan 4'ün işidir. Bu işte yalnızca otomatik seçim ve URL ile zorlama var.
- Menü, HUD ve arayüz ekranları değişmez.

## 4. Anti-hedefler (çalışsa bile başarısızlık sayılır)
- Görsel zenginlik oyun bilgisini gizlerse: delik, tuzak, renk ve sembol, hareket yolu ya da hedef kapağı eskisinden zor seçiliyorsa.
- Orta seviye telefonda 60 fps altına inilir ya da seviye açılışı fark edilir biçimde yavaşlarsa.
- Pastel ve sakin kimlik kaybolursa: koyu, sert, "gerçek ahşap masa" havası.
- Her seviyede doku ve malzeme sızıntısı olursa: seviye değiştikçe GPU belleği büyür.

## 5. Kısıtlar
- **Mimari korunur:**
  - `Simulation` ve fizik değişmez. Görünüm, nesne başına `createView` fabrikalarında ve Renderer'da kalır.
  - `ObjectView { root, update?, dispose? }` sözleşmesi aynen kullanılır.
  - Ayar değerleri yalnızca `src/game/config.ts`'de tutulur.
- **Yeni paket yok:** three.js'in kendi örnek modülleri (RoundedBoxGeometry vb.) kullanılabilir.
- **Dokular:** kodla üretilir, tekrarlanabilir (sabit tohum) ve döşenebilir (dikiş görünmez). Uygulamaya dosya olarak eklenmez.
- `prefers-reduced-motion` açıkken ezilme, nabız ve akış animasyonları kapalıdır.
- Analitik yok. Eklenen her şey çevrimdışı çalışır.
- **Kaynak sahipliği:** paylaşılan malzeme ve dokular `Materials`'e aittir; seviyeye özel olanlar görünümün `dispose`'unda serbest bırakılır.

## 6. Yaklaşımlar (dokular nasıl üretilir)
1. **Çalışma anında, ayrı bir iş parçacığında (Web Worker) kodla üretmek. Seçilen yol.**
   - Saf üretici fonksiyonlar (gürültü, normal haritası, buz/kum/kauçuk/keçe/ahşap) piksel dizisi döndürür.
   - Worker'da üretilir, ana iş parçacığında dokuya çevrilir. İlk üretimden sonra tarayıcı önbelleğinde (Cache Storage) saklanır; sonraki açılışlarda üretim yapılmaz.
   - Worker kullanılamazsa ana iş parçacığında üretilir.
   - Artıları: indirme sıfır, yeni paket yok, fonksiyonlar Node'da birim testiyle sınanabilir.
   - Bedeli: ilk açılışta telefonda tahminen birkaç yüz ms arka plan işi. Doku hazır olana kadar ilgili yüzey düz renkle gösterilir.
2. **Derleme sırasında WebP dosyası olarak üretip uygulamayla göndermek.** Açılışta hiç işlem yoktur. Ama WebP kodlayıcı için yerel bir paket (sharp) ve yaklaşık 1 MB indirme gerekir. Yeni paket ve indirme istemediğimiz için seçilmedi.
3. **Fotoğraf tabanlı açık lisanslı dokular (CC0).** En "gerçek" görünüm budur, ama birkaç MB indirme gerektirir ve pastel diorama üslubuyla çatışır. Kullanıcının seçtiği yönle uyuşmadığı için seçilmedi.

Kullanıcı nasıl yapılacağını bana bıraktı ("gerekli optimizasyonu entegre et"); 1. yol benim seçimim.

## 7. Kalite kademeleri (benim kararım)
| | Yüksek | Düşük |
|---|---|---|
| Gölge haritası | 2048, yumuşak (PCFSoft) | 1024, PCF |
| Malzeme | fiziksel (clearcoat, sheen) | standart |
| Normal haritaları | var | var (dokular 256²) |
| Doku boyutu | 512² | 256² |
| Değme gölgeleri | var | var |
| Piksel oranı | en fazla 2 | en fazla 1.5 |

Başlangıç kademesi: yüksek. Otomatik düşürme ana tasarım 7.4'teki kurala uyar.

**Kullanıcı kararı:** Yüksek kademe deneme örneği kadar zengin olabilir. Telefon yetişmezse otomatik olarak düşük kademeye geçmesi yeterlidir ("Otomatik düşüş yeterli"). Buna karşılık 60 fps hedefini düşük kademe her durumda tutmalıdır.

## 8. Okuyucu kontrolünden sonra verdiğim kararlar
- **Top, yükseltilmiş zeminlere gömülmez.** Fizikte zemin y=0'da düzdür. Bu yüzden buz, kum, kauçuk ve hızlandırıcının üst yüzeyi zemin hizasında kalır. Kalınlık, keçeye gömülü bir yuva ve yuvarlatılmış kenar dudağıyla gösterilir. Kum çerçevesi yalnızca birkaç milimetre yükselir; top üzerinden geçerken görsel olarak takılmaz. Deneme örneğindeki görünüm aynı kalır, yalnızca yükseklik değişir.
- **Çakışmalar kural değiştirmeden çizilir.** Bölgeler çakışırsa listede sonra gelen üstte çizilir. Delik, oluk, hızlandırıcı ve halka her zaman bölgelerin üstünde çizilir; okunurluk anti-hedefi korunur. Doğrulayıcıya yeni bir yasak eklenmez.
- **Azaltılmış hareket gölgeleri kapatmaz.** Ana tasarımın 6.6. bölümünden ayrılıyorum: gölge hareket değil, derinlik ipucudur. Azaltılmış hareket açıkken yalnızca ezilme, nabız, akış ve sarsıntı kapanır. Plan 4'teki "Azaltılmış efekt" ayarı düşük kademeyi seçer. Ana tasarım bu yönde güncellenir.

## 9. Uygulayıcıya bırakılanlar
- Deliklerin derinliğinin tekniği: masa üstünü delikli şekil olarak üretmek ya da sahte derinlik. Sonuç ölçütü yukarıda; fizik değişmez.
- Eş yükselti çizgilerinin yöntemi: doku ya da köşe rengi.
- Tam renk tonları, pürüz ve parlaklık değerleri. Deneme dalındaki değerler başlangıç noktasıdır ve `config.ts`'de toplanır.
- Değme gölgesinin biçimi: dikdörtgen ya da yuvarlak, yumuşaklığı.

## 10. Doğrulama
- **Birim testleri:**
  - Üreticiler aynı tohumla aynı pikselleri verir.
  - Karşı kenarlar sürekli olduğu için desen döşendiğinde dikiş görünmez.
  - Normal haritası düz alanda (128, 128, 255) verir, tümsekte beklenen yöne bakar.
  - Değerler aralık içindedir.
- **Görünüm testleri (Node):**
  - Her nesne türü için `createView` hata vermez.
  - `dispose` seviyeye özel bütün malzeme ve dokuları serbest bırakır.
  - Seviye 20 kez yeniden yüklendiğinde three.js'in bellek sayaçları (`renderer.info.memory`) büyümez.
- **e2e:** her lab seviyesinin dikey ekran görüntüsü, yüksek ve düşük kademede. Görüntüler incelenir: nesneler, semboller, delikler ve hareket yolları okunur mu?
- **Telefon testi (kullanıcı):** görünüm kontrol listesi, lab-05 ve lab-06'da `?debug` fps değeri, ilk açılış süresi.
