# TILT! — Plan 5: 30 seviye ve zorluk eğrisi — Tasarım

Durum: kullanıcı onayladı ("Tasarımı onaylıyorum", 2026-12-23). Ana belge: `2026-12-22-tilt-design.md` §5.5–5.8.

## 1. Amaç

Oyunun 30 elle tasarlanmış seviyesi tamamlanır. Zorluk eğrisi, sıradan bir oyuncuyu hiç takılmadan "bir daha" dedirtecek biçimde kurulur. Eğri tahmine değil, botun ölçümüne dayanır.

## 2. Kullanıcı kararları

- **Seviye boyu: kısa ve hızlı** (2026-12-23).
  - İlk kez oynayan bir oyuncu normal bir seviyeyi yaklaşık 10–25 saniyede, 1–3 denemede bitirir.
  - Zirve seviyeler yaklaşık 40 saniye ve 5–8 deneme sürer.
- **Yöntem: elle tasarım + bot ölçümü.** Üretilmiş (rastgele) seviye ve ayrı bir seviye önizleme sayfası yok.
- **Token tüketimi düşük tutulur.** Plan 5'ten sonra çalışma durur, sonra devam edilir.
- Ana belgeden gelenler:
  - dünya temaları (§5.8);
  - her yeni mekanik önce tek başına güvenli bir seviyede tanıtılır;
  - her dünyanın 5. ve 10. seviyesi zirvedir;
  - her zirveden sonra bir nefes seviyesi gelir;
  - par ≈ botun süresinin 1.5 katı;
  - her seviyenin bir bot çözümü vardır.

## 3. Hedefler

1. 27 yeni seviye (1-4 ile 1-10 arası, 2-1 ile 2-10 arası, 3-1 ile 3-10 arası). TR ve EN adlarıyla. Var olan 1-1, 1-2 ve 1-3 korunur.
2. **Bot zorluk ölçümü:**
   - Her seviyenin çözümü, insan benzeri küçük hatalarla 50 kez yeniden oynatılır.
   - Hatalar tohumlu ve tekrarlanabilir: her anahtar kare ±200 ms kayar (uygulamada 80'den 200'e çıkarıldı: ±80 ms yalnız 160 ms'den dar pencereleri ayırt ediyordu), eğim yönü ±8° ve şiddeti ×0.9–1.1 sapar; bu sapma her 250 ms'de yeniden çekilir (uygulamada eklendi: sabit sapma topu bir yana kaydırıyordu).
   - Bitirilen koşuların oranı seviyenin **tolerans** değeridir. Yüksek tolerans kolay demektir.
3. **Eğri testi** (`npm test`'te, CI'da) her seviyede şunları denetler:

   | Seviye türü | Tolerans | Bot süresi |
   |---|---|---|
   | Öğretici (1-1…1-3) ve nefes | ≥ %60 | ≤ 10 s |
   | Normal | ≥ %35 | ≤ 12 s |
   | Zirve (x-5, x-10) | %10–35 | ≤ 18 s |

   Ayrıca:
   - her zirve kendi dünyasının en düşük toleranslı iki seviyesinden biridir;
   - bir zirveden sonraki seviyenin toleransı zirveninkinden en az 20 puan yüksektir (2-1 ve 3-1, 1-10 ve 2-10'un nefesidir).

   Bot süresi insan süresinin yaklaşık üçte biridir (öğreticilerde bot 3 s, insan yaklaşık 8–10 s). Bu yüzden 12 s ve 18 s sınırları kullanıcının 25 s ve 40 s hedefine karşılık gelir.
4. **Par değerleri** bottan: süre ≈ 1.5 × bot süresi yukarı yuvarlanır, hamle = bot hamlesi + 1.
5. **Dünyalar arası "Sonraki"** (Plan 4a'dan kalan): bir dünyanın son seviyesinden sonra sonraki dünyanın seviye ızgarası geçmişin yerine konur ve seviye açılır. Böylece "Seviyeler" ve "Çık" doğru ızgaraya döner.
6. **Menü demosu, bir çözümün topu masadan düşünce** (`autoRestart`) sonraki seviyeye geçer (Plan 4a'dan kalan, benim kararım). Seviye sayısı artınca bu daha sık görünür.

## 4. Hedef olmayanlar

- Yeni mekanik, yeni nesne türü ya da fizik değişikliği yok. Seviyeler var olan öğelerle yapılır.
- Seviye önizleme sayfası, rastgele üretim, zorluk ayarı (kolay/zor modu) yok.
- Sandbox (Plan 6), PWA (Plan 7) yok.

## 5. Anti-hedefler

- Bir oyuncunun takılıp bıraktığı seviye. Hiçbir zirve "aşırı çaba" gerektirmez (ana belge §2).
- Ceza kuralları: süre sınırı, hamle sınırı, yanlış renkte kayıp yok.
- Birbirinin kopyası seviyeler. Her seviyenin tek bir fikri ya da yeni bir birleşimi vardır.
- Analitik.

## 6. Yaklaşımlar

| Yaklaşım | Artısı | Eksisi |
|---|---|---|
| **A. Elle tasarım + bot ölçümü (seçilen)** | Seviyelerin ruhu var; eğri ölçülür; dünya başına telefon testi hatayı erken yakalar | Tasarım emeği |
| B. Üretilmiş seviye + bot süzgeci | Hızlı | Ruhsuz; ana belgedeki "elle tasarlanmış" ile çelişir |
| C. A + çizimli önizleme sayfası | İncelemesi kolay | Ek token ve iş; telefon testi zaten gösteriyor |

## 7. Seviye listesi (benim taslağım, tasarımda değişebilir)

**Dünya 1 — Başlangıç** (düz zemin, varsayılan malzeme):

| No | Fikir | Tür |
|---|---|---|
| 1-1…1-3 | Var: Eğ, Yavaş gir, Kaçın | öğretici |
| 1-4 | İlk tuzak, geniş yol | normal |
| 1-5 | Tuzaklar arasında S yolu | **zirve** |
| 1-6 | Tek kısa duvar, büyük delik | nefes |
| 1-7 | Küçük labirent | normal |
| 1-8 | Dar koridor | normal |
| 1-9 | Koridor + tuzak | normal |
| 1-10 | Labirent, koridor ve tuzaklar | **zirve** |

**Dünya 2 — Hareket:**

| No | Fikir | Tür |
|---|---|---|
| 2-1 | Bumper tek başına | nefes (1-10'dan sonra) |
| 2-2 | Rampa ve zıplama | normal |
| 2-3 | Tepe ve çukur | normal |
| 2-4 | Bumper + tuzak | normal |
| 2-5 | Rampa, tepe ve bumper | **zirve** |
| 2-6 | Hareketli bariyer tek başına | nefes |
| 2-7 | Dönen çubuk | normal |
| 2-8 | Bariyer + koridor | normal |
| 2-9 | Çukur + dönen çubuk | normal |
| 2-10 | Dünya 2'nin hepsi | **zirve** |

**Dünya 3 — Usta:**

| No | Fikir | Tür |
|---|---|---|
| 3-1 | Buz tek başına | nefes (2-10'dan sonra) |
| 3-2 | Kum ve kauçuk | normal |
| 3-3 | Hızlandırıcı | normal |
| 3-4 | İki top | normal |
| 3-5 | Buz + çoklu top + tuzak | **zirve** |
| 3-6 | Renkli top ve delik, tek başına | nefes |
| 3-7 | Kontrol noktaları | normal |
| 3-8 | Renkler + kontrol noktası | normal |
| 3-9 | `minBalls`: 3 toptan 2'si yeter | normal |
| 3-10 | Usta: zeminler, renkler, kontrol noktaları | **zirve** |

## 8. Benim kararlarım

1. Tolerans ölçüsü, hata büyüklükleri ve eğri eşikleri (§3). Telefon testinden sonra eşikler değişebilir. Ölçüm tohumlu olduğu için CI'da her zaman aynı sonucu verir.
2. Bot süresi ile insan süresi arasındaki 3 kat varsayımı, öğretici seviyelerin bot süresinden (yaklaşık 3 s) çıkarıldı. Telefon testinde doğrulanır.
3. Seviye listesi (§7) ve adları benim. Tasarım sırasında fikir değişebilir, türler (öğretici, normal, zirve, nefes) değişmez.
4. Telefon testi dünya başına bir kez (3 test). Geri bildirim yalnız seviye JSON'larını, parları ve eşikleri değiştirebilir.
5. Menü demosunun `autoRestart` düzeltmesi (§3.6) bu plana alındı.
6. Bu belge, token tasarrufu için ayrı bir okuyucuya değil, bana kontrol ettirildi.
7. Tolerans, `npm run solve` sırasında ölçülür ve `solutions.json`'a çözümün yanına yazılır. Eğri testi (`npm test`) saklı değerleri okur; böylece testler yaklaşık bir dakika uzamaz. Ölçüm tohumlu olduğu için aynı çözüm her zaman aynı toleransı verir.

## 9. Uygulayıcıya kalanlar

- Seviye JSON'larının ayrıntısı (konumlar, boyutlar, eğim sınırı). Kural: dikey masa (genişlik < derinlik), kenarlarda dokunma hedefini engellemeyen yerleşim.
- Çözümler `npm run solve` ile üretilir, `solutions.json`'a yazılır.

## 10. Telefon testi (dünya başına)

- a. Her seviye 1–3 denemede (zirveler 5–8) bitiyor mu? Takıldığın seviye var mı?
- b. Zirveden sonraki seviye gerçekten rahatlatıyor mu?
- c. Yeni mekanikler önce güvenli bir seviyede mi tanıtılıyor?
- d. Süreler kısa ve akıcı mı (normal 10–25 s)?
- e. Dünya sonunda "Sonraki" yeni dünyanın ızgarasına ve ilk seviyesine doğru gidiyor mu?
