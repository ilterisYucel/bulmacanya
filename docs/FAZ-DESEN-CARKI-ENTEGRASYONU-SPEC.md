---
status: active
space: architecture
tags: [oyun, desen, halka, sekil, isin, hizalama, entegrasyon, spec]
review_date: 2026-12-01
---

# FAZ-DESEN-CARKI-ENTEGRASYONU — SPEC (DesenÇarkı)

> **İş akışı aşaması:** 5/5 — kapanış (§A Doğrulama + §B Test Kapsamı). SPEC onaylı 2026-12-01, revize: isim DesenÇarkı, kademeler 3/3/4/4 halka, ışınlar K → K+G+D+B.
> **Durum:** 🟢 Doğrulanmış (2026-12-01 reviewer turu). Kapı: `bun run check` 7/7 temiz; games **375 pass / 0 fail**, app **60 pass / 0 fail**, DesenÇarkı e2e **20/20**; purity 84 dosya temiz. Sapmalar ve kapsam boşlukları §A.4 / §B.2'de.
> **İlişkili:** [FAZ-CILINGIR-ENTEGRASYONU-SPEC.md](FAZ-CILINGIR-ENTEGRASYONU-SPEC.md) (halka motoru deseni), [README.md](../README.md) §7

## 1. Amaç ve Bağlam

**DesenÇarkı** (modül ID: `desen-carki`) — iç içe halkaları çevirerek **ana yön ışınlarını** doldurma oyunu. Halkalar tam doludur: halka r'de `8·(r+2)` yuva (16, 24, 32, 40) ve her yuvada dik duran geometrik bir glif. Bir ışın (K kuzey, G güney, D doğu, B batı), o yöndeki yuvada **tüm halkalar aynı şekli** gösteriyorsa "tamam"dır. Oyuncu, kademenin istediği tüm ışınları tamamlayınca bölüm biter.

| Kademe | Işınlar | Halka |
| :----- | :------ | :---- |
| Kolay  | K (tek kuzey) | 3 |
| Orta   | K + G | 3 |
| Zor    | K + G + D | 4 |
| Uzman  | K + G + D + B | 4 |

SözKilit ile aynı halka/sürükleme iskeleti; hedef harf sütunu yerine şekil ışını. Üretim **çözümden geriye** yapılır → her bölüm garantili çözülebilir.

**Tuzak merdiveni (K11):** halka başına tek dönüş değişkeni olduğundan tüm ışınlar aynı φ'de çözülür. Zorluk, yanlış eşleşmelerden gelir: her kademede φ'den farklı ψ'de **son ışın hariç** tüm ışın hedefleri yerleştirilir, son ışının ψ yuvası bilerek yanlış bırakılır. Böylece kolay 1 (tuzaksız), orta 2, zor 3, uzman 4 geçişli gerçek zorluk merdiveni oluşur.

**Modlar (K12):** **Açık** (hedef sürekli görünür), **Gizli** (hedef 5 sn görünür → saklanır, hafıza), **Turbo** (90 sn). Her mod × 4 kademe (K13).

| Katman | Dahil | Hariç |
| :----- | :----- | :----- |
| Model (`model/`) | üretim, ışın kontrolü, dönüş, layout, skor, ipucu | |
| UI (`ui/`, hub) | Pixi halkalar + sürükleme + ipucu + zafer | süreli mod, bonus, çok mod |
| Shell | lazy kayıt, i18n, katalog, ilerleme/checkpoint | reklam |

## 2. Kararlar (ZORUNLU — kullanıcı onaylı, tarihli)

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K1 | Eşleşme: ışının yuvasında tüm halkalar aynı şekil | `isRayComplete` tüm halkaları kontrol eder |
| K2 | Hedefler sürekli görünür | Merkez pusula madalyonu (rozetler); ayrı lejant YOK, ipucu önizlemesi geçici üst şerit |
| K3 | Işınlar yalnız ana yönler: K, G, D, B (çapraz YOK) | 4 kademe: K / K+G / K+G+D / K+G+D+B |
| K4 | Halka sayısı Kolay 3 / Orta 3 / Zor 4 / Uzman 4 | `TIER_RULES` |
| K5 | Her halka 8·(r+2) yuva (16…40); iç yarıçap 2.04 token, halka aralığı 1.0 token | `slotsFor`, `INNER_UNITS` |
| K6 | Geometrik glif seti (● ○ ■ ▲ ◆ ★ ✚), dik + **optik eş boyut** (ortak kutu), sabit renk | `SHAPES`/`SHAPE_GLYPH` (model) + `drawGlyph` (ui) |
| K7 | İsim DesenÇarkı, ID `desen-carki` | katalog/i18n/export |
| K8 | Üretim çözümden geriye + seed'li + tuzak | `generatePuzzle`, AK-1 garantisi |
| K11 | Tuzak: "son ışın hariç" ψ — orta 1, zor 2, uzman 3 ışın yanar; kolay tuzaksız | `pickTrapRotation`, AK-1.6 |
| K12 | 3 mod: Açık / Gizli (5 sn → sakla) / Turbo (90 sn) | `DesenMode`, modül zamanlayıcıları |
| K13 | Her mod × 4 kademe (3/3/4/4 halka) | `TIER_RULES`, hub mod kartları |
| K9 | Skor hamle tabanlı; tamamlanan ışın başına bonus; coin +1/bölüm | `levelScore`, `saveRequested` |
| K10 | İpuçları coin ile: `halka-goster` 1 (bir halkayı çözer) / `eksen-goster` 2 (çözüm dönüşlerini önizler) | `HINT_COSTS`, `coinHintHost` |

## 3. Mimari

### 3.1 Model (SAF)

- `shapes.ts`: `ShapeId`, `SHAPES`, `SHAPE_GLYPH` (lejant unicode).
- `puzzle.ts`: `DesenTier`, `RayKind`, `slotsFor` (8·(r+2)), `raySlot` (d·n/4), `TIER_RULES`, `Puzzle` (slots/shapes/targets/solution/traps/initial), `mulberry32`, `generatePuzzle`, `slotShape` (dönüş kuralı: `ring[(slot+rot) % n]`), `isRayComplete`, `rayRingMask` (segment ışıma), `isSolved`, `rayCompleteMask`, `rotate`, `ringComplete`, `hintRing`.
- `layout.ts`: `calculateLayout(viewport, rings)` — `token = min(genişlik, yükseklik − 12) / (2×(2.04 + rings − 0.5))`; `ringRadius`, `ringAt`, `MIN_TOKEN=18`.
- `scoring.ts`: `levelScore(rings, rays, moves)`.
- `hints.ts`: `DesenHintType`, `HINT_COSTS`, `canHalkaGoster`, `canEksenGoster`.
- `api-types.ts`: `DesenSnapshot`, `DesenApi`.

### 3.2 UI

`ui/DesenCarkiStage.tsx` — SözKilit sahnesi deseni: dış/iç container ile dönüş animasyonu (iç container ters döner → şekiller dik kalır), halka başına `slots[r]` chip, ışınlar hedef renginde + **halka-halka segment ışıması** (`rayRings`), merkez pusula madalyonu (hedef rozetleri, tamamlanınca parlar), geçici ipucu önizleme şeridi (`data-desencarki-preview`), sürükleme + açı eşleme + halka çipleri + ⟳/⟲ + ipucu popover + zafer modalı.

### 3.3 Entegrasyon

`registerGame("desen-carki")` + `HUB_VIEWS` + `GAME_CATALOG` + i18n (`games.desen-carki.*`) + `apps/games` export (`./desen-carki`, `./desen-carki/hints`) + `check-purity` GAMES listesi.

## 4. Purity Kuralları (ZORUNLU)

1. `model/` yalnız relative import; `@pixi/react`, `pixi.js`, React, DOM YASAK (`check-purity`).
2. Rastgelelik yalnız enjekte edilen `rng` üzerinden; `Math.random` model de kullanılmaz.
3. UI saf model fonksiyonlarını çağırır; oyun kuralı UI'da TEKRARLANMAZ.

## 5. Use Case'ler

### 5.1 UC-1 — Bölüm oyna ve çöz

**Status:** 🟢 Doğrulanmış

**Kapsam:** dahil: 4 kademe üretim, dönüş, ışın kontrolü, zafer, skor, coin; hariç: süre modu, bonus desen.

**Akış:** hub kademe → modül init → üretim + karışık başlangıç → oyuncu halkaları çevirir → tüm ışınlar tamam → zafer + `saveRequested({tier, levelNo+1, completed, coins:1})`.

**Gereksinimler (FR-1.x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-1.1 | System MUST `generatePuzzle(tier, rng)` ile deterministik, çözülebilir bölüm üretmek | AK-1.1 |
| FR-1.2 | System MUST dönüşü mod-8 uygulamak (`rotate`/`setRotation`) | AK-1.2 |
| FR-1.3 | System MUST ışın tamamlanmasını tüm halkalar için kontrol etmek | AK-1.3 |
| FR-1.4 | System MUST tüm ışınlar tamamlanınca zafer + skor + coin yayınlamak | AK-1.4 |
| FR-1.5 | System MUST başlangıç durumunda bölümü çözülmüş başlatmamak | AK-1.1 |
| FR-1.6 | System MUST ipucu talebini host'a iletmek; `halka-goster` bir halkayı çözmek, `eksen-goster` çözüm dönüşlerini önizlemek | AK-1.5 |
| FR-1.7 | System MUST "son ışın hariç" tuzak üretmek: ψ'de ilk k−1 ışın eşleşir, son ışın eşleşmez | AK-1.6 |
| FR-1.8 | System MUST mod desteği: `gizli`de hedefler 5 sn sonra saklanır, `turbo`da 90 sn geri sayım biter → gameover | AK-1.7 |

**Kabul Senaryoları (GWT):**

1. **AK-1.1 — GIVEN** herhangi bir kademe + seed **WHEN** `generatePuzzle` çağrılır **THEN** `isSolved(puzzle, solution)` true, `isSolved(puzzle, initial)` false; her halkada 8 geçerli şekil.
2. **AK-1.2 — GIVEN** herhangi rotasyon vektörü **WHEN** aynı halka +8 döndürülür **THEN** durum başlangıca döner.
3. **AK-1.3 — GIVEN** çok ışınlı bölüm **WHEN** yalnız ilk ışın tamamlanır **THEN** zafer yok; tüm ışınlar tamam → true.
4. **AK-1.4 — GIVEN** Orta bölüm **WHEN** çözüm uygulanır **THEN** `levelCompleted` + `saveRequested` (coins:1) yayınlanır.
5. **AK-1.5 — GIVEN** oyuncu `halka-goster` ister **WHEN** host onaylar **THEN** bir eksik halka çözüm dönüşüne gelir; `eksen-goster` çözüm dönüşlerini `preview` alanına yazar, ilk dönüşte temizlenir.
6. **AK-1.6 — GIVEN** orta/zor/uzman bölüm **WHEN** tüm halkalar tuzak dönüşüne getirilir **THEN** ilk k−1 ışın tamam olur, son ışın karanlık kalır ve zafer gelmez.
7. **AK-1.7 — GIVEN** Gizli bölüm **WHEN** 5 sn geçer **THEN** `targetsHidden=true` (rozet glifleri saklanır); GIVEN Turbo bölüm **WHEN** süre tükenir **THEN** `phase=gameover`.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-1.1 | 3 kademe × 1000 seed çözülebilir + çözülmemiş başlangıç | unit | 🟢 |
| AK-1.2 | Dönüş tersinir (mod 8) | unit | 🟢 |
| AK-1.3 | Eksen kontrolü hedefe duyarlı | unit | 🟢 |
| AK-1.4 | Zafer + skor + coin akışı | unit + e2e | 🟢 |
| AK-1.5 | İpucu halka/eksen düzeltir | unit + e2e | 🟢 |
| AK-1.6 | Tuzak: ilk k−1 ışın yakar, son ışın karanlık | unit + e2e | 🟢 |
| AK-1.7 | Gizli 5 sn sonra saklar; Turbo süresi azalır/bitince gameover | unit + e2e | 🟡 (G1) |

**T Görev Listesi:** T-1 shapes · T-2 puzzle + test · T-3 layout + test · T-4 scoring/hints · T-5 api-types · T-6 Stage · T-7 modül index · T-8 hub/progress + test · T-9 entegrasyon · T-10 e2e

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Başlangıç rastgele çözülmüş çıkarsa | Bir halka +1 döndürülerek çözülmemiş garanti edilir |
| Aynı halkada çoklu geçerli dönüş | Kabul (SözKilit çoklu çözüm deseni); ipucu "eksik" halkayı hedefler |
| `token < 18` | "Ekran çok küçük" mesajı, etkileşim kapalı |
| İpucu coin yetersiz | Host false → toast, durum değişmez |

**Involved Files:** `apps/games/src/desen-carki/**`, `apps/app/src/pages/desen-carki-hub/**`.

### 5.2 UC-2 — Hub ve ilerleme

**Status:** 🟢 Doğrulanmış

**Kapsam:** dahil: Kolay→Orta→Zor kilidi, checkpoint "Devam Et", coin; hariç: mod seçimi.

**Gereksinimler (FR-2.x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-2.1 | System MUST kademe kilidini önceki kademede 1 bölümle açmak | AK-2.1 |
| FR-2.2 | System MUST checkpoint'ten devam noktası okumak | AK-2.2 |
| FR-2.3 | System MUST `saveRequested` ile coin kredisi + ilerleme yazmak | AK-2.1 |

**Kabul Senaryoları (GWT):**

1. **AK-2.1 — GIVEN** ilerleme yok **WHEN** hub açılır **THEN** yalnız Kolay açık; Kolay bölüm bitince Orta açılır, coin +1.
2. **AK-2.2 — GIVEN** `{tier:"zor", levelNo:4}` checkpoint **WHEN** hub açılır **THEN** devam noktası Zor 5 olur.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-2.1 | Kilit zinciri + coin | unit | 🟢 |
| AK-2.2 | Checkpoint devam | unit | 🟢 |

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Bozuk checkpoint JSON | null → Kolay 0 |
| `bc.dev.forceLocks` | Kilitler bypass (e2e) |

### 5.3 UC-3 — E2E doğrulama

**Kapsam:** gerçek dev server + chromium; `__desencarki` köprüsü.

**Gereksinimler (FR-3.x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-3.1 | E2E MUST 3 kademede çözüm → zafer + coin doğrulamak | AK-3.1 |
| FR-3.2 | E2E MUST kısmi çözümde zafer OLMADIĞINI doğrulamak | AK-3.2 |
| FR-3.3 | E2E MUST ipucu + sürükleme akışını doğrulamak | AK-3.3 |

**Kabul Senaryoları (GWT):**

1. **AK-3.1 — GIVEN** Kolay/Orta/Zor bölüm **WHEN** `setRotation` ile çözüm uygulanır **THEN** `phase=victory`, coin +1.
2. **AK-3.2 — GIVEN** Orta/Zor bölüm **WHEN** yalnız bir eksen çözülür **THEN** `phase=playing`.
3. **AK-3.3 — GIVEN** oyun açık **WHEN** halka sürüklenir **THEN** `moves` artar, sayfa hatası yok.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-3.1 | 3 kademe zafer + coin | e2e | 🟢 |
| AK-3.2 | Kısmi çözüm zafer değil | e2e | 🟢 |
| AK-3.3 | Sürükleme + ipucu | e2e | 🟢 |

## 6. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| Idle → Initialized | `init` container + Pixi root + üretim |
| Initialized → Running | `start` (zamanlayıcı yok) |
| Running ⇄ Paused | `pause`/`resume` rotasyon kabul etmez (playing fazı) |
| Victory | tüm ışınlar tamam; dönüş yok sayılır |
| Gameover (Turbo) | süre 0; dönüş yok sayılır, Yeniden/Çıkış |
| exit | root unmount + `__desencarki` silinir |

## 7. Başarı Kriterleri (SC-x)

| Kod  | Kriter | Ölçüm |
| :--- | :----- | :---- |
| SC-1 | Her üretilen bölüm çözülebilir | 3×1000 seed unit test |
| SC-2 | 320px genişlikte 6 halka oynanabilir | layout testi `valid=true` |
| SC-3 | `bun run check` temiz | gate |
| SC-4 | E2E 3 kademe + kısmi + sürükleme yeşil | `e2e:desen-carki` |

## 8. Aşama Eşlemesi (iş akışı)

| Aşama | Ürün |
| :---- | :--- |
| 1. SPEC | Bu doküman |
| 2. JSDoc | `model/*` sözleşmeleri |
| 3. TEST | `puzzle.test.ts`, `layout.test.ts`, `hints.test.ts`, `progress.test.ts` (RED) |
| 4. IMPL | T-1..T-10 |
| 5. KAPANIŞ | Reviewer §A/§B |

## 9. Açık Kararlar

| # | Konu | Durum |
| :-- | :--- | :---- |
| A1 | Dönüş animasyonu (yumuşak vs anlık snap) | IMPL'de yumuşak rAF; e2e `animRot` ölçmez |
| A2 | 2. çapraz (8 uç, Uzman) | İleri iş; 8 yuva düzeni hazır |
| A3 | Süreli mod (Turbo) | İleri iş |
| A4 | `SHAPE_BOX` türetimi | `SHAPE_CELLS`'ten hesaplanır, ayrı tablo tutulmaz |

## 10. İleri İş (bu pakette YAPILMAZ — referans)

1. Uzman kademesi (8 uç tam yıldız) + süreli mod.
2. Bonus: hedef dışı eksenlerde tesadüfi tam hiza.
3. Ses/haptik (game-fx) — bu pakette yalnız görsel ışıma.

## 11. T Görev Özeti

T-1 `model/shapes.ts` · T-2 `model/puzzle.ts` + test · T-3 `model/layout.ts` + test · T-4 `model/scoring.ts` + `model/hints.ts` + test · T-5 `model/api-types.ts` · T-6 `ui/DesenCarkiStage.tsx` · T-7 `index.ts` modül · T-8 hub + progress + test · T-9 entegrasyon (i18n/katalog/App/export/purity) · T-10 `e2e/desen-carki.e2e.test.ts` · T-11 `bun run check` + e2e.

---

## A. DOĞRULAMA (§A)

> Reviewer turu: 2026-12-01. Kanıtlar orijinal FR/AK/SC tanımlarına karşı verilmiştir; kod referansları satır numarası değil `dosya#sembol` çapasıdır.

### A.1 Değişiklik Matrisi

| # | Dosya | Değişiklik | Neden (SPEC ref) |
| :-- | :---- | :-------- | :--------------- |
| 1 | `apps/games/src/desen-carki/model/shapes.ts#SHAPES` (yeni) | 7 geometrik glif + `SHAPE_GLYPH` | K6 |
| 2 | `.../model/puzzle.ts#generatePuzzle` (yeni) | yoğun halkalar (8·(r+2)), K/G/D/B ışınları, "son ışın hariç" tuzak, çözümden üretim | K1, K3, K4, K5, K8, K11 |
| 3 | `.../model/puzzle.ts#rayRingMask` (yeni) | halka-halka segment maskesi | K2, FR-1.3 |
| 4 | `.../model/layout.ts#calculateLayout` (yeni) | token formülü, `INNER_UNITS=2.04`, `ringAt` | K5 |
| 5 | `.../model/scoring.ts#levelScore` (yeni) | hamle tabanlı puan | K9 |
| 6 | `.../model/hints.ts#applyHalkaGoster` (yeni) | halka/eksen ipuçları | K10 |
| 7 | `.../model/api-types.ts#DesenSnapshot` (yeni) | mod/gizli/süre/maskeler API'si | K12 |
| 8 | `.../model/puzzle.test.ts` (yeni) | 4 kademe × 1000 seed, tuzak, dönüş, ışın | AK-1.1..1.3, AK-1.6 |
| 9 | `.../model/layout.test.ts` (yeni) | 360/320 geçerli, 200 geçersiz | SC-2, AK-1.3 |
| 10 | `.../model/hints.test.ts` (yeni) | halka/eksen ipucu sözleşmesi | AK-1.5 |
| 11 | `.../ui/DesenCarkiStage.tsx#DesenCarkiStage` (yeni) | Pixi halkalar, dik chips, madalyon, önizleme şeridi, sürükleme, Turbo süre/gameover, Gizli rozet | K2, K6, K12 |
| 12 | `.../src/desen-carki/index.ts#DesenCarkiModule` (yeni) | modül + mod zamanlayıcıları (`REVEAL_MS`, `TURBO_SECONDS`) | K12, FR-1.4, FR-1.8 |
| 13 | `apps/app/src/pages/desen-carki-hub/lib/progress.ts#tierUnlocked` (yeni) | mod × kademe kilidi, checkpoint, coin | K13, FR-2.1..2.3 |
| 14 | `.../desen-carki-hub/lib/progress.test.ts` (yeni) | kilit zinciri + checkpoint | AK-2.1, AK-2.2 |
| 15 | `.../desen-carki-hub/ui/DesenCarkiHub.tsx#DesenCarkiHub` (yeni) | 3 mod kartı × 4 kademe | K12, K13 |
| 16 | `apps/games/e2e/desen-carki.e2e.test.ts` (yeni) | 3 mod × 4 kademe, gizli/turbo, tuzak, ipucu, sürükleme, 360 | AK-3.1..3.3 |
| 17 | `apps/app/src/app/App.tsx#HUB_VIEWS` (değişiklik) | `registerGame` + hub view | K7 |
| 18 | `apps/app/src/shared/lib/i18n.ts#TR` (değişiklik) | `games.desen-carki.*` | K7 |
| 19 | `apps/app/src/entities/game/model/catalog.ts#GAME_CATALOG` + `catalog.test.ts` (değişiklik) | katalog kaydı (6. oyun) | K7 |
| 20 | `apps/games/package.json#exports` (değişiklik) | `./desen-carki`, `./desen-carki/hints`, e2e script | K7 |
| 21 | `apps/games/scripts/check-purity.ts#GAMES` (değişiklik) | purity kapsamına `desen-carki` | §4 |
| 22 | `README.md` (değişiklik) | Sürüm 0.10 + değişiklik notu | K7, K12, K13 |
| 23 | `docs/FAZ-DESEN-CARKI-ENTEGRASYONU-SPEC.md` | bu doküman (§A/§B) | kapanış |

**Kapsam notu:** Aynı çalışma ağacındaki `cilingir/*` değişiklikleri ayrı onaylı iştir (Çilingir → SözKilit isim değişikliği); bu SPEC'in kapsamında değildir.

### A.2 Test Kanıtları

| Kapsam | Komut | Sonuç |
| :----- | :---- | :---- |
| Gate (contracts+lint+typecheck+test) | `bun run check` | **exit 0**, 7/7 görev |
| Purity | `cd apps/games && bun run scripts/check-purity.ts` | **84 dosya temiz** (desen-carki dahil) |
| Games tüm testler | `cd apps/games && bun test` | **375 pass / 0 fail** (91 skip: DD_E2E kapalı) |
| App tüm testler | `cd apps/app && bun test` | **60 pass / 0 fail** |
| DesenÇarkı e2e | `cd apps/games && DD_E2E=1 bun test e2e/desen-carki.e2e.test.ts` | **20 pass / 0 fail** (35.3s) |

### A.3 Kabul Kriteri Kanıtları

| Kod | Kriter (SPEC özeti) | Kanıt (test/dosya) | Durum |
| :-- | :------------------ | :----------------- | :---- |
| AK-1.1 | 1000 seed çözülebilir + karışık başlangıç | `puzzle.test.ts` > "kolay/orta/zor/uzman: 1000 seed…" (build 4 kademeyi kapsıyor — S4) | 🟢 |
| AK-1.2 | Dönüş tersinir (mod n) | `puzzle.test.ts` > "slotShape = ring[(slot + rot) % n]", "…rotate halka moduna saygılı" | 🟢 |
| AK-1.3 | Işın kontrolü + segment maskesi | `puzzle.test.ts` > "manual: kuzey ışını…", "segment maskesi…"; `layout.test.ts` | 🟢 |
| AK-1.4 | Zafer + skor + coin | `e2e` > 12 × "…: çözülür + cüzdan +1" (module unit testi yok — G3) | 🟢 |
| AK-1.5 | Halka/eksen ipucu | `hints.test.ts` > "halka-goster bir halkayı çözer", "eksen-goster…"; `e2e` > "ipucu: halka 1 coin…" | 🟢 |
| AK-1.6 | Tuzak merdiveni | `puzzle.test.ts` > "orta/zor/uzman: tuzakta ilk k ışın…"; `e2e` > "açık/<tier> tuzak…" | 🟢 |
| AK-1.7 | Gizli 5 sn saklar; Turbo süre azalır/bitince gameover | `e2e` > "gizli mod: hedefler 5 sn sonra saklanır", "turbo mod: süre azalır" | 🟡 (timeout→gameover e2e'de yok — G1) |
| AK-2.1 | Kilit zinciri + coin | `progress.test.ts` > "Kolay → Orta → Zor → Uzman sırayla açılır", "save: coin +1…" | 🟢 |
| AK-2.2 | Checkpoint devam | `progress.test.ts` > "resumePoint mod checkpoint'i…" | 🟢 |
| AK-3.1 | 3 mod × 4 kademe zafer + coin | `e2e` > 12 combo | 🟢 |
| AK-3.2 | Kısmi durumda zafer yok | `e2e` > "…tuzak: k−1 ışın yanar, son ışın yanmaz" (`phase=playing`) (S3) | 🟢 |
| AK-3.3 | Sürükleme + ipucu + sayfa hatası yok | `e2e` > "sürükleme…", "ipucu…" | 🟢 |

### A.4 Sapmalar

| # | Sapma | Açıklama / karar |
| :-- | :---- | :--------------- |
| S1 | §5.1 "hariç: süre modu", §9 A3, §10 #1 "süreli mod" | K12 ile Turbo onaylanıp uygulandı (90 sn + gameover). Sözleşme metni güncellenmeli — düzeltme kararı developer'da. |
| S2 | §5.2 "hariç: mod seçimi"; FR-2.x mod boyutunu içermiyor | Hub 3 mod kartına geçti (K12/K13); kilit zinciri mod başına çalışıyor. |
| S3 | §5.3 FR-3.1 "3 kademede", FR-3.2 "kısmi çözüm", SC-4 | E2E 3 mod × 4 kademe ve **tuzak durumu** koşuyor; "kısmi çözüm" senaryosu tuzak durumu ile eşdeğer/daha güçlü karşılandı. |
| S4 | AK-1.1 / SC-1 "3 kademe × 1000 seed" | Test 4 kademe × 1000 seed kapsıyor (aşan kanıt); metin güncellenmeli. |
| S5 | SC-2 "320px'te 6 halka" | Kapsam revizyonuyla maks 4 halka (K4); test 320/360'ta 4 halkayı doğruluyor. |
| S6 | §9 A2 "2. çapraz (8 uç)", §3.1 `hints.ts` sembol listesi | Çapraz tamamen kaldırıldı (K3) → A2 geçersiz; `hints.ts` listesinde `applyHalkaGoster`/`hintAxis` eksik (kodda var). |
| S7 | K9 "tamamlanan ışın başına bonus" | `levelScore` bonusu ayrı terim değil; ışın sayısı `rings × rays` çarpanıyla tabana yansıyor. |

### A.5 Gözle Kontrol Maddeleri

- [x] Purity: `check-purity` 84 dosya temiz; `model/` altında `Math.random` yok (grep).
- [x] Modül shell kontratına uyuyor: `DesenCarkiModule extends ModuleLifecycle implements DesenApi`; shell oyun-spesifik tip bilmiyor.
- [x] E2E sürükleme testinde `pageerror` yok (runtime hata yok).
- [x] Hub: 3 mod kartı (Açık/Gizli/Turbo) × 4 kademe; tazeyken "Başla", sonrasında "Devam Et (tier n)".
- [x] Gizli mod: 6.2 sn sonra `targetsHidden=true`, rozet glifleri boş; 4 halka `[16, 24, 32, 40]` (taze tarayıcı turu).
- [x] 360×640 Uzman: `layout.valid=true`, çipler alt-orta, halka seçimi taşmıyor (e2e).
- [x] Çapraz yok (K3): yalnız K/G/D/B ışınları; merkez madalyonda en fazla 4 rozet.
- [x] Şekil glifleri ortak kutuya normalize; üçgen centroid ile ortalanmış (görsel kontrol).

### A.6 Genel Durum Özeti

DesenÇarkı kapsamı (4 kademe, 3 mod, tuzak merdiveni, segment ışıma, madalyon, hub/ilerleme, e2e) doğrulandı. `bun run check` 7/7 temiz; games 375 ve app 60 testi yeşil; e2e 20/20. Sözleşme metninde kalan uyumsuzluklar yalnız doküman borcudur (S1–S6) — davranışta sapma yok. İşlevsel riskler §B.2'de (özellikle Turbo timeout'un e2e edilmemesi ve pause/reveal etkileşimi).

## B. TEST KAPSAMI (§B)

### B.1 Kapsam Matrisi

| Durum | Koşul | Beklenen (THEN) | Test ref'i |
| :---- | :---- | :-------------- | :--------- |
| Idle → Initialized | modül `init` | Pixi root + ilk bölüm, `initial` çözülmemiş | `puzzle.test.ts` ("…1000 seed…"); e2e launch |
| Running | halka döndürme (drag/buton/`setRotation`) | `rotations`/`moves` artar, zafer kontrolü | e2e "sürükleme…"; `puzzle.test.ts` |
| Running | çözüm uygulanır | `phase=victory`, `lastGain>0`, coin +1 | e2e 12 combo |
| Running | tuzak dönüşü | ilk k−1 ışın yanar, son ışın yanmaz, zafer yok | `puzzle.test.ts`; e2e tuzak |
| Running (Gizli) | 5 sn geçer | `targetsHidden=true` | e2e "gizli mod…" |
| Running (Turbo) | her tick | `timeLeft` azalır | e2e "turbo mod: süre azalır" |
| Running (Turbo) | süre 0 | `phase=gameover` | **YOK** → G1 |
| Running (Turbo) | `pause` / `resume` | timer durur / yeniden başlar | **YOK** → G2 |
| Running | `halka-goster` onaylı | bir halka çözüm dönüşüne gelir | `hints.test.ts`; e2e ipucu |
| Running | `eksen-goster` onaylı | `preview` açılır, ilk dönüşte temizlenir | `hints.test.ts`; e2e ipucu |
| Running | ipucu reddedilir (coin yok) | durum değişmez, toast | **YOK** → G9 |
| Bölüm sonu | `saveRequested` | coin +1, checkpoint, kademe kilidi | `progress.test.ts` |
| Hub | mod × kademe | Kolay açık; üst kademe önceki kademede 1 bölüm ister | `progress.test.ts` |
| Layout | `token ≥ 18` | `valid=true`, `ringAt` doğru halka | `layout.test.ts`; e2e 360 |
| Layout | `token < 18` | oynanamaz uyarı | `layout.test.ts`; UI yolu **YOK** → G4 |
| exit | `api.exit` | root unmount + `__desencarki` silinir | e2e dolaylı (yeni context) → G8 |

### B.2 KAPSANMAYAN Boşluklar

| # | Boşluk | Risk | İleri iş |
| :-- | :----- | :--- | :------- |
| G1 | Turbo timeout → `gameover` yalnız kod incelemesiyle doğru; e2e 90 sn beklediği için süre azalışı test ediliyor | Orta | Süreyi test ortamında düşüren bir env/seed veya `DesenCarkiModule` unit testi (fake timer) |
| G2 | `pause` sırasında Gizli reveal zamanlayıcısı durmuyor (Turbo timer duruyor) | Orta | Pause'da kalan reveal süresini sakla, resume'da devam et; unit test |
| G3 | Modül seviyesi unit testi yok (event/skor/coin akışı yalnız e2e) | Düşük | Pixi'siz modül harness (stage'i stub'la) + event assert'leri |
| G4 | "Ekran çok küçük" UI mesajı e2e edilmiyor | Düşük | 200px viewport + mesaj görünürlük testi |
| G5 | Tuzak sayısı sabit (kademe başına 1); zorluk dengesi oyuncu verisi gerektirir | Orta | Telemetri/playtest sonrası tuning |
| G6 | Turbo 90 sn / Gizli 5 sn süreleri gerçek oyuncuyla test edilmedi | Orta | Playtest; kademeye göre süre eğrisi |
| G7 | Küçük ekranda dış halka seçimi yalnız halka 0 sürüklemesiyle test edildi | Orta | 360px'te halka 3 drag testi |
| G8 | `exit` sonrası bridge temizliği açıkça assert edilmiyor (context kapanışı örter) | Düşük | `exit` sonrası `__desencarki` yok kontrolü |
| G9 | İpucu reddi (coin yetersiz) toast yolu test edilmiyor | Düşük | coin=0 + ipucu → "İpucu alınamadı" görünürlüğü |
| G10 | SPEC metin sapmaları (S1–S6) | Düşük (doküman) | Developer SPEC revizyonu |

**review_date:** 2026-12-01

