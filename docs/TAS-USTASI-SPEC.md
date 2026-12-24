---
status: active
space: games
tags: [oyun, tas-ustasi, hesaplama, dusuk-profil, fusion, spec]
review_date: 2026-12-23
---

# TAŞUSTASI — SPEC

> **İş akışı aşaması:** 1/5 — SPEC (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** ✅ Approved (2026-12-23) + **Revizyon K15** + **K16–K20** + **K21** + **K22** + **K23** + **K24** + **K25** + **Revizyon K26** + **Revizyon K27 (Aç Taş Gezgin Bulmaca: komşu yeme + tam hedef + tuzak — 2026-12-23 onaylı — yürürlükteki tasarım)** — geliştirme sürüyor.
> **Karar tarihi:** 2026-12-23 (plan görüşmesi: isim, pip temsili, füzyon/yeme, mod seti, yeme yerleşimi onaylandı).
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [DESIGN-LANGUAGE](DESIGN-LANGUAGE.md), [SKILL-SISTEMI-SPEC](SKILL-SISTEMI-SPEC.md), [README §2 / §4 / §7](../README.md), [AGENTS-GAMES.md](../AGENTS-GAMES.md)
> **Kardeş paket:** `DENKLEM-KURDU-SPEC.md` (orta profil, ayrı SPEC — bu paketten sonra).

## 0. REVİZYON K16–K20 — YÜRÜRLÜKTEKİ TASARIM (Denktaş, 2026-12-23)

> Bu revizyon K1–K15'in mod yapısını (Ustalık Yolu / Günlük Bahçe) **yürürlükten kaldırır**; aşağıdaki kararlar ve bu bölümdeki kurallar esastır. Diğer bölümlerdeki çelişen Ustalık/Günlük ifadeleri yok sayılır.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K16 | **İsim Denktaş** (görünen ad; modül ID `tas-ustasi` sabit — SözKilit/`cilingir` emsali). Mod seti: **İşlem Zinciri (`zincir`) · Kırık Taş (`kirik-tas`) · Aç Taş (`ac-tas`)**; 3 mod × 3 kademe. Eski Ustalık Yolu/Günlük kalkar (yayınlanmamış, migrasyon yok). Skill tag: **hesaplama 1.0 + zeka 0.5** | `catalog`, hub, i18n |
| K17 | **İşlem Zinciri:** sayı/operatör dizisinde **komşu iki sayı arasındaki operatörle çökertme** (sonuç ilk seçilen hücreye; ikinci hücre kalkar/boşalır). Zor'da `−` büyük−küçük (sıra serbest). **Tıklama sınırı = par + 2**; her çökertme 1 tık, **geri al** 1 tık. **Yıldız:** par → 3★, par+1 → 2★, par+2 → 1★; bütçe bitince çözülmediyse kayıp. **Topoloji merdiveni:** Kolay **düz hat** (4 sayı, 3 op; en az 1 `−`) · Orta **çapraz** (kilit taşı merkez + 4 kol; her kol merkezle kendi operatörüyle çöker; tek hedef = merkez son değeri; par = 4) · Zor **3×3 ızgara** (her komşu kenarda op; satır ve sütun uçlarında hedefler; satır/sütun tek hücreye inip hedefe eşitse kilitlenir; tüm satır+sütunlar kilitlenince zafer; par = 6). Üretim **tersine kurulum** (tanık = çökertme sırası) + doğrulayıcı solver | `model/zincir.ts` |
| K18 | **Kırık Taş:** tek yatay zincir **soldan sağa** değerlendirilir (hedef = doğru sonuç, ekranda canlı sonuç); 1–3 operatör "kırık" (Kolay 4 sayı/1 kırık · Orta 5/2 · Zor 6/3). Operatöre dokun **+↔−** (1 tık). **par = BFS ile min çevirme**; sınır = par+2; yıldız aynı; sonuç hedefe eşit olunca zafer, bütçe bitince kayıp | `model/kirik.ts` |
| K19 | **Aç Taş aşamalı hedef zinciri:** Kolay `[10,15]` · Orta `[10,15,20]` · Zor `[10,15,20,30]`; aç taş değeri taşınır, reçete her beslemede yenilenir, yanlış −%25 açlık (0 = kayıp), son aşamaya ulaşınca zafer; Zor'da `−` reçeteleri (diğer kademeler yalnız `+`); skor +10/besleme + floor(açlık/5) bonus; yıldız kalan açlığa göre. | `model/ac-tas.ts` |
| K20 | **Tek ipucu türü `"ipucu"` (1 coin):** Zincir'de solver'ın önerdiği geçerli çökertme çifti parlar (çıkmaz durumda `hintAvailable=false`); Kırık Taş'ta min çevirme kümesinden bir operatör; Aç Taş'ta reçete çifti. 1.5 sn parlama, adım başına 1 hak. | `model/hints.ts`, solver |

**K17–K20 yaşam döngüsü / hata durumları:**

| Durum | Davranış |
| :---- | :------- |
| Zincir tıklama sınırı bitti, çözülmedi | `phase=gameover` |
| Zincir çıkmaz (çözüm yolu kalmadı) | Kayıp değil; geri al mümkün, bütçe bitince kayıp; ipucu unavailable |
| Kırık Taş'ta sonuç hedefe eşit | Anında `victory` |
| Aç Taş ara aşama hedefi aşılırsa | Sonraki aşamaya geçilir; birden çok aşama aşıldıysa ilk karşılanmamış aşamaya atlanır |
| Yanlış seçim (Aç Taş reçete dışı / Kırık Taş'ta sonuç değişmedi?) | Aç Taş: açlık −%25 + sallanma; Kırık Taş: her çevirme tık yakar |

**K17–K20 kabul senaryoları (GWT):**

1. **AK-16.1 — GIVEN** hub **WHEN** açılır **THEN** "Denktaş" başlığı + 3 mod (İşlem Zinciri, Kırık Taş, Aç Taş) görünür; kart tag'leri Hesaplama, Zeka.
2. **AK-17.1 — GIVEN** Zincir Kolay 4 sayılık hat **WHEN** komşu iki sayı operatörle çökertilir **THEN** sonuç ilk hücreye yazılır, dizi 1 sayı kısalır, tık +1.
3. **AK-17.2 — GIVEN** Zincir Kolay hedefe ulaşan tanık sırası **WHEN** uygulanır **THEN** `phase=victory`, 3 yıldız, sonuç hedefe eşit.
4. **AK-17.3 — GIVEN** Zincir'de yanlış çökertme **WHEN** geri al **THEN** önceki dizi geri gelir, tık +1; bütçe = par+2.
5. **AK-17.4 — GIVEN** çapraz (Orta) **WHEN** 4 kol merkeze doğru sırayla çökertilir **THEN** merkez değeri hedefe eşitse zafer; 4 parcadan farklı sıra farklı sonuç verir.
6. **AK-17.5 — GIVEN** 3×3 ızgara (Zor) **WHEN** tanık çökertme sırası uygulanır **THEN** tüm satır ve sütunlar kilitlenir, zafer, 3 yıldız.
7. **AK-18.1 — GIVEN** Kırık Taş kırık operatör kümesi **WHEN** hepsi çevrilir **THEN** canlı sonuç hedefe eşit olur, zafer; par = BFS min çevirme.
8. **AK-18.2 — GIVEN** Kırık Taş **WHEN** par+3. çevirme yapılır ve sonuç hedef değilse **THEN** kayıp.
9. **AK-19.1 — GIVEN** Aç Taş Kolay aşamalar [10,15] **WHEN** aç taş 10'a ulaşır **THEN** aşama 2/2'ye geçer (zafer değil); 15'e ulaşınca zafer.
10. **AK-20.1 — GIVEN** herhangi bir Zincir/Kırık Taş durumu **WHEN** ipucu istenir (1 coin) **THEN** önerilen hamle/operatör çözüm yolundadır ve aynı adımda ikinci istek reddedilir.
11. **AK-16.2 — GIVEN** 3 mod × 3 kademe **WHEN** solver tanık hamleleri uygulanır **THEN** her tohumda zafer (çözülebilirlik kanıtı).

## 0.1 REVİZYON K21 — İŞLEM ZİNCİRİ MATRİS LABİRENTİ + KIRIK TAŞ UX (2026-12-23)

> K17'nin çökertme mekaniği **yürürlükten kalkmıştır**. İşlem Zinciri artık hedef sayıya matriste rota izleyerek ulaşma oyunudur; Kırık Taş kavramı aynıdır, anlatım/ders güçlendirilir.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K21 | **İşlem Zinciri = Matris Labirenti:** dama deseni (sayı/operatör dönüşümlü) ızgara; üstte **HEDEF** sayı. Bir sayıya dokunarak başla (akümülatör = sayı), komşu operatöre, sonra komşu sayıya dokun; işlem uygulanır (canlı akümülatör), **akümülatör === HEDEF** olunca zafer. Geçilen hücre tekrar kullanılamaz; her hücre dokunuşu 1 tık; **geri al** 1 tık; `par` = en kısa çözüm yolu (solver iterative deepening), sınır `par+2`, yıldız par/par+1/par+2. Kademe: **Kolay 3×3** (5 sayı, tanık rota 3 sayı/2 op, 1 `−`) · **Orta 3×3** (tanık rota 4 sayı/3 op, 2 `−`) · **Zor 4×4** (8 sayı, tanık rota 5 sayı/4 op, 2 `−`, çeldiriciler). Üretim: hedeften geriye tanık rota (rastgele basit yol + ters işlem) + kalan hücreler çeldirici. İpucu `hintPath` = mevcut durumdan en kısa çözümün sıradaki hücreleri | `model/zincir.ts`, `TasUstasiStage` |
| K21.2 | **Kırık Taş UX:** üstte net yönerge ("Kırık işaretleri düzelt: + ↔ − · sonucu hedefe eşitle"), operatör butonlarında dokunma parıltısı, canlı sonuç/hedef paneli (eşit olunca yeşil), moda özel mini ders. Kavram aynı (K18) | `TasUstasiStage`, CSS |
| K21.3 | **Moda özel mini ders:** ilk açılışta her mod için 2 adımlık `TutorialModal` (`tas-ustasi.tutorial.<mode>` bayrağı); hub "Nasıl Oynanır?" ilgili modun dersini açar; eski genel `tutorialDone` kalkar | hub `progress.ts`, `strings.ts` |

**K21 GWT:**

1. **AK-21.1 — GIVEN** Zincir Kolay 3×3 **WHEN** oyun başlar **THEN** 5 sayı + 4 operatör hücresi dama deseninde, `par` = solver'ın en kısa çözümü, sınır `par+2`.
2. **AK-21.2 — GIVEN** Zincir **WHEN** sayı → komşu operatör → komşu sayı dizisi **THEN** akümülatör işlemle güncellenir, tık +1; komşu olmayan ya da ziyaret edilmiş hücre yok sayılır.
3. **AK-21.3 — GIVEN** solver'ın `hintPath` dizisi **WHEN** sırayla dokunulur **THEN** akümülatör hedefe eşit olur, zafer, kullanılan tık ≤ sınır.
4. **AK-21.4 — GIVEN** yanlış rota **WHEN** geri al **THEN** son hücre geri gelir, tık +1; bütçe bitince çözülmediyse kayıp.
5. **AK-21.5 — GIVEN** 3 kademe × 20 tohum **WHEN** solver `hintPath` dizileri uygulanır **THEN** hepsi zaferle biter (çözülebilirlik kanıtı).
6. **AK-21.6 — GIVEN** her mod ilk kez açılır **WHEN** ders kapatılır **THEN** `tas-ustasi.tutorial.<mode>` = 1 yazılır; diğer modun dersi hâlâ açılır.

## 0.2 REVİZYON K22 — 5×5 SABİT MATRİS + YÖN PROFİLİ (2026-12-23)

> K21'in matris labirenti korunur; matris boyutu ve kademe ekseni değişir: **tüm kademeler aynı 5×5 dama matrisi (13 sayı + 12 operatör)**; zorluk matris boyutundan değil, **çözüm yolunun yön profili** ve oyunda izin verilen dönüş sayısından gelir.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K22.1 | **Sabit 5×5 matris (tüm kademeler)**; ızgara canvas'ı doldurur (masaüstü 88px, mobil 52px taş). Kademe yön profili: **Kolay = tek hat (0 dönüş, oyunda dönüş yok sayılır)** · **Orta = tek hat + çapraz (en fazla 1 dönüş)** · **Zor = matris (serbest, tanık rota ≥2 dönüş)**. Tanık rotalar kademe profiline göre üretilir (Kolay düz çizgi 3 sayı, Orta L 5 sayı, Zor çok dönüşlü 6 sayı). | `ZINCIR_RULES`, `randomWitnessPath`, `selectZincir` dönüş kontrolü, solver `maxTurns` |
| K22.2 | **Bütçe `par + 3`** (Zincir ve Kırık Taş); yıldız eşikleri aynı (par→3★, par+1→2★, par+2+→1★) | `clickLimit = par + 3` |
| K22.3 | **Çıkmaz uyarısı:** oyuncunun bulunduğu durumdan kalan bütçeyle çözüm kalmadıysa (solver null / min çevirme > kalan tık) snapshot `deadEnd=true`; UI "Çıkmaz yol — Geri Al ile düzelt" (geri al yoksa "Yeniden dene") rozeti gösterir + Geri Al butonu vurgulanır | `deadEnd`, `.tas-deadend` |
| K22.4 | **Restart = yeni tahta:** "Yeniden" aynı bölüm/kademede yeni tohum üretir (`attempt` sayacı); `nextLevel` yeni bölüm + sayaç sıfır | `TasUstasiModule.restart` |
| K22.5 | **Fuzz doğrulama:** 200 tohum × 3 kademe; rastgele oyuncu dokunuşlarından sonra ya ipucu yolu çözüme götürür ya da `deadEnd` doğru raporlanır | `playability.test.ts` |

**K22 GWT:**

1. **AK-22.1 — GIVEN** her kademe **WHEN** oyun başlar **THEN** 5×5 matris (13 sayı + 12 operatör), `clickLimit = par + 3`.
2. **AK-22.2 — GIVEN** Kolay **WHEN** oyuncu rota yönünü değiştirmeye çalışır **THEN** dokunuş yok sayılır (tık artmaz); **GIVEN** Orta **WHEN** ikinci kez dönülür **THEN** yok sayılır.
3. **AK-22.3 — GIVEN** her kademe 20 tohum **WHEN** çözüm incelenir **THEN** Kolay çözümü 0 dönüş, Orta ≤1 dönüş, Zor tanık profili ≥2 dönüşlü çözüm mevcut.
4. **AK-22.4 — GIVEN** çözümsüz kalan oyuncu durumu **WHEN** snapshot alınır **THEN** `deadEnd=true`, `hintAvailable=false`; UI rozeti görünür.
5. **AK-22.5 — GIVEN** "Yeniden" **WHEN** basılır **THEN** aynı mod/kademede farklı tohumdan yeni tahta üretilir.
6. **AK-22.6 — GIVEN** 200 tohum × 3 kademe rastgele oyun **WHEN** çıkmaz/ipucu kontrol edilir **THEN** tüm durumlarda ipucu çözüme götürür ya da deadEnd doğrudur.

## 0.3 REVİZYON K23 — 6×6 KARE MATRİS + İŞARETLİ ÇIKARMA (2026-12-23)

> K22'nin 5×5 matrisi yerine **6×6 kare dama matrisi**; İşlem Zinciri'nde çıkarma **işaretli** (tıklama sırasına bağlı). Kırık Taş (`|a−b|`) ve Aç Taş (aç taş yiyen) değişmez.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K23.1 | **6×6 kare matris (tüm kademeler):** 18 sayı + 18 operatör; **her satır ve her sütunda tam 3 sayı** — herhangi bir satır/sütun tek hat olarak kullanılabilir. Masaüstü ~78px taş, mobil 48px. | `ZINCIR_RULES.size = 6`, CSS `.tas-maze` |
| K23.2 | **İşaretli çıkarma (yalnız İşlem Zinciri):** rota sırasıyla `akümülatör − sayı`; `3 − 6 = −3`, `6 − 3 = +3`. Negatif ara değerler serbest; hedef pozitif (min hedef 10+). Tersine üretimde çıkarmanın tersi `hedef + v` (değişmez); solver budaması (çıkarma toplamı büyütmez) geçerli. Kırık Taş ve Aç Taş kuralları aynen kalır. | `applyOp` (signed), `zincir.test.ts` |

**K23 GWT:**

1. **AK-23.1 — GIVEN** her kademe **WHEN** oyun başlar **THEN** 6×6 dama (18 sayı + 18 operatör); her satır/sütunda tam 3 sayı.
2. **AK-23.2 — GIVEN** İşlem Zinciri'nde rota `4 −, 2` **WHEN** sırayla tıklanır **THEN** sonuç 2; **WHEN** ters sıra `2 −, 4` **THEN** sonuç −2 (zafer değil); ardından `+ 6` → 4.
3. **AK-23.3 — GIVEN** 200 tohum × 3 kademe **WHEN** solver/ipucu yolları uygulanır **THEN** hepsi hedefe ulaşır (işaretli aritmetikle çözülebilirlik korunur).

## 0.4 REVİZYON K24 — TEK MATRİS MANTIĞI + BOYUT/TIKLAMA MERDİVENİ (2026-12-23)

> K22'nin yön profili (tek hat/çapraz/dönüş sınırı) **yürürlükten kalkmıştır**. Her kademede tek mantık: sayı → komşu operatör → komşu sayı; dönüş serbest; hedefe ulaşınca dur. Zorluk = **matris boyutu (birincil) + tıklama payı (ikincil)** — muadil Math Maze türünün (Just Maths, CalcQuest) doğruladığı çizgi.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K24.1 | **Kademe merdiveni:** Kolay **3×3** (tanık 3 sayı, hedef 8–14, pay `par+4`) · Orta **4×4** (5 sayı, hedef 14–24, pay `par+2`) · Zor **6×6** (6 sayı, hedef 28–36, pay `par+1`). Dönüş sınırı yok (`maxTurns` kalkar); işaretli çıkarma (K23) korunur. Taş boyutu matrise göre ölçeklenir (masaüstü 116/96/78px; mobil 90/68/44px) | `ZINCIR_RULES`, `randomWitnessPath`, `solveMaze`, CSS `.tas-maze--cN` |
| K24.2 | **Bütçe `par + clickMargin`**; yıldız par→3★, par+1→2★, par+2+→1★ (margin 4/2/1). Dead-end, geri alma, hint, restart-yeni-tahta, fuzz aynen | `clickLimit` |

**K24 GWT:**

1. **AK-24.1 — GIVEN** kademe **WHEN** oyun başlar **THEN** Kolay 3×3 (5 sayı/4 op), Orta 4×4 (8/8), Zor 6×6 (18/18, her satır/sütunda 3 sayı); `clickLimit = par + 4/2/1`.
2. **AK-24.2 — GIVEN** her kademe **WHEN** oyuncu dönüşlü rota izler **THEN** dokunuşlar kabul edilir (tek matris mantığı; yön profili yok).
3. **AK-24.3 — GIVEN** 3 kademe × 20 tohum + 200×3 fuzz **WHEN** solver/ipucu yolları uygulanır **THEN** hepsi hedefe ulaşır (`phase=victory`).

## 0.5 REVİZYON K25 — KIRIK TABLET (DAMA + PAYLAŞIMLI İŞARET) + STEP HESABI (2026-12-23)

> Kırık Taş'ın tek yatay zinciri kalkar: mod artık **dama matrisi** (İşlem Zinciri ile aynı dil). Her satır ve her sütun bir zincirdir; hedefler satır/sütun **ucunda** yazar. Bir işaret hücresi hem satırının hem (varsa) sütununun zincirindedir → **tek çevirme iki sonucu birden değiştirir**. Tüm satır ve sütunlar hedefe eşitlenince zafer.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K25.1 | **Dama matrisi:** sayı (çift parite) + işaret (tek parite); satır soldan sağa, sütun yukarıdan aşağıya `|a−b|` ile değerlendirilir (K23: işaretli çıkarma yalnız Zincir'de). Kademe = boyut: **Kolay 5×5 · Orta 6×6 · Zor 7×7**. 6×6'nın 2 ölü köşe işareti `(0,5)` ve `(5,0)` gri sabit taştır (dokunuş yok sayılır, tık yakmaz) | `KIRIK_RULES.size`, `buildGeom`, `deadCells` |
| K25.2 | **Hedef uçları rastgele:** her satırın hedefi sol/sağ, her sütunun hedefi üst/alt uçtan tohumla bağımsız rastgele seçilir (çeşitlilik); eşitlenen zincirin hedef chip'i yeşil yanar. Üst istatistik `Hedef` = eşitlenen/toplam zincir | `rowSide`/`colSide`, `.tas-side` |
| K25.3 | **Bütçe `par + pay`:** pay 4/2/1 (par BFS ile kesin minimum; `broken` 2/3/4, `minPar` 2/2/3). Çevirme 1 tık, geri alma 1 tık; çıkmaz = kalan tıkla BFS çözümü yok (`deadEnd`) + Geri Al vurgusu; ipucu = en kısa yoldaki ilk işaret hücresi; Yeniden = yeni tahta (tohum) | `solveGrid` (BFS), `analyzeState`, `KirikSnapshot` |
| K25.4 | **Step hesabı (TetroVizyon deseni) — tüm Denktaş modlarında:** saf `calculateTasLayout({width,height,cols,rows,gutters})` → `step`, `gap`, `pad`, `gutter`; stage `ResizeObserver` ile ölçer, CSS değişkenlerine yazar. Sabit piksel/breakpoint yok; `step < 28` → `valid=false` (çizilmez). Kırık Tablet'te 4 yan guter `0.62 × step` (min 22px). Küçük taşta (<48px) pip gizlenir, rakam ortada büyür | `model/layout.ts`, `useTasStep`, `.tas-boardwrap` |

**K25 GWT:**

1. **AK-25.1 — GIVEN** kademe **WHEN** Kırık Taş başlar **THEN** Kolay 5×5 (13 sayı/12 işaret, ölü 0) · Orta 6×6 (18/18, ölü 2) · Zor 7×7 (25/24, ölü 0); tüm hedef ve sonuçlar tanımlı; hedefler > 0.
2. **AK-25.2 — GIVEN** hedef uçları **WHEN** 30 tohum üretilir **THEN** satırlarda sol ve sağ, sütunlarda üst ve alt uçların ikisi de görülür; aynı tohum aynı uçları verir.
3. **AK-25.3 — GIVEN** paylaşımlı işaret **WHEN** çevrilir **THEN** hem bir satır hem bir sütun sonucu değişir; sadece bir tık yakar.
4. **AK-25.4 — GIVEN** oyun **WHEN** ipucu çevrimi izlenir **THEN** `par` tıkta tüm satır ve sütunlar hedefe eşitlenir (zafer, 3★).
5. **AK-25.5 — GIVEN** bütçe tükenir / kalan tıkla çözüm yok **WHEN** durum incelenir **THEN** kayıp (`gameover`) veya `deadEnd=true` + `hintAvailable=false`; "Yeniden" yeni tahta üretir.
6. **AK-25.6 — GIVEN** 200 tohum × 3 kademe rastgele çevirme **WHEN** ipucu/çıkmaz kontrol edilir **THEN** ipucu çözüme götürür ya da `deadEnd` doğrudur (fuzz).
7. **AK-25.7 — GIVEN** herhangi bir Denktaş modu **WHEN** ekran ölçülür **THEN** `calculateTasLayout` step'i 360px'lik kutuda 7×7 ve 6×6 için taşmadan sığar (valid, step ≥ 28); masaüstünde `maxStep=112`; sıfır/aşırı küçük kutu `valid=false`.

## 0.6 REVİZYON K26 — TEK YÖN HEDEF UÇLARI + TAMAMLANMIŞLIK VURGUSU (2026-12-23)

> K25'in rastgele uç yerleşimi sadeleşir: her oyunda tüm satır hedefleri aynı yanda, tüm sütun hedefleri aynı uçta (yön oyun başına tohumla random seçilir). Tamamlanan zincir görsel olarak anında ayrılır.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K26.1 | **Uçlar oyun başına tek yön:** tüm satır hedefleri sol ya da sağ; tüm sütun hedefleri üst ya da alt (tohumla rastgele, oyun içinde uniform). Izgara yerleşimi 1 yatay + 1 dikey guter kullanır → taşlar büyür (mobil 7×7: ~38px → **42px**) | `rowSide`/`colSide` uniform, `calculateTasLayout` tek guter/eksen, grid template dinamik |
| K26.2 | **Tamamlanmışlık vurgusu:** eşitlenen hedef chip'i **dolgun yeşil** (koyu metin + yeşil glow, hafif büyür); yapılmamış chip sönük koyu-amber. "Hedef x/y" sayacı aynen | `.tas-side` / `.tas-side.is-hit` |
| K26.3 | **Kilit YOK (bilinçli):** hedef eşitliği canlıdır; tamamlanan satır/sütunun zincirindeki bir işaret çevrilirse sonuç değişir ve satır bozulabilir. Paylaşımlı işaret yüzünden sütunu düzeltmek için tamamlanmış satırı geçici bozmak gerekebilir; her çevirmede tüm satır/sütun sonuçları yeniden hesaplanır | `flipKirik` (canlı sonuçlar) |

**K26 GWT:**

1. **AK-26.1 — GIVEN** herhangi bir Kırık Tablet oyunu **WHEN** başlar **THEN** `rowSide` tüm satırlar için aynı (left|right), `colSide` tüm sütunlar için aynı (top|bottom); 30 tohumda her iki yön de görülür.
2. **AK-26.2 — GIVEN** hedefe eşitlenen zincir **WHEN** render edilir **THEN** hedef chip'i `is-hit` (dolgun yeşil) olur; eşitlik bozulunca eski hâline döner.
3. **AK-26.3 — GIVEN** 7×7 duvar (336×560 kutu) **WHEN** step hesaplanır **THEN** tek guterli düzenle `2·pad + gutter + 7·step + 7·gap ≤ 336` ve `step ≥ 28`.

## 0.7 REVİZYON K27 — AÇ TAŞ GEZGİN BULMACA (KOMŞU YEME + TAM HEDEF + TUZAK) (2026-12-23)

> K19'un reçeteli (`af ± x = N`) Aç Taş'ı **yürürlükten kalkmıştır**: reçete tahtadaki bir taştan üretildiği için tek doğru cevap vardı (saklı nesne arama). Aç Taş artık **gezgin bulmaca**: aç taş tahtada komşu taşları yiyerek dolaşır, aşama hedeflerine **tam eşit** inmek zorundadır; tuzak taşlar sayıyı azaltır. **Hedef kitle ilkesi (7–70 yaş):** kural tek cümle, karar vermek planlama gerektirir; 7 yaş zorlanabilir, yetişkin sıkılmaz.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K27.1 | **Komşu yeme + yerine geçme:** aç taş yalnız 4 yönlü komşu taşı yiyebilir (yenilebilirler işaretli); taşa dokunuş = yeme (seçim adımı yok). Yenen taşın hücresine aç taş taşınır, eski hücreye torbadan yeni taş (rastgele 1..maxValue, tuzaksız) dolar. Komşu olmayan taşa/aç taşın kendisine dokunuş yok sayılır (ceza yok) | `selectAcTas`, `reachableAcTas`, `.tas-stone.is-reachable` |
| K27.2 | **Tam hedef (exact landing):** aşama ancak `af === stages[stage]` olunca ilerler (sırayla; aşma aşamayı tamamlamaz). Normal yeme `af + v`; aşma serbesttir ama düzeltmek için tuzak/geri al gerekir. Son aşamaya tam eşitlik = zafer; skor/yıldız K19 aynen (+10/yeme, bonus floor(açlık/5), yıldız kalan açlığa göre) | `selectAcTas` aşama döngüsü |
| K27.3 | **Tuzak taşlar:** `stone.trap`; `AC_TAS_RULES.traps` = Kolay 1 · Orta 2 · Zor 3 (üretimde yerleştirilir, yenilince yenisi gelmez). Tuzak yeme `af − v` yapar + açlık −25; `af − v < 1` ise yeme reddedilir (ceza yok). Görsel: `is-trap` + "−" rozeti. Zor'un `hungrySubChance` reçeteleri kalkar | `tiers.ts`, `StoneTile.is-trap` |
| K27.4 | **Geri Al (açlık −25):** son başarılı yeme öncesi duruma döner (tahta/konum/af/aşama/skor); **açlık geri gelmez** ve geri almanın kendisi −25 açlık yakar (0 = kayıp). `canUndo` = geçmiş var ve oyun sürüyor. Yeniden = yeni tahta aynen | `undoAcTas`, history |
| K27.5 | **Tersine tanık rota (deterministik):** her aşama aralığı 1–2 parçaya bölünür (parça ≤ maxValue), parçalar tahtada kendini tekrar etmeyen komşu yürüyüşe yerleştirilir; kalan hücreler çeldirici + tuzak. İpucu = tanık rotanın sıradaki taşı (yalnız tanık üzerindeyken; sapınca `hintAvailable=false`). Aç Taş'a `undo` eklenir | `buildWitness`, `acTasHintIndex`, `undo` |
| K27.6 | **Koyu arka plan kalkar:** GameScreen tuvali tema arka planına (`var(--bc-color-background)`) oturur; Aç Taş tahta paneli (`.tas-board`) da arka plan/çerçeve/gölgesiz ızgaradır (Zincir/Kırık ile aynı dil). Sahne metni tema token'ı kullanır | `BG`, CSS `.tas-board`, `.tas-hud__hint` |

**K27 GWT:**

1. **AK-27.1 — GIVEN** Aç Taş Kolay başlar **WHEN** aç taşın komşu olmayan taşına dokunulur **THEN** durum değişmez (ceza yok); **WHEN** komşusuna dokunulur **THEN** yeme uygulanır, aç taş o hücreye taşınır, eski hücreye tuzaksız yeni taş dolar.
2. **AK-27.2 — GIVEN** aşama hedefi 10 ve `af=7` **WHEN** komşu 3 yenilir **THEN** `af=10`, aşama ilerler; **GIVEN** `af=7` iken komşu 5 yenilirse (`af=12`) **THEN** aşama ilerlemez (tam eşitlik şart).
3. **AK-27.3 — GIVEN** tuzak taş 2, `af=12` **WHEN** yenilir **THEN** `af=10`, açlık −25; **GIVEN** `af=1` **WHEN** tuzak 2 yenilmek istenir **THEN** reddedilir (ceza yok).
4. **AK-27.4 — GIVEN** son aşamaya tam inilir **WHEN** yenilir **THEN** `phase=victory`, bonus + yıldız kalan açlığa göre; **GIVEN** açlık 0 **WHEN** tuzak yenir/geri alınır **THEN** `phase=gameover`.
5. **AK-27.5 — GIVEN** 3 kademe × 20 tohum **WHEN** tanık rota ipucu sırayla uygulanır **THEN** hepsi zafer (tuzak yemeden, açlık 100, 3★); üretimde tuzak sayısı 1/2/3, tanık hücreler tuzaksız.
6. **AK-27.6 — GIVEN** yeme sonrası **WHEN** geri al **THEN** tahta/konum/af/aşama/skor geri gelir, açlık −25 kalır; ipucu tanık dışında `hintAvailable=false`; tanık üzerinde `hintIndex` komşudur.
7. **AK-27.7 — GIVEN** 200 tohum × 3 kademe rastgele oyun (komşu yeme/tuzak/geri al karışık) **WHEN** durumlar incelenir **THEN** değişmezler tutarlıdır (tek aç taş, tahta dolu, açlık 25'in katı, `hintIndex` ya null ya komşu) ve oyun yalnız `victory`/`gameover`/sınırlı adım `playing` ile sonlanır (kilitlenme yok).

## 1. Amaç ve Bağlam

### 1.1 Oyun Kimliği

**TaşUstası** (modül ID: `tas-ustasi`) — **düşük profilli hesaplama oyunu**. Tahtadaki sayı taşları (nokta/pip temsili) üstteki reçeteyi tutacak şekilde ikişer birleştirilir: **füzyon** (toplama: `3 + 4 → 7`) ve Zor'da **yeme** (çıkarma: büyük taş küçüğü yer: `7 − 4 → 3`). Amaç, hesaplama skill'inin ilk kaynak oyununu vermek ve 7–70 yaş / ilkokul mezunu oyuncunun biraz düşünerek ama zorlanmadan oynayacağı bir oturum sunmak.

- **Tür:** Sıra tabanlı bulmaca / birleştirme (hesaplama ağırlıklı)
- **Hedef kitle:** 7–70 yaş, ilkokul eğitimini tamamlamış; büyük okunaklı taşlar, tek kural
- **Oturum:** 1–3 dk mod başına; bölüm ~30–60 sn
- **Kontroller:** Yalnız **dokunma** — taşa dokun (seç), ikinci taşa dokun (birleştir). Sürükleme YOK, süre baskısı ilk iki modda YOK.
- **Ton:** Sıcak, bahçe/atölye hissi; yuvarlak taşlar, nokta desenleri, yumuşak parlama; abartılı efekt yok.
- **Skill bağlantısı (SKILL-SISTEMI K2/K3):** katalogda `skills: [{ hesaplama: 1.0 }, { dikkat: 0.5 }]` — `hesaplama` skill'inin ilk oyunu; `SKILL_REWARDS` dokunulmaz (ödül oyunu DEĞİL).

### 1.2 Kapsam

| Katman | Dahil | Hariç |
| :----- | :---- | :---- |
| Oyun modülü | Reçeteli füzyon/yeme motoru, pip'li taş tahtası, 3 mod × 3 kademe, skor, yıldız, açlık göstergesi, ipucu (1 çeşit), ilk ders (`TutorialModal`) | Süreli mod (Zamana Karşı yok), çarpma/bölme, 2 oyunculu, ses motoru (yalnız `soundEnabled` bayrağı taşınır) |
| UI | `GameScreen` kabuğu + DOM tahta (erişilebilir butonlar), `HintSheet`, `LevelEndModal`, `TutorialModal`, pip/onluk taş görselleri (CSS/SVG) | Pixi canvas (tahta DOM — K2), yeni PNG asset seti |
| Entegrasyon | `IGameModule` (`saveRequested`), lazy kayıt, Home kartı + hub (`tas-ustasi-hub`), checkpoint/progress/daily/tutorialDone, coin (`levelCoinReward` + günlük `DAILY_COIN_REWARD`), `skillGains("tas-ustasi", tier)` | Backend/sync, liderlik tablosu, yeni ödül oyunu eşlemesi |
| Katalog/i18n | `GAME_CATALOG` girdisi + skills, yeni `merge` ikonu, hub/mod/kademe metinleri TR/EN/RU | Oyun içi sahne metinleri yalnız TR (repo deseni: stage strings TR) |

### 1.3 Nasıl Oynanır — Oynanış Rehberi

> Bu bölüm oyunun kullanıcı el kitabıdır; 7 yaşındaki oyuncuya anlatılır gibi yazılmıştır.

**Taşlar ve sayılar (K2).** Her taş bir sayıyı **noktalarla** gösterir: 1–9 arası zar yüzü deseni (pip), 10–30 arası **altın onluk çerçeve** (5'li iki grup + rakam). Her taşın köşesinde küçük bir **rakam** vardır (okuma kolaylığı ve hız için; pips ana dildir).

**Tek kural.** Ekranın üstünde bir **reçete** durur:

- `◻ + ◻ = 7` → toplamı **7** olan iki taşa dokun; iki taş **tek "7" taşına** birleşir (füzyon).
- `◻ − ◻ = 3` (yalnız Zor'da / Aç Taş'ta) → önce **büyük** taşa, sonra **küçük** taşa dokun: büyük taş küçüğü **yer**, geriye fark kalır (yeme).

Boşalan hücre, tohumlu torbadan gelen yeni taşla dolar; yeni bir reçete gelir. Yanlış çift seçmek hamle yakmaz; yalnız taşlar sallanır (Aç Taş'ta açlık azalır).

**Modlar (K5):**

| Mod | Amaç | Kazanma / Kaybetme |
| :-- | :--- | :--- |
| **Ustalık Yolu** | Bölümün hedef taşı `T`'yi (ör. `12`) üret — hedef taşını **en az hamlede** oluştur | `T` oluşunca zafer (1–3 yıldız); hamle sınırı dolarsa kayıp; süre yok |
| **Aç Taş** | Tahtadaki **aç taş** `af`'den başlar; her reçete onu bir taşla besler (`af + x = N` / Zor'da `af − x = N`) ve büyütür | `af` hedefe ulaşınca zafer; her yanlış seçim **açlık** göstergesini −%25 düşürür, %0 = kayıp; süre yok |
| **Günlük Bahçe** | Günün tohumuyla Ustalık Yolu tarzı tek bölüm; herkes aynı tahta ve reçeteler | Zafer = günlük kilit + günlük coin; günde 1 deneme |

**İpuçları (K9).** `İpucu → Çifti Göster` (1 coin): geçerli reçeteyi tamamlayan bir taş çiftini kısa süre parlatır. `HintSheet` içinden "Coin al" ile vitrin açılır.

**İlerleme (K10/K12).** Her oyun başarılı `saveRequested` yayar: hub `levelCoinReward(tier, levelNo+1)` coin + `skillGains("tas-ustasi", tier)` skill kredisi yazar (hesaplama 1.0 · dikkat 0.5). İlk açılışta 3 adımlık `TutorialModal` ders gösterilir (`tas-ustasi.tutorialDone`); hub'daki "Nasıl Oynanır?" her zaman dersi açar.

## 2. Kararlar (ZORUNLU — kullanıcı onaylı, tarihli)

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K1 | **Kimlik:** ad **TaşUstası**, modül ID `tas-ustasi`, yeni ikon **`merge`** (el çizimi, 24×24); ödül oyunu DEĞİL | `GAME_CATALOG`, `packages/ui/src/icons.ts` |
| K2 | **Sayı temsili + tahta:** taş = pip deseni (≤9 zar yüzü, ≥10 altın onluk çerçeve) + köşede küçük rakam assist; tahta **DOM grid** (`GameScreen` içinde, Pixi yok) — erişilebilirlik (`aria-label="4 taşı"`), 44px+ dokunma hedefleri, düşük profil okunabilirliği | `TasUstasiStage`, `Stone`, `tas-ustasi.css` |
| K3 | **Temel mekanik (K15 ile revize):** Ustalık/Günlük'te **serbest füzyon/yeme** — herhangi iki seçilebilir taş birleşir, sonuç **ilk seçilen hücreye** yazılır, ikinci hücre boşalıp tohumlu torbadan dolar. Aç Taş'ta aktif reçete (`◻ ± ◻ = N`) korunur; yanlış çift hamle/skor kaybı yok (Aç Taş'ta açlık −%25) | `model/board.ts`, `model/recipes.ts` |
| K4 | **Yeme (çıkarma):** büyük − küçük (seçim sırası serbest — büyük hangisiyse o yer); eşit taşlarda geçersiz. Aç Taş'ta reçete `◻ − ◻ = N` (Zor), Ustalık Yolu Zor'da `−` işlem seçici (serbest yeme); Günlük Zor'da da serbest | `model/recipes.ts`, `model/board.ts` |
| K5 | **Modlar (3):** **Ustalık Yolu** (`ustalik`) · **Aç Taş** (`ac-tas`) · **Günlük Bahçe** (`gunluk`) — her mod 3 kademe taşır; mod başına kademe kilidi Kolay→Orta→Zor (repo kuralı, `devLocksBypassed` ile dev bypass) | `TasUstasiMode`, hub |
| K6 | **Kademeler (`TIER_RULES`):** Ustalık/Günlük — Kolay 4×4 hedef 10–15 hamle 6 (max değer 6, yalnız `+`) · Orta 5×5 hedef 15–20 hamle 8 + 1 donuk (seçilemez kalıcı engel) · Zor 5×5 hedef 20–30 hamle 10 + 2 donuk + `+ / −` işlem seçici. Aç Taş — Kolay `af=2 → goal 10`, Orta `af=3 → 20`, Zor `af=5 → 30` + yeme reçeteleri (`hungrySubChance`) | `TIER_RULES`, `model/tiers.ts` |
| K7 | **Deterministik üretim + çözülebilirlik:** tohumlu PRNG (`mulberry32`); her reçete için tahtada en az bir geçerli çift **garanti** (yoksa torba/reçete yeniden üretilir); aynı `(mode, tier, seed, moves)` aynı sonucu verir; sahte-rastgelelik yok | `model/board.ts`, `model/recipes.ts`, test matrisi |
| K8 | **Skor & coin:** doğru füzyon +10 puan; Ustalık/Günlük zaferinde kalan hamle ×5 bonus; Aç Taş'ta kalan açlık ÷5 bonus; bölüm zaferi `saveRequested {mode, tier, levelNo+1, completed:true}` — coin kredisini hub yazar (`levelCoinReward`); **Günlük** zaferi hub'da `DAILY_COIN_REWARD` (5) + günlük kilit; modül coin yaymaz | `model/scoring.ts`, hub `progress.ts` |
| K9 | **İpucu (`HINT_COSTS`):** `tas-ustasi.cift-goster` = 1 coin; her reçetede 1 kez; geçerli bir çifti 1.5 sn parlatır (otomatik birleştirmez); `HintSheet` + `coinHintHost` | `model/hints.ts`, `ui/` |
| K10 | **Ders + yeni reçete:** ilk açılışta 3 adımlı `TutorialModal` ("Aynı toplamı veren iki taşa dokun" / "İki taş tek taşa birleşir" / "Reçetedeki sayıya ulaş"); hub "Nasıl Oynanır?" her zaman açar; `tas-ustasi.tutorialDone` | `TasUstasiStage`, hub |
| K11 | **Aç Taş kuralları:** tahta tek **aç taş** + normal taşlardan oluşur; reçete hedefi `N = af + x` (Kolay/Orta; Zor'da `af − x`); seçimde aç taş zorunlu taraftır; doğru besleme `af = N` yapar (aç taş büyür), yenilen taş board'dan kalkar ve yenisi gelir; yanlış seçim **açlık −%25** (başlangıç %100, 0 = kayıp); `goal`'a ulaşınca zafer | `model/engine.ts` |
| K12 | **Entegrasyon:** katalog `tas-ustasi` → skills `hesaplama 1.0 + dikkat 0.5` (kontrat testi); hub `tas-ustasi-hub` (GameHero + CoinWalletBar + ThemePicker hidden + mod kartları); offline `writeCheckpoint` = coin + `applySkillGains`; i18n TR/EN/RU hub metinleri; README §2/§4 matris güncellemesi | katalog, hub, i18n, README |
| K13 | **Erişilebilirlik & düşük profil:** 44px+ dokunma hedefi, token renk/ölçü (inline hex yok), `prefers-reduced-motion` (birleşme animasyonu kapalı), taşlarda `aria-label`, seçili taş `aria-pressed`; süre baskısı yok (K5) | CSS + UI |
| K14 | **E2E/kontrat:** birim testler (model) + e2e: 3 mod × 3 kademe duman + kilit/coin/skill/hint/ipucu/tutorial; mevcut 98 e2e bozulmaz | testler |
| K15 | **REVİZYON (2026-12-23, onaylı):** Ustalık Yolu ve Günlük Bahçe'de aktif reçete YOK — hedef taş kartı (`T`); serbest füzyon (herhangi iki taş toplanır), Zor'da `+ / −` işlem seçici. Aç Taş reçeteli kalır. K3/K4'ün reçete kısmı yalnız Aç Taş'a uygulanır; FR-1.2/1.3/1.4/1.5/1.6 ve AK-1.2..1.6 bu revizyona göre güncellendi | `SessionState`, `setOperator` |

> **Revizyon notu (K15):** Önceki SPEC metninde Ustalık/Günlük için geçen "aktif reçete" ifadeleri bu revizyonla yürürlükten kalkmıştır; aşağıdaki FR/AK tabloları revize hâlidir.

## 3. Mimari

### 3.1 Oyun modülü (`apps/games/src/tas-ustasi/`)

```
tas-ustasi/
  index.ts              # TasUstasiModule (ModuleLifecycle, IGameModule, __tasustasi köprüsü)
  model/                # SAF — yalnız relative + @bulmacanya/shared (purity)
    types.ts            # Mode, Tier, Stone, Recipe, BoardState, Snapshot, Api, SavePayload
    tiers.ts            # TIER_RULES, hedef/hamle/donuk/aç taş parametreleri
    rng.ts              # mulberry32 + yardımcılar (deterministik)
    recipes.ts          # reçete üretimi + geçerli çift bulma + yeme kuralları
    board.ts            # tahta üretimi, torba, füzyon/yeme uygulama, çözülebilirlik doğrulayıcı
    scoring.ts          # skor/yıldız hesabı
    hints.ts            # HINT_COSTS, geçerli çift ipucu durumu
    board.test.ts, recipes.test.ts, tiers.test.ts, playability.test.ts, hints.test.ts, scoring.test.ts
  ui/
    TasUstasiStage.tsx  # GameScreen + DOM tahta + reçete başlığı + LevelEndModal/HintSheet/TutorialModal
    Stone.tsx           # pip/onluk taş görseli (SVG/CSS) + aria
    tas-ustasi.css      # token tabanlı stiller
```

- `model/` **saf**: React/DOM/Pixi/localStorage yasak (purity lint). Tüm oyun kuralları burada; UI yalnız snapshot çizer + `api` çağırır.
- `index.ts` `ModuleLifecycle`'tan türer; `getSnapshot`, `subscribe`, API metotları (`selectStone`, `requestHint`, `restart`, `nextLevel`, `exit`); `saveRequested` olayı **yalnız zaferde** bir kez yayılır.
- Oyun içi metinler `ui/strings.ts` içinde Türkçe (repo deseni); hub metinleri app i18n TR/EN/RU.

### 3.2 App entegrasyonu

- `apps/app/src/entities/game/model/catalog.ts`: `tas-ustasi` girdisi + skills (K12).
- `apps/app/src/pages/tas-ustasi-hub/` (`index.ts`, `ui/TasUstasiHub.tsx`, `lib/progress.ts` + test): `GameHero` + `CoinWalletBar` + `ThemePicker hidden`; 3 mod kartı (`ion-card` reçetesi) × kademe butonları; kilitler `tas-ustasi.progress`; `writeCheckpoint` = coin + skill; günlük (`tas-ustasi.daily` = bugün) + `DAILY_COIN_REWARD`; `tutorialDone()`.
- `apps/app/src/app/App.tsx`: `registerGame("tas-ustasi", ...)`; view `tas-ustasi-hub`; `coinHintHost(TAS_USTASI_HINT_COSTS)`.
- `apps/games/package.json`: `./tas-ustasi`, `./tas-ustasi/hints` export; `scripts/check-purity.ts` GAMES listesine `tas-ustasi`; e2e script.
- `packages/ui/src/icons.ts` + `icons.test.ts`: `merge` ikonu (28→29).
- i18n: `games.tas-ustasi.title/description`, `mode.tas-ustasi.{ustalik,ac-tas,gunluk}.{name,desc}` TR/EN/RU.

### 3.3 Purity Kuralları (ZORUNLU)

1. `tas-ustasi/model/` yalnız relative import + `@bulmacanya/shared` (purity lint listesine eklenir).
2. Reçete/tahta/skor kararları saf fonksiyon; UI hesaplamaz, `api` üzerinden çağırır.
3. Rastgelelik `mulberry32` + tohum; `Math.random` yasak (deterministik test).
4. Coin/skill yazımı yalnız hub `writeCheckpoint` üzerinden; modül coin yazmaz/yaymaz (payload delta yok).
5. Sabit renk/ölçü yasak: `--bc-*` token'ları; oyun-özel renkler CSS değişkeni olarak `tas-ustasi.css` başında tanımlanır.

## 4. Use Case'ler

### 4.1 UC-1 — Temel oynanış: reçete, füzyon, yeme

**Status:** ✏️ Specified

**Kapsam:**
- dahil: tahta üretimi, reçete üretimi, iki taş seçimi, füzyon, yeme (Zor/Aç Taş), torba dolumu, geçersiz seçim geri bildirimi
- hariç: mod hedefleri (UC-2), ipucu/coin (UC-3), hub (UC-4)

**Akış:**
1. Modül `start` → kademe kurallarıyla tohumlu tahta + ilk reçete üretilir.
2. Oyuncu bir taşa dokunur (seçili); ikinci taşa dokunur.
3. Çift reçeteyi tutuyorsa (toplam/fark = `N`, yeme yönü doğru) füzyon/yeme uygulanır, ilk hücreye sonuç yazılır, ikinci hücre boşalır → torba doldurur → skor +10 → yeni reçete.
4. Tutmuyorsa seçim temizlenir, taşlar sallanır (hamle yakmaz; Aç Taş'ta açlık −%25).

**Gereksinimler (FR-1):**
| Kod | Gereksinim | Eşleşme |
| :-- | :--------- | :------ |
| FR-1.1 | Tahta `TIER_RULES` boyutunda (4×4/5×5) ve her hücre ya taş ya donuk taş ya boş olur; başlangıçta tüm normal hücreler doludur | AK-1.1 |
| FR-1.2 | Aktif reçete yalnız Aç Taş'ta üretilir (`add`; Zor'da `sub` da); Ustalık/Günlük'te hedef kartı `target = T` + `operator` (`add`; Zor'da `setOperator` ile `sub`) | AK-1.2 |
| FR-1.3 | Aç Taş'ta her reçete için geçerli çift garantidir (`findRecipePair` deterministik); Ustalık/Günlük'te hedef `T`, tahtadaki seçilebilir taşların parça toplamı olarak `≤ maxMoves−1` hamlede üretilebilecek şekilde garanti edilir | AK-1.3 |
| FR-1.4 | Füzyon: iki seçilebilir taşın toplamı ilk seçilen hücreye yazılır, ikinci hücre boşalır ve tohumlu torbadan doldurulur; taş sayısı korunur (Aç Taş'ta reçete hedefi `N` doğrulanır, sonuç aç taş hücresine yazılır) | AK-1.4 |
| FR-1.5 | Yeme: büyük−küçük (seçim sırası serbest, eşit taşlar geçersiz); sonuç ilk hücreye yazılır (Aç Taş'ta aç taş hücresine), diğer taş torbadan dolar | AK-1.5 |
| FR-1.6 | Geçersiz çift hamle/skor cezası üretmez; seçim sıfırlanır. Aç Taş'ta her yanlış çift açlık −%25 (0 = kayıp) | AK-1.6 |
| FR-1.7 | Aynı `(mode, tier, seed)` üretimi deterministiktir (tahta + reçete dizisi birebir) | AK-1.7 |
| FR-1.8 | Donuk taş seçilemez (`selectStone` reddeder); hücresi doldurulmaz. `setOperator` yalnız Ustalık/Günlük Zor'da etkilidir | AK-1.8 |

**Kabul Senaryoları (GWT):**
1. **AK-1.1 — GIVEN** Ustalık Yolu Kolay (4×4) **WHEN** oyun başlar **THEN** 16 hücrenin tamamı taş/donuk dolu, donuk sayısı 0.
2. **AK-1.2 — GIVEN** Ustalık Yolu Kolay **WHEN** reçeteler 20 hamle üretilir **THEN** hepsi `add` tipindedir; Zor'da en az bir `sub` üretilebilir.
3. **AK-1.3 — GIVEN** herhangi bir tohum, Aç Taş reçetesi **WHEN** `findRecipePair` çağrılır **THEN** dönen çift reçeteyi sağlar; GIVEN Ustalık/Günlük herhangi bir tohum **WHEN** başlangıç tahtası incelenir **THEN** hedef `T`'ye parça birleştirmeleriyle `≤ maxMoves−1` hamlede ulaşan bir tanık zincir vardır.
4. **AK-1.4 — GIVEN** Ustalık tahtasında 3 (hücre 0) ve 4 (hücre 5) **WHEN** 3 sonra 4 seçilir **THEN** hücre 0'da 7 taşı olur, hücre 5 torbadan dolar, `moves` +1, skor +10; GIVEN Aç Taş reçetesi `+ = 7`, aç taş 3 **WHEN** aç taş + 4 seçilir **THEN** aç taş 7 olur.
5. **AK-1.5 — GIVEN** Ustalık Zor, `operator = sub`, 7 ve 4 taşları **WHEN** 4 sonra 7 (veya 7 sonra 4) seçilir **THEN** ilk hücrede 3 taşı kalır; GIVEN 5 ve 5 taşları **WHEN** seçilir **THEN** geçersiz (sallanma, hamle artmaz).
6. **AK-1.6 — GIVEN** Aç Taş reçetesi `+ = 9`, aç taş 3, tahtada 2 ve 5 **WHEN** 2 ve 5 seçilir **THEN** besleme olmaz, seçim temizlenir, açlık 75 olur, `moves` artmaz.
7. **AK-1.7 — GIVEN** `seed=42, mode=ustalik, tier=kolay` **WHEN** iki ayrı modül örneği başlatılır **THEN** ilk tahta ve ilk 5 reçete birebir aynıdır.
8. **AK-1.8 — GIVEN** Orta kademede donuk taşlar **WHEN** donuk taşa dokunulur **THEN** seçim değişmez; GIVEN Ustalık Kolay **WHEN** `setOperator("sub")` **THEN** `operator` `add` kalır.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
| :-- | :----- | :---- | :---- |
| AK-1.1 | Tahta boyutu ve doluluk | unit | ⬜ |
| AK-1.2 | Reçete tipi kademe kuralı | unit | ⬜ |
| AK-1.3 | Geçerli çift garantisi | unit + property | ⬜ |
| AK-1.4 | Füzyon sonucu + torba + skor | unit | ⬜ |
| AK-1.5 | Yeme yönü ve sonucu | unit | ⬜ |
| AK-1.6 | Geçersiz çift cezasız | unit | ⬜ |
| AK-1.7 | Determinizm | unit | ⬜ |
| AK-1.8 | Donuk taş reddi | unit | ⬜ |

**T Görev Listesi:**
- [ ] T-1.1: `model/types.ts`, `rng.ts`, `tiers.ts` (TIER_RULES)
- [ ] T-1.2: `recipes.ts` (üretim, findPair, yeme)
- [ ] T-1.3: `board.ts` (tahta, füzyon/yeme, torba)
- [ ] T-1.4: `board/recipes` testleri (AK-1.1..1.8)

**Edge Cases:**
| Durum | Davranış |
| :---- | :------- |
| Aynı taşa iki kez dokunma | İkinci dokunuş seçimi kaldırır (toggle) |
| Donuk taşa dokunma | Yok sayılır, seçim korunur |
| Yeme reçetesinde küçük taş önce seçilirse | Geçersiz çift (AK-1.5) |
| Torba bitti | Deterministik yeniden karıştırılır |
| Tahtada reçeteyi sağlayan çift kalmadı | Reçete yeniden üretilir (tahta yeniden kurulmadan) |
| Hücre sayısı 4×4/5×5 dışı | `WRONG_STATE` / başlatma hatası |

### 4.2 UC-2 — Modlar, kademeler, zafer/kayıp

**Status:** ✏️ Specified

**Kapsam:**
- dahil: Ustalık Yolu (hedef taş + hamle sınırı + yıldız), Aç Taş (aç taş + açlık), Günlük Bahçe (günün tohumu), kademe kuralları, zafer/kayıp, `saveRequested`
- hariç: hub kilit/coin yazımı (UC-4)

**Akış:**
1. Hub seçilen `(mode, tier, seed?)` ile modülü başlatır.
2. Ustalık/Günlük: hedef `T` üretilince zafer; `moves >= maxMoves` olunca (`T` oluşmadan) kayıp.
3. Aç Taş: aç taş `goal`'a ulaşınca zafer; açlık %0 olunca kayıp.
4. Zaferde `saveRequested {mode, tier, levelNo+1, completed:true}`; skor/skor çizgileri `LevelEndModal`'a gider.

**Gereksinimler (FR-2):**
| Kod | Gereksinim | Eşleşme |
| :-- | :--------- | :------ |
| FR-2.1 | Ustalık Yolu: `T` değerinde taş oluşunca zafer; 1–3 yıldız kalan hamle oranına göre (`kalan/max >= .5` → 3, `>= .2` → 2, aksi 1) | AK-2.1 |
| FR-2.2 | Ustalık Yolu hamle sınırı dolunca (`T` yoksa) kayıp; hamle gereksiz tıklamada artmaz | AK-2.2 |
| FR-2.3 | Aç Taş: aç taş `af` ile reçete hedefi `N = af ± x`; doğru beslemede `af = N` (aç taş zorunlu taraf); yanlış seçimde açlık −25 (0 = kayıp); `af ≥ goal` olunca zafer | AK-2.3 |
| FR-2.4 | Aç Taş `goal` değerine ulaşınca zafer; skor = feed×10 + floor(açlık/5) | AK-2.4 |
| FR-2.5 | Günlük Bahçe: `seed = gün tohumu (YYYYMMDD)`; aynı gün aynı tahta/reçetler; zafer payload'ı `mode:"gunluk"` | AK-2.5 |
| FR-2.6 | Kademe kuralları `TIER_RULES`'tan gelir (boyut/hedef/hamle/donuk/operatör/reçete); bilinmeyen mod/tier reddedilir; yıldız = kalan hamle açlık oranından (Ustalık/Günlük) / açlıktan (Aç Taş) | AK-2.6 |
| FR-2.7 | Zaferde `saveRequested` yalnız bir kez yayılır; kayıpta yayılmaz | AK-2.7 |

**Kabul Senaryoları (GWT):**
1. **AK-2.1 — GIVEN** Ustalık Kolay hedef `12`, 6 hamle, 3 hamlede çözüm **WHEN** `12` taşı oluşur **THEN** `phase = victory`, kalan hamle bonusu +15, yıldız 3.
2. **AK-2.2 — GIVEN** Ustalık Kolay 6 hamle **WHEN** 6 doğru hamle sonunda hedef yoksa **THEN** `phase = gameover`.
3. **AK-2.3 — GIVEN** Aç Taş Kolay `af=2` **WHEN** yanlış çift seçilir **THEN** açlık 75; 4 yanlışta açlık 0 → `gameover`; doğru beslemede `af` reçete hedefi olur.
4. **AK-2.4 — GIVEN** Aç Taş Orta `goal=20` **WHEN** `af=20` olur **THEN** zafer, skor formülü uygulanır.
5. **AK-2.5 — GIVEN** aynı tarih **WHEN** iki kez Günlük başlatılır **THEN** tahta/reçetler aynı; farklı tarihte farklı.
6. **AK-2.6 — GIVEN** `tier=bilinmeyen` **WHEN** modül başlatılır **THEN** `WRONG_STATE` hatası; varsayılan `kolay` yalnız hub'da uygulanır.
7. **AK-2.7 — GIVEN** zafer **WHEN** faz victory olur **THEN** tek `saveRequested`; kayıpta hiç yok.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
| :-- | :----- | :---- | :---- |
| AK-2.1 | Ustalık zafer + yıldız | unit | ⬜ |
| AK-2.2 | Hamle sınırı kaybı | unit | ⬜ |
| AK-2.3 | Aç Taş besleme + açlık | unit | ⬜ |
| AK-2.4 | Aç Taş zafer + skor | unit | ⬜ |
| AK-2.5 | Günlük determinizmi | unit | ⬜ |
| AK-2.6 | Bilinmeyen kademe reddi | unit | ⬜ |
| AK-2.7 | Tek `saveRequested` | unit | ⬜ |

**T Görev Listesi:**
- [ ] T-2.1: `scoring.ts` (skor/yıldız/açlık bonusu)
- [ ] T-2.2: mod motorları (ustalik/ac-tas/gunluk) + `api-types`
- [ ] T-2.3: UC-2 testleri (AK-2.1..2.7)

**Edge Cases:**
| Durum | Davranış |
| :---- | :------- |
| Ustalık'ta hedef taş zaten tahtada doğuyor | Üretim `max(başlangıç) < T` kuralıyla engellenir |
| Aç Taş'ta `af − x` negatif/0 olacaksa | Reçete `+` seçilir |
| Aç Taş'ta yenilen taş aç taşın kendisi | Yasak — aç taş asla board'dan kalkmaz |
| Son hamlede hedef oluştu | Önce zafer değerlendirilir (kayıp değil) |
| Günlük gün değişimi oyun ortasında | Mevcut oturum etkilenmez; yeni başlatma yeni tohum |

### 4.3 UC-3 — İpucu, coin, skill ve kayıt entegrasyonu

**Status:** ✏️ Specified

**Kapsam:**
- dahil: `HINT_COSTS`, `coinHintHost`, `HintSheet`, `saveRequested` payload, hub `writeCheckpoint` (coin + `applySkillGains`), günlük coin/kilit
- hariç: ödüllü reklam değişikliği, yeni `SKILL_REWARDS`

**Gereksinimler (FR-3):**
| Kod | Gereksinim | Eşleşme |
| :-- | :--------- | :------ |
| FR-3.1 | `HINT_COSTS["tas-ustasi.cift-goster"] = 1`; ipucu o reçetede 1 kez; geçerli çifti işaretler (otomatik hamle yapmaz) | AK-3.1 |
| FR-3.2 | `coinHintHost` onayı olmadan ipucu verilmez; bakiye yetersizse `HintSheetButton` disabled (bakiye < maliyet) | AK-3.2 |
| FR-3.3 | Hub `writeCheckpoint`: `levelCoinReward(tier, levelNo)` + `applySkillGains(skillGains("tas-ustasi", tier))`; günlük zaferi `DAILY_COIN_REWARD` + günlük kilit | AK-3.3 |
| FR-3.4 | Katalog: `tas-ustasi` skills `hesaplama 1.0 + dikkat 0.5`; `SKILL_REWARDS` boş kalır | AK-3.4 |

**Kabul Senaryoları (GWT):**
1. **AK-3.1 — GIVEN** reçete `+ = 9`, tahtada 4+5 **WHEN** ipucu istenir **THEN** 4 ve 5 işaretlenir; aynı reçetede tekrar istek reddedilir; yeni reçetede hak yenilenir.
2. **AK-3.2 — GIVEN** bakiye 0 **WHEN** `HintSheet` açılır **THEN** maliyet chip'i 1, ipucu butonu disabled.
3. **AK-3.3 — GIVEN** Ustalık Kolay levelNo 2 zaferi **WHEN** hub `writeCheckpoint` çağrılır **THEN** +1 coin, hesaplama +1, dikkat +1; Günlük zaferi +5 coin + bugün kilidi.
4. **AK-3.4 — GIVEN** katalog **WHEN** kontrat testi koşar **THEN** `tas-ustasi` skills hesaplama 1.0 + dikkat 0.5; `SKILL_REWARDS` boş.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
| :-- | :----- | :---- | :---- |
| AK-3.1 | İpucu çifti + hak (çifti göster: Ustalık'ta hedefe uygun çift, Aç Taş'ta reçete çifti) | unit | ⬜ |
| AK-3.2 | Yetersiz bakiyede disabled | e2e | ⬜ |
| AK-3.3 | Coin + skill + günlük | unit | ⬜ |
| AK-3.4 | Katalog kontratı | unit | ⬜ |

**T Görev Listesi:**
- [ ] T-3.1: `model/hints.ts` + `HINT_COSTS` export + test
- [ ] T-3.2: hub `lib/progress.ts` (+ test) ve `App.tsx` kaydı
- [ ] T-3.3: katalog girdisi + kontrat testi

**Edge Cases:**
| Durum | Davranış |
| :---- | :------- |
| İpucu istenirken reçete değişti | Bayat işaretleme yapılmaz, istek yok sayılır |
| Günlük ikinci kez oynanmaya çalışılır (hub) | Buton disabled + "Bugün tamamlandı" |
| Geçersiz save payload | Hub coin/skill yazmaz (mevcut desen) |

### 4.4 UC-4 — Hub, ders ve e2e

**Status:** ✏️ Specified

**Kapsam:**
- dahil: `tas-ustasi-hub`, 3 mod kartı × kademe kilitleri, `TutorialModal`, README, e2e
- hariç: tema seçimi (hidden slot), yeni ödül oyunu

**Gereksinimler (FR-4):**
| Kod | Gereksinim | Eşleşme |
| :-- | :--------- | :------ |
| FR-4.1 | Hub'da 3 mod kartı + her modda 3 kademe butonu; kilit Kolay→Orta→Zor (dev bypass) | AK-4.1 |
| FR-4.2 | İlk açılışta (tutorialDone yok) veya "Nasıl Oynanır?"da 3 adımlı `TutorialModal`; kapatınca `tas-ustasi.tutorialDone = 1` | AK-4.2 |
| FR-4.3 | Home kartında "TaşUstası" + açıklama + skill tag'leri (Hesaplama, Dikkat) | AK-4.3 |
| FR-4.4 | E2E: 3 mod × 3 kademe duman + kilit/ipucu/coin/`LevelEndModal`/hub geri dönüş | AK-4.4 |

**Kabul Senaryoları (GWT):**
1. **AK-4.1 — GIVEN** ilerleme yok **WHEN** hub açılır **THEN** birden fazla modda Kolay açık, Orta/Zor kilitli; Kolay bitince Orta açılır.
2. **AK-4.2 — GIVEN** temiz depolama **WHEN** hub'da Kolay başlatılır **THEN** 3 adım ders görünür; "Başla" sonrası oyun başlar, dersteki "Geç" kapatır.
3. **AK-4.3 — GIVEN** ana ekran **WHEN** kartlar listelenir **THEN** TaşUstası kartında Hesaplama ve Dikkat tag'leri vardır.
4. **AK-4.4 — GIVEN** dev sunucu **WHEN** e2e matrisi koşar **THEN** 9 mod×kademe açar/oynar, ipucu bakiye düşürür, zaferde coin rozeti görünür.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
| :-- | :----- | :---- | :---- |
| AK-4.1 | Hub kilit zinciri | unit + e2e | ⬜ |
| AK-4.2 | Ders modalı + kalıcılık | e2e | ⬜ |
| AK-4.3 | Kart + tag | e2e | ⬜ |
| AK-4.4 | 9 mod×kademe e2e | e2e | ⬜ |

**T Görev Listesi:**
- [ ] T-4.1: `tas-ustasi-hub` UI + progress testleri
- [ ] T-4.2: i18n + ikon `merge` + catalog/registry
- [ ] T-4.3: e2e `tas-ustasi.e2e.test.ts` + README/SPEC güncellemeleri

**Edge Cases:**
| Durum | Davranış |
| :---- | :------- |
| Günlük zaten tamam | Hub'da "Bugün tamamlandı", buton disabled |
| Dev modda kilitler | `devLocksBypassed()` tümünü açar |
| Dil değişimi | Hub metinleri anında çevrilir; stage metinleri TR kalır |

## 5. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| `idle → initialized → running ⇄ paused → stopped` | `ModuleLifecycle` (repo deseni); `init` öncesi çağrılar `WRONG_STATE` |
| `phase: playing | victory | gameover` | Zafer/kayıp sonrası girdi reddedilir; `restart` yeni bölüm, `nextLevel` levelNo+1 |
| Bilinmeyen mod/tier | `WRONG_STATE` hatası (modül başlamaz) |
| Geçersiz seçim (donuk/uygun olmayan çift) | Sessiz red / sallanma; durum değişmez |
| İpucu host reddi | İpucu işaretlenmez, coin düşmez |
| `exit` | DOM unmount, dinleyiciler temizlenir; sonrası event yayılmaz |
| `saveRequested` tekrarı | Zafer geçişinde bir kez; `restart` sonrası yeni zaferde yeniden |

## 6. Başarı Kriterleri (SC-x)

| Kod | Kriter | Ölçüm |
| :-- | :----- | :---- |
| SC-1 | Model purity + birim testler (füzyon/yeme/determinizm/aç taş/skor) | `bun test` apps/games |
| SC-2 | Çözülebilirlik: 3 mod × 3 kademe × 20 tohum için geçerli çift garantisi + hedefe ulaşılabilirlik simülasyonu | `playability.test.ts` |
| SC-3 | Entegrasyon: katalog + skill + coin + günlük + kilit | hub testleri + `bun run check` |
| SC-4 | E2E 9 mod×kademe + tutorial + ipucu + coin rozeti | `tas-ustasi.e2e.test.ts` |
| SC-5 | Görsel/erişilebilirlik: pip+rakam, 44px hedef, reduced-motion, ARIA | Playwright kontrol + gözle |

## 7. Aşama Eşlemesi (iş akışı)

| Aşama | Ürün |
| :---- | :--- |
| 1. SPEC | Bu doküman (onay bekliyor) |
| 2. JSDoc/TEST | `model/` sözleşmeleri + kırmızı birim testler |
| 3. IMPL | Modül + UI + hub + katalog/i18n + e2e |
| 4. KAPANIŞ | Reviewer §A/§B ekler (bu dokümana) |

## 8. Açık Kararlar

| # | Konu | Durum |
| :- | :--- | :---- |
| A1 | `TIER_RULES` sayısal değerleri (hedef aralıkları, hamle sınırı, açlık adımı) | Başlangıç değerleri; playtest sonrası tune (README kuralı) |
| A2 | Günlük Bahçe coin ödülü | Şimdilik `DAILY_COIN_REWARD` (5) — shapetris deseni; A2 review'da netleşir |
| A3 | Pip/onluk taş görselleri | CSS/SVG ile çizilecek (yeni PNG yok); görsel onay sonrası ince ayar |
| A4 | Ses | `soundEnabled` bayrağı taşınır; ses efekti sonraki faz |
| A5 | Isim değişikliği (TaşUstası placeholder) | Developer isterse sonra değiştirilir (K1) |

## 9. İleri İş (bu pakette YAPILMAZ)

Zamana Karşı modu · çarpma/bölme reçeteleri · iki oyunculu · ses tasarımı · günlük seri istatistikleri · ödül oyunu bağlama · DenklemKurdu (ayrı SPEC).

## 10. T Görev Özeti

- T1: `model/` (types, rng, tiers, recipes, board, scoring, hints) + birim testler (UC-1/UC-2/UC-3).
- T2: `index.ts` modül yaşam döngüsü + `api-types` + `ui/strings.ts`.
- T3: `ui/TasUstasiStage.tsx` + `Stone.tsx` + `tas-ustasi.css` (pip/onluk, seçim, aç taş, donuk, reçete başlığı, ipucu parlaması, `HintSheet`/`LevelEndModal`/`TutorialModal`).
- T4: `packages/ui` `merge` ikonu + test + export.
- T5: `tas-ustasi-hub` + `progress.ts`/testleri + `App.tsx` kaydı + `package.json` export + purity listesi.
- T6: katalog `tas-ustasi` + skills + i18n TR/EN/RU + README §2/§4/changelog.
- T7: `tas-ustasi.e2e.test.ts` (9 mod×kademe, kilit, ders, ipucu, coin) + `bun run check` + tam e2e.
- T8: Görsel/Playwright duman + reviewer'a teslim.
- T9 (Revizyon K16-K20): Denktaş mod seti (Zincir/Kırık Taş/Aç Taş), topoloji merdiveni, tersine üretim + solver, par/yıldız/tıklama bütçesi/geri al, aşamalı Aç Taş, tek `ipucu` tipi, hub/i18n/skill güncellemesi, testler + e2e yeniden yazımı.
