---
status: draft
space: games
tags: [oyun, cilingir, halka, kelime, kilit, entegrasyon, spec]
review_date: 2026-11-29
---

# FAZ-CILINGIR-ENTEGRASYONU — SPEC (SözKilit)

> **İş akışı aşaması:** 2/5 — sözleşme + test (SPEC onayı: isim SözKilit, modlar Anahtar/Bilmece/Turbo, kademeler 3-4 / 4-5 / 5-6 / 7-8 (Uzman), bonus kelime).
> **Durum:** 🟡 Geliştirmede → build tamam (2026-11-29); reviewer turu bekliyor. Kapı: `check` 7/7, games **252 pass / 68 skip**, app **55 pass**, SözKilit e2e **22/22** (diğer 36 önceki koşumdan yeşil), build yeşil.
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [AGENTS-GAMES](../AGENTS-GAMES.md), [README §2/§7.3.2](../README.md)

## 1. Oyun Kimliği

**SözKilit** (modül ID: `cilingir`; eski ad: Çilingir) — iç içe harf halkalarını kilit gibi çevirip okuma penceresinde kelime oluşturma. Halka sayısı = hedef kelime uzunluğu. Hedef kelimeyi pencereye getiren oyuncu bölümü bitirir; başka ışınlarda oluşan geçerli kelimeler **bonus** puan verir.

- **Tür:** Kelime / mantık (zeka + dikkat)
- **Kontroller:** halkayı sürükle (her `2π/K` adımda ±1) veya dokun (+1 adım)
- **Süre:** Anahtar/Bilmece süresiz; Turbo 90 sn
- **Kazanç:** bölüm +1 coin (ortak kural)

## 2. Kural Seti

| # | Kural |
| :-- | :---- |
| K1 | L iç içe halka; harf sayısı halkaya göre değişir (`slots[i]`, boşluksuz kadran). Halkalar bağımsız döner |
| K2 | Okuma penceresi sabit (12 yönü); içten dışa L harf okunur |
| K3 | `rotations[i]` = pencereye gelen yuva; harf `rings[i][rotations[i] % slots[i]]` |
| K4 | Çözüm: pencere kelimesi = hedef kelime (Anahtar/Turbo); Bilmece'de kategoriye uyan geçerli kelime |
| K5 | Bonus: okuma penceresinde oluşan geçerli kelime (hedef hariç); kelime başına bir kez +30 |
| K6 | Halka dönüşü hamle sayılır; ipucu hamle saymaz |
| K7 | Üretim garantisi: hedef kelime her zaman çözülebilir (harfler doğru yuvalarda) |

**Modlar:**

| Mod | Kelime | Kural |
| :-- | :---- | :---- |
| **Anahtar** | Açık | Halkaları çevir, aynı kelimeyi diz |
| **Bilmece** | Gizli | Kategori + uzunluk görünür; kategoriye uyan herhangi geçerli kelime kazanır |
| **Turbo** | Açık | 90 sn; süre biterse gameover |

**Kademeler (aralık — bölüm başına rng ile L seçilir):** Kolay **3-4** · Orta **4-5** · Zor **5-6** · **Uzman 7-8** halka. Halka harf sayısı yarıçapa göre: iç **6**, dışa doğru artar (L=8'de `…,46,52`). Kilit: Orta←Kolay, Zor←Orta, **Uzman←Zor** (o modda ≥1 bölüm); dev'de tümü açık. Uzman girişinde küçük ekran uyarısı gösterilir.

## 3. Bölüm Üretim Formülü

1. Kademe `L`; sözlükten **L harflik** kelime `W` seç (rng).
2. Her halka i: `slots[i] = floor(2π(r0+i)/0.95)` harf; `W[i]` rastgele `a_i` yuvasına yaz. `solution[i] = a_i`.
3. Dolgu harfleri: tüm sözlükten frekans ağırlıklı TR harf havuzu.
4. Başlangıç rotasyonları rastgele; çözümle aynı olursa bir halka kaydırılır (K7).
5. Sözlük: `@bulmacanya/shared#WORD_LIST` (Game7 ile ortak, 3–8 harf, tier + kategori).

## 4. Responsive Formülü

- `topGap = min(max(64, minDim·0.14), h·0.26)` — üstte hedef şeridi + açı belirteci için boşluk.
- `token = min(w − rightGap, h − topGap) / (2·(r0 + L − 0.5))`, `r0 = 1.00`; `rightGap = 34` yalnız L≥7'de (pencere şeridi), sığmazsa 0 (overlay)
- Halka yarıçapı `r_i = token·(r0 + i)`; merkez `(w/2, topGap + (h − topGap)/2)`; yazı `0.55·token`
- `token < 18 px` → oynanamaz. Web + mobil aynı formül; sürükleme fare/parmak ortak.

## 5. Grafikler

**Faz-1 vektör:** halka bantları, harf diskleri, merkez göbek/anahtar deliği ve okuma penceresi **Pixi Graphics**; harfler DOM overlay (keskin TR). AI skin (Faz-2): `token.png`, `core.png`, `ring.png`, `bg-0/1/2.png` — `_old` kuralı.

## 6. Puan / Bonus

- `levelScore(L, hamle, bonus) = max(100, L·120 − hamle·5 + bonus·30)`
- Bölüm +1 coin; bonus kelime yalnız skor (coin değil).

## 7. İpuçları (coin)

| Tip | Etki | Coin |
| :-- | :---- | :-- |
| `harf-goster` | Yanlış ilk halkayı çözüm konumuna getirir (bir harf açılır) | **1** |
| `kelime-goster` | Yalnız Bilmece: hedef kelimeyi açar | **2** |

Akış: `hintRequested → hintHost.grant → coinHintHost → spendCoins`; yetersiz bakiye → ipucu yok + mesaj. Modül maliyet bilmez (K10).

## 8. FR / AK

| FR | Kural | AK |
| :-- | :---- | :-- |
| FR-1.1 | `generatePuzzle` deterministik; L kademeye uygun; boşluksuz halka sayıları; hedef çözülebilir | AK-1 |
| FR-1.2 | `rotate` mod K; `windowWord` içten dışa | AK-2 |
| FR-2.1 | Anahtar/Turbo: pencere = hedef → zafer | AK-2 |
| FR-2.2 | Bilmece: geçerli + kategori uyumlu kelime → zafer; uymayan → feedback | AK-3 |
| FR-2.3 | Bonus: yalnız pencere kelimesi sözlükte, kelime başına bir kez +30 | AK-3 |
| FR-3.1 | Layout §4; `token<18 → valid=false` | AK-4 |
| FR-4.1 | Bölüm sonu `saveRequested {mode,tier,levelNo+1,coins:1}` + skor | AK-5 |
| FR-5.1 | Hub 3 mod × 3 kademe; Kolay→Orta→Zor kilidi; dev bypass | AK-6 |
| FR-5.2 | `cilingir.checkpoint/progress` + `creditCoins` | AK-5/AK-6 |
| FR-6.1 | Turbo 90 sn; süre 0 → gameover | AK-7 |
| FR-7.1 | E2E: 9 kombinasyon + sürükleme + ipucu + kilit | AK-8 |

1. **AK-1 — GIVEN** 3 kademe × 30 seed **WHEN** üretilir **THEN** L/K doğru, `solution` harfleri hedefi verir, başlangıç çözük değil.
2. **AK-2 — GIVEN** çözüm rotasyonları **WHEN** uygulanır **THEN** pencere = hedef (tam L hamlede e2e).
3. **AK-3 — GIVEN** Bilmece/ bonus **WHEN** pencerede geçerli kelime oluşur **THEN** kategori eşleşmesi kazanır; bonus kelimeler bir kez sayılır.
4. **AK-4 — GIVEN** 390×760 / 360×600 **WHEN** layout **THEN** halkalar viewport içinde, harf aralığı ≥ token.
5. **AK-5 — GIVEN** bölüm biter **WHEN** save **THEN** coin +1, checkpoint `levelNo+1`.
6. **AK-6 — GIVEN** ilerleme yok/var **WHEN** hub **THEN** Orta/Zor kilitli/açık; dev'de açık.
7. **AK-7 — GIVEN** Turbo **WHEN** 90 sn dolar **THEN** gameover; çözüm önce → zafer.
8. **AK-8 — GIVEN** `DD_E2E=1` **WHEN** 9 kombinasyon **THEN** victory + coin; sürükleme halkayı döndürür; ipucu coin düşer.

## 9. T Görevleri

- [x] T-1 `model/rings.ts` + testler (üretim, dönüş, doğrulama, bonus, ipucu)
- [x] T-2 `model/layout.ts` + testler (token/halka/hit-test)
- [x] T-3 `model/scoring.ts`
- [x] T-4 `model/hints.ts` (fiyatlar + harf uygulanabilirliği)
- [x] T-5 `ui/CilingirStage.tsx` (Graphics halkalar + DOM harf + sürükleme + ipucu popover)
- [x] T-6 `index.ts` CilingirModule (modlar/timer/zafer/save + `__cilingir`)
- [x] T-7 `cilingir-hub` (progress + UI + kilit) + katalog/i18n/App
- [x] T-8 sözlük `@bulmacanya/shared`'e taşındı (Game7 re-export korunur)
- [x] T-9 `e2e/cilingir.e2e.test.ts` (9 + sürükleme + ipucu + kilit = 12/12)
- [x] T-10 Kapı: `check` 7/7, games 246/62 skip, app 55, e2e 51/51, build yeşil; README 0.7

## 10. Kapsam Dışı

- Ses/müzik, günlük mod, AI token/core/bg skinleri (Faz-2), günlük ücretsiz ipucu kotası ve ödüllü reklam (host'a Faz-1).

---

## 11. UX Revizyonu — dönüş hissi + hedef yerleşimi (2026-11-29)

> Kaynak: kullanıcı geri bildirimi — "dönme hissi yok" ve "hedef kelime halkalarla çakışıyor".

| # | Karar | Gerekçe |
| :-- | :---- | :------ |
| K35 | Her halka ayrı `pixiContainer`; `useTick` ile render rotasyonu hedefe **yumuşak kayar** (0.28 lerp, `±K/2` en kısa yön) | Kilidi çevirme hissi; DOM'a taşımadan Pixi'de |
| K36 | ~~Dekoratif harf~~ — **kaldırıldı** (kullanıcı kararı, 2026-11-29) | Dönüş hissi animasyondan gelir; harf kalabalığı yok |
| K37 | Hedef/kategori **üst bantta** (`topGap` ile ayrılmış, her viewport); header chip'i kaldırıldı | Daire küçültülüp üstte boşluk ayrıldı — açı belirteci + hedef ikisi de görünür, çakışma yok |
| K38 | Sürüklenen halka bandı parlak/kalın; statik katman yeniden çizilir | Etkileşim geri bildirimi |

- Palet: pencereye gelen yuva altın disk + koyu harf; diğerleri koyu disk + açık harf.
- Stil nesneleri `useMemo` (font değişmedikçe kimlik sabit) → her snapshot'ta Text dokusu yeniden üretilmez.

| FR | Kural | AK |
| :-- | :---- | :-- |
| FR-11.1 | Dönüş animasyonu hedefe en kısa yönde yakınsar; sürükleme adımları anında hedefe yazılır | AK-11 |
| FR-11.2 | Dekoratif harf YOK; yalnız K gerçek harf halkayla döner | AK-11 |
| FR-11.3 | Hedef/kategori hiçbir viewport'ta halkayla/okla çakışmaz (üst bant) | AK-12 |

1. **AK-11 — GIVEN** halka döndürülür **WHEN** animasyon biter **THEN** pencere harfi hedef yuvadadır; dekoratif harfler halkayla gelir (gözle + e2e sürükleme).
2. **AK-12 — GIVEN** 390×760 / 800×400 **WHEN** oyun açılır **THEN** hedef üst bantta, açı oku ve halkalar çakışmadan görünür (gözle).

- [x] T-11 Pixi `useTick` rotasyon animasyonu + (kaldırılan dekoratif harfler) + hedef üst bandı (`topGap`) + aktif halka vurgusu; e2e 12/12 (pageerror temiz)

---

## 12. Revizyon — Tam dolu kadran + butonlar (2026-11-29)

> Kaynak: kullanıcı geri bildirimi — "halka tam dolu görünsün, açılar tutsun" + hassas döndürme butonları.

| # | Karar | Gerekçe |
| :-- | :---- | :------ |
| K39 | Halkalar **boşluksuz** doldurulur: `slots[i] = floor(2π(r0+i)/0.95)`, `r0=1.00`, harf boyutu sabit → `[6,13,19,26,33,39]` (Zor) | WordLock kadranı görünümü; dönüş akışı net |
| K40 | Okuma yalnız 12 yönü; bonus yalnız pencere kelimesinden (çapraz ışınlar kalktı) | Halka sayıları farklı → açılar hizalanmaz |
| K41 | Alt köşelerde **⟲ / ⟳** butonları + ortada **halka seçici çipler (1..L)**; seçili halka parlak bant | Hassas/erişilebilir döndürme |
| K42 | Sürükleme **mutlak açı** eşlemesi: tutulan harf parmağı izler (`rot = başlangıç − Δaçı/adım`) | Ters dönme hissi biter; %100 takip |
| K43 | Harf stilleri `useMemo` (font değişmedikçe kimlik sabit); pencere vurgusu stil değişimiyle | Text dokusu gereksiz yeniden üretilmez |
| K44 | Aktif olmayan harf diskleri **alpha 0.8**; pencere altın diski tam opak | Kalabalıkta halka vurgusu ve altın disk seçilir, harfler net |
| K45 | Animasyon **saf rAF + `rotation` prop** (Pixi ticker/ref yolu kaldırıldı); `RingContent` memo | Eski yol görsel dönüş üretmiyordu (butonsuz dönme bug'ı); prop yolu garanti |
| K46 | Merkez göbek `0.55 → 0.48 token`; iç halka `0.95 → 1.00 token` | İç halka harfleri göbeğe değmiyor |
| K47 | Çipler: portrede alt-orta, yatayda sol dikey sütun; çip boyu halka sayısına göre küçülür | Büyük ekranda halkayla çakışma yok; 8 halka sığar |

| FR | Kural | AK |
| :-- | :---- | :-- |
| FR-12.1 | Halka harf sayıları `ringSlots(i)` formülünden; boşluk bırakılmaz | AK-13 |
| FR-12.2 | Sürükleme mutlak açıyla; butonlar seçili halkayı ±1 döndürür | AK-13 |
| FR-12.4 | Dönüş animasyonu rAF + prop; ara kareler üretilir | AK-14 |
| FR-12.5 | Çipler portrede alt-orta / yatayda sol sütun; çakışma yok | AK-14 |
| FR-12.3 | Bonus pencereden; e2e çözümü halka bazlı `setRotation` ile | AK-13 |

1. **AK-13 — GIVEN** oyun açılır **WHEN** halkalar çizilir **THEN** her halka kendi sayısınca harfle dolu; buton + çipler çalışır; sürükleme parmağı izler (e2e 15/15 + gözle).
2. **AK-14 — GIVEN** buton/sürükleme **WHEN** dönüş başlar **THEN** `[data-anim-rot]` ara kare üretir (animasyon); çipler portrede alt-orta, yatayda sol sütun (e2e).

- [x] T-12 Tam dolu kadranlar + butonlar + mutlak sürükleme + rAF/prop animasyon + disk alpha 0.8 + çip yerleşimi; e2e **15/15** (animasyon + yerleşim testleri dahil)

---

## 13. Revizyon — Kademe aralıkları + Uzman + büyüteç (2026-11-29)

> Kaynak: kullanıcı önerisi — 3-4 / 4-5 / 5-6 / 7-8 aralıkları, Uzman uyarısı, 8 harf küçük ekran endişesi.

| # | Karar | Gerekçe |
| :-- | :---- | :------ |
| K51 | Kademe = **uzunluk aralığı**; `generatePuzzle` bölüm başına `L = min..max` seçer | Aynı kademede çeşitlilik; halka sayısı dinamik |
| K52 | **Uzman** kademesi (`7-8` harf); kilidi: o modda Zor'da ≥1 bölüm | Game7 K15 emsali; içerik derinliği |
| K53 | Uzman girişinde **onay uyarısı**: "7-8 harfli kelimeler küçük ekranlarda zor okunabilir" | Beklenti yönetimi; her girişte (nadir eylem) |
| K54 | **Büyüteç Faz-1:** L ≥ 7 iken okuma penceresindeki L harf üst şeritte **1.5× büyük** canlı gösterilir (`data-cilingir-window`) | Tam tahta zoom'u sürükleme ile çakışır; pencere büyütmesi en ucuz/etkili çözüm |
| K55 | Pinch-zoom/kaydırma Faz-2 (şimdilik yok) | Gesture çakışması + pan/clamp maliyeti; gözlem sonrası |

| FR | Kural | AK |
| :-- | :---- | :-- |
| FR-13.1 | Her bölümde `L ∈ [tier.min, tier.max]`; halka sayıları buna göre | AK-16 |
| FR-13.2 | Uzman kilidi Zor tamamlanınca; dev bypass açar | AK-16 |
| FR-13.3 | Uzman başlangıcında onay; "Vazgeç" oyunu başlatmaz | AK-17 |
| FR-13.4 | L ≥ 7'de büyük pencere şeridi görünür; L < 7'de yok | AK-17 |

1. **AK-16 — GIVEN** 3 mod × 4 kademe **WHEN** bölüm başlar **THEN** `L` aralıkta; çözüm çalışır; Uzman kilidi Zor'a bağlı (e2e).
2. **AK-17 — GIVEN** Uzman seçilir **WHEN** onay **THEN** Devam başlatır, Vazgeç başlatmaz; L≥7 şerit görünür (e2e).

- [x] T-13 Kademe aralıkları + Uzman + uyarı + pencere büyütme; e2e **19/19**

---

## 14. Revizyon — Küçük ekran çip/buton çakışması + şerit yeri (2026-11-29)

> Kaynak: 360px mobil sekmede 7-8 halkalı Uzman'da çip satırı ⟲/⟳ butonlarına değiyor; büyük ekranda pencere şeridi hedef kutusuna çarpıyor.

| # | Karar | Gerekçe |
| :-- | :---- | :------ |
| K56 | Seçici **eski yerinde**: portrede alt-orta (satır başına max 4, `flexWrap`, buton bölgeleri dışlanır); yatayda sol dikey sütun | Butonlarla kesişme yok; kullanıcı kararı |
| K57 | Pencere şeridi (L≥7): **büyük ekranda sağda dikey bindirme** (sol seçiciyle aynı Y ekseni); **küçük ekranda üstte, Hedef banner'ının en az 16px altında yatay** (halkaya değmez), halka seçici altta — şerit ve seçici X'te ortalı. **Halkalar küçültülmez** | | Tek ekran dili: büyük=yan raylar, küçük=alt blok; çakışma yok |

| FR | Kural | AK |
| :-- | :---- | :-- |
| FR-14.1 | Çip konteyneri ile ⟲/⟳ kutuları hiçbir viewport'ta kesişmez | AK-18 |
| FR-14.2 | L≥7 şerit sağda dikey (h>w), hedef banner'ıyla kesişmez | AK-18 |

1. **AK-18 — GIVEN** 360×640 / 1280×720 **WHEN** Uzman oyunu açılır **THEN** çip/buton ve şerit/banner kutuları ayrık (e2e bounding-box testleri).

- [x] T-14 Çip wrap (eski yer) + pencere şeridi: büyük ekran sağda dikey, küçük ekran banner altında yatay (overlay, halka küçültme yok); e2e **22/22**
