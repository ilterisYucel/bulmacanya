---
status: active
space: architecture
tags: [mimari, oyun, tetro-slot, tetromino, kaplama, skill-reward, spec]
review_date: 2026-12-28
---

# TETROSLOT — SPEC

> **İş akışı aşaması:** 2/5 — SÖZLEŞME + TEST → IMPL (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** ✅ Approved — 2026-12-28 developer onayı; T-2..T-13 build.
> **Revizyon:** 2026-12-28 — manuel rotasyon kaldırıldı; rotasyon varyasyonları makara adayı; üretim 1–2 çözüm yollu (K17–K18).
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [FAZ-SHAPETRIS-ENTEGRASYONU-SPEC](FAZ-SHAPETRIS-ENTEGRASYONU-SPEC.md), [DILLIDUDUK-SPEC](DILLIDUDUK-SPEC.md), [SKILL-SISTEMI-SPEC](SKILL-SISTEMI-SPEC.md), [README §4.4](../README.md), [AGENTS-GAMES](../AGENTS-GAMES.md)

## 1. Amaç ve Bağlam

**TetroSlot** (modül ID: `tetro-slot`) — TetroVizyon’un tetromino kaplama mekaniğini DilliDüdük’ün dört kollu kasa makinesi hissiyle birleştiren orta/üst profilli spatial puzzle oyunudur. TetroVizyon’dan farklı olarak oyuncu parçayı döndürmez: her makaranın 3–5 adayı **rotasyon varyantlarıdır** (`piece + rotation`). Oyuncu silüete uyan varyantı kolları çevirerek seçer, parça 5×5 veya 6×6 tahtaya hücre ızgarasında yerleşir ve dört parça yerleşince **mandal** basılarak silüet kaplaması onaylanır.

Makinadaki kumar hissi sunumdayken sonuçta şans kaybettirmez: **her makaranın adaylarında o kolun çözüm varyantı garantili bulunur**; kalanlar aynı 4 hücre alanını kaplayan rotasyon/ayna varyantlarıdır. Generator her silüeti **1 veya 2 çözüm yollu** olacak şekilde solver ile doğrular; oyuncu aday kombinasyonlarını denemez, görsel zekâsıyla şekli oluşturan varyantları ve yerleşimi bulur. Ana çıktılar puan değil yıldız, seviye ilerlemesi, profil rozeti ve zeka skill 100’den sonra açılan ustalık/rozet gösterimidir.

- **Tür:** Spatial kaplama bulmacası + tetromino + dört kollu makara.
- **Hedef kitle:** Zeka skill’i 100/100’e ulaşmış veya yaklaşan orta profil oyuncu.
- **Oturum:** Bölüm başına ~2–5 dk; tek silüet = tek kasa.
- **Kontroller:** Makara dokunuşu/sürükleme; parça sürükle-bırak; geri alma; mandal onayı. Manuel rotasyon yoktur (rotasyon makara adayından gelir).
- **Sonuç:** Yıldız (`1–3`), bölüm ilerlemesi, coin/skill, profil rozeti; kayıp yok.

| Katman | Dahil | Hariç |
|:-------|:------|:------|
| Model | parça kütüphanesi, generator, solver, board, game state, scoring, hints | UI çizimi |
| Oyun modülü | `IGameModule` lifecycle, event/save | Hub ekranı |
| App | catalog, i18n, ikon, hub, registerGame, reward rozeti | Skill sistemi iç mekaniği |
| Sunum | ses (WebAudio), makara animasyonu | Reklam/kasa spin shader’ı |

## 2. Kararlar (kullanıcı onaylı plan görüşmesi — 2026-12-25; revize 2026-12-28)

| Kod | Karar | Sonuç |
|:----|:------|:------|
| K1 | Mekaniği ne olacak? | Dört makara kolu; her makara 3–5 tetromino rotasyon varyantı adayı; her makarada çözüm varyantı garantili; her kol bir parça sağlar |
| K2 | Parça seçimi şansa dayalı mı? | Değil: makara sunum; makara adım sayısı maliyetli, çözüm her kolda mevcut |
| K3 | Tahta/hedef | 16 yeşil hücrelik silüet; tahta 5×5–6×6; hedef dışı hücreler boş; dört parça 16 hücreyi tam kaplar |
| K4 | Yerleştirme kontrolü | Yalnız sınır + çakışma; hücre bazlı doğru/yanlış ışığı YOK; onay mandalla |
| K5 | Üç mod | `siluet` (yeşil hedef görünür, varsayılan), `sayim` (yalnız satır/sütun toplamları), `sira` (siluet + sıralı kol: yalnız sıradaki boş kol aktif; yerleşen parça kilitli, undo açar) |
| K6 | Kademe | `kolay` / `orta` / `zor` |
| K7 | Çeldiriciler | Aynı 4 hücre alanını kaplayan, görsel olarak benzersiz tetromino rotasyon varyantları (çözüm parçasının diğer rotasyonları ve ayna/akraba ailesi S/Z, L/J, T/I); simetrik rotasyon tekrarı ve farklı hücre sayılı çöp parça yok |
| K8 | İlerleme çıktısı | Puan kasma değil: yıldız + seviye + profil rozeti; ustalık gösterisi zeka reward’u |
| K9 | Hamle tanımı | Kol adımları (±1) + başarısız mandal onayları; yerleştirme/geri alma sayılmaz |
| K10 | Par | Solver’ın tüm çözüm yolları içindeki en düşük toplam kol adımı + 1 mandal onayı |
| K11 | Yıldız | `moves ≤ par` → 3★; `≤ par+2` → 2★; üstü 1★ (DilliDüdük kalıbı) |
| K12 | Kimlik | Ad: TetroSlot; modül `tetro-slot`; hub `tetro-slot-hub`; ikon `kasa-kolu` |
| K13 | Skill etiketleri | `zeka 1.0`, `hafiza 0.4`, `dikkat 0.3` (`dikkat` mevcut `SkillId`; `gozlem` değil) |
| K14 | Reward | `SKILL_REWARDS.zeka = { gameId: "tetro-slot", threshold: 100 }`; bir kez açılır |
| K15 | Kayıp/temizleme | Kayıp yok; satır/sütun temizleme mekaniği taşınmaz (16 hücre zaten tam kaplanır) |
| K16 | Parça kütüphanesi | Saf tetromino kütüphanesi oyun paketine taşınır/kopyalanır; Shapetris’ten import bağımlılığı kurulmaz (A1 ile kapanır) |
| K17 | Rotasyon | Oyuncu parçayı döndürmez; farklı rotasyon varyasyonları makara adayı olarak sunulur (TetroVizyon’daki dokun-90°-döndür kaldırıldı) |
| K18 | Çözüm yolu | Generator her seviyeyi 1 veya 2 çözüm yollu üretir; solver tüm çözüm yollarını sayar, 1–2 dışını reddeder; her yol dört koldan birer aday varyantı + yerleşimlerden oluşur |

## 3. Mevcut Durum / Kök Nedenler

> Revizyon/analiz SPEC'i değil — bölüm şablondan gerekebilir ama ilk sürümde boş.

## 4. Veri Sözleşmeleri

```ts
export type TetroMode = "siluet" | "sayim" | "sira";
export type TetroTier = "kolay" | "orta" | "zor";
export type PieceId = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type Rotation = 0 | 1 | 2 | 3;
export type TetroPhase = "playing" | "victory";

export interface PieceDefinition {
  id: PieceId;
  cells: ReadonlyArray<readonly [number, number]>;
  anchor: readonly [number, number];
}

/** Makara adayı: parça + rotasyon varyasyonu; oyuncu parçayı döndürmez (K17). */
export interface TetroVariant {
  piece: PieceId;
  rotation: Rotation;
}

/** Tam çözüm yolu: her koldan bir aday varyantı + tahtadaki yerleşim (K18). */
export interface TetroSolutionStep {
  reel: number;            // 0..3
  candidateIndex: number;  // reels[reel].candidates indeksi
  row: number;
  col: number;
}

export interface TetroSolutionPath {
  steps: TetroSolutionStep[]; // 4 adım, reel 0..3 sıralı
}

export interface TetroLevel {
  boardSize: 5 | 6;
  target: number[][];  // boardSize × boardSize; 1 = yeşil hedef
  /** Generator garantisi: solutionPaths.length ∈ {1, 2}. */
  solutionPaths: TetroSolutionPath[];
  par: number;
  reels: Array<{
    size: number;
    candidates: TetroVariant[]; // 3–5 görsel olarak benzersiz varyant
    index: number;              // başlangıç aktif indeksi (par buradan hesaplanır)
  }>;
}

export interface PlacedPiece {
  reel: number;       // parçayı sağlayan kol (her kol en fazla bir parça)
  piece: PieceId;
  rotation: Rotation; // seçilen makara adayından gelir; sonradan değişmez
  row: number;
  col: number;
  locked: boolean;    // sira modu: sıra kilidi (undo açar)
}

export interface TetroSnapshot {
  mode: TetroMode;
  tier: TetroTier;
  levelNo: number;
  phase: TetroPhase;
  boardSize: 5 | 6;
  target: number[][];
  rowSums: number[];
  colSums: number[];
  reels: Array<{ candidates: TetroVariant[]; index: number }>;
  placed: PlacedPiece[];
  activeReel: number;
  moves: number;
  wrongConfirms: number;
  par: number;
  hintAvailable: boolean;
  hintUsed: boolean;
}
```

## 5. Mimari

```text
apps/games/src/tetro-slot/
  index.ts                 # TetroSlotModule: IGameModule + lifecycle + save/event
  model/
    types.ts               # TetroMode, TetroTier, PieceId, TetroVariant, TetroSolutionPath, TetroSnapshot
    pieces.ts              # 7 tetromino matrisi + rotateCW + benzersiz rotasyon varyantları (saf; TetroVizyon uyumlu)
    tiers.ts               # kol boyu, tahta boyu, kademe kuralları + guard'lar
    rng.ts                 # mulberry32 + seedFromString
    generator.ts           # tohumlu silüet + rotasyon varyantı makara üretimi; 1–2 çözüm yolu (solver doğrular)
    solver.ts              # exact-cover DFS: tüm çözüm yollarını say (1–2 kabul), minimum kol adımı + par
    board.ts               # hücre ızgarası, sınır/çakışma, yerleşim/undo geometrisi (rotasyon komutu yok)
    game.ts                # create/rotateReel/place/undo/confirm/snapshot (parça döndürme komutu yok)
    scoring.ts             # starsForMoves, levelScore
    hints.ts               # HINT_COSTS + ipucu planı
  model/*.test.ts          # RED sözleşme testleri
  ui/
    TetroSlotStage.tsx     # DOM stage: makara, tahta, mandal, HUD
    tetro-slot.css
    audio.ts               # WebAudio synth
apps/app/src/pages/tetro-slot-hub/
  index.ts
  lib/progress.ts          # checkpoint + progress + tutorial
  ui/TetroSlotHub.tsx      # 3 mod × 3 kademe + devam + ders
apps/app/src/entities/game/model/catalog.ts        # GameId + kayıt
apps/app/src/entities/skill/model/skill.ts          # SKILL_REWARDS.zeka
apps/app/src/shared/lib/i18n.ts                     # TR/EN/RU metinler
```

## 6. Purity Kuralları

1. `model/` saf: `react`, `react-dom`, Pixi, DOM, `window`, `localStorage` import'u YOK; yalnız saf TS + `@bulmacanya/shared` types.
2. `ui/` snapshot okur, komut çağırır; model mutasyonunu UI yapmaz.
3. RNG deterministik: `mulberry32(seedFromString(...))`; `Math.random` modelde yasak.
4. Ses/WebAudio yalnız `ui/audio.ts`; model event/komutu üretir.
5. Kayıt (localStorage) yalnız hub `lib/progress.ts`; model saf `toSnapshot` döner.
6. Solver ile generator ayrık: generator silüet + varyant makaralarını üretir; solver bağımsız doğrular, çözüm yolu sayısını (1–2) ve par'ı hesaplar. Generator kabul için solver doğrulamasını çağırabilir; solver generator'a bağımlı olamaz.

## 7. Use Case'ler

### 7.1 UC-1 — Kasa kollarından parça seçme

**Status:** ✅ Approved (2026-12-28)

**Kapsam:**
- dahil: dört kol, makara dairesel ±1 adım, kol başına 3–5 rotasyon varyantı aday, çözüm varyantı garantisi, 1–2 çözüm yolu.
- hariç: çoklu kol aynı anda açık, kol kilidi (sıra dışı), kol sayısı değişimi.

**Akış:**
1. Seviye açılır; her kolda `reels[i].candidates` rotasyon varyantları görünür, aktif indeks işaretli.
2. Oyuncu kol oku/dokunuşla `rotateReel(i, ±1)` çağırır; kol aktif olur (`activeReel=i`), indeks dairesel döner.
3. Her adımda `moves +1` (K9).

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-1.1 | Game MUST `IGameModule` sözleşmesini karşılasın: lazy chunk, `mount/unmount/dispose`, `subscribe`, `getSnapshot`, `victory` + `saveRequested` + `tutorialRequested` eventleri | AK-1 |
| FR-1.2 | Katalog MUST `tetro-slot` kaydı içersin: ad/desc TR/EN/RU, ikon `kasa-kolu`, skills `zeka 1.0 / hafiza 0.4 / dikkat 0.3` | AK-1 |
| FR-1.3 | Her makara adayı MUST rotasyon varyantı (`piece+rotation`) olsun; çözüm varyantı adaylarda garantili, simetrik rotasyon tekrarı olmasın | AK-1.1 |
| FR-1.4 | Generator MUST seviyeyi solver ile doğrulanmış tam 1 veya 2 çözüm yolu ile üretsin (dört koldan birer aday + yerleşim) | AK-1.4 |

**Kabul Senaryoları (GWT):**
1. **AK-1.1 — GIVEN** tohumlu seviye üretildi **WHEN** her kol makarası incelenir **THEN** her kolda çözüm varyantlarından en az biri vardır.
2. **AK-1.2 — GIVEN** katalog **WHEN** `GAME_CATALOG` incelenir **THEN** `tetro-slot` kaydı üç skill etiketiyle bulunur.
3. **AK-1.4 — GIVEN** 200 farklı tohum **WHEN** seviyeler üretilir **THEN** her seviyenin solver çözüm yolu sayısı 1 veya 2’dir ve yollar hedefi tam kaplar.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-1.1 | 200 tohumda her kolda en az bir çözüm varyantı | unit (generator) | ⬜ |
| AK-1.2 | Katalog testi kaydı + skill ağırlıklarını görür | unit (catalog) | ⬜ |
| AK-1.3 | Kol adımı daireseldir: `index ±1` sınırlarda saran | unit (game) | ⬜ |
| AK-1.4 | 200 tohumda çözüm yolu sayısı ∈ {1, 2}; her yol 16 hücreyi tam kaplar | unit (generator/solver) | ⬜ |

**T Görev Listesi:**
- [x] T-1: SPEC onay kapısı (2026-12-28)
- [x] T-2: types/tiers/pieces (rotasyon varyantları) + RED testler
- [x] T-4: generator makara + 1–2 çözüm yolu garantisi (solver doğrulamalı)

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Makara boyu 3 (kolay) | Dairesel adım 0↔1↔2 |
| Aynı parça iki koldaki çözüm | İzinli; parça türü/varyantı tekrar edebilir |
| Simetrik parça (O, I, S/Z) | Aynı görünen rotasyonlar makarada tekilleştirilir |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/generator.ts`, `model/rng.ts` | tohumlu makara + çözüm varyantı ve 1–2 çözüm yolu garantisi |
| `model/tiers.ts` | kol boyu kuralları |
| `model/solver.ts` | çözüm yolu sayımı + par doğrulaması |

### 7.2 UC-2 — Silüeti kaplama (yerleştirme + geri alma)

**Status:** ✅ Approved (2026-12-28)

**Kapsam:**
- dahil: hücre ızgarasına oturma, sınır/çakışma kontrolü, seçilen varyantın rotasyonuyla yerleşme, geri alma.
- hariç: pixel serbest konumlanma, hücre bazlı doğru/yanlış ışığı, parça swap, manuel parça rotasyonu (K17).

**Akış:**
1. Aktif kolun o anki aday varyantı (`piece+rotation`) tahtaya hücre bazlı bırakılır (`row, col`).
2. Oyun yalnız sınır dışı + çakışma kontrolü yapar; ikisi de geçmezse yerleşir; parçanın rotasyonu adaydan gelir, yerleşik parça döndürülemez.
3. Her kol en fazla bir parça sağlar; yerleşen parçanın kolu geri alınana kadar kullanılmış sayılır.
4. Mandal onayına kadar parça geri alınabilir; `sira` modunda yalnız sıradaki boş kol aktiftir, geri alma son kolu ve sırayı açar.

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-2.1 | Parça MUST hücre ızgarasına `row/col` ile otursun; serbest koordinat yasak | AK-2.1 |
| FR-2.2 | Yerleştirme MUST yalnız sınır + çakışma kontrolü yapsın; hedef eşleşme bilgisi UI'a sızmasın | AK-2.2 |
| FR-2.3 | Yerleşen parçanın rotasyonu MUST seçilen makara adayından gelmeli; yerleşik parça için rotasyon komutu YOK (döndürme no-op) | AK-2.3 |
| FR-2.4 | Mandal öncesi geri alma MUST parçayı kaldırsın, kolunu serbest bıraksın; `sira` kilidini açsın | AK-2.4 |

**Kabul Senaryoları (GWT):**
1. **AK-2.1 — GIVEN** parça kenara taşacak **WHEN** bırakma kontrolü **THEN** sınır hatası döner, parça yerleşmez.
2. **AK-2.2 — GIVEN** iki parça aynı hücreyi tutuşuyor **WHEN** yerleştirme **THEN** çakışma hatası döner.
3. **AK-2.3 — GIVEN** yerleşik parça **WHEN** döndürme çağrılır **THEN** rotasyon değişmez; hücreler aynı kalır.
4. **AK-2.4 — GIVEN** parça yerleşik **WHEN** geri alma **THEN** hücreler boşalır ve kol serbest kalır.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-2.1 | Sınır dışı parça yerleşmez; hata kategorisi `out-of-bounds` | unit (board) | ⬜ |
| AK-2.2 | Çakışan parça yerleşmez; `collision` | unit (board) | ⬜ |
| AK-2.3 | Manuel rotasyon yok; yerleşik rotasyon aday varyantından gelir ve değişmez | unit (game) | ⬜ |
| AK-2.4 | Undo parçayı kaldırır, kolunu serbest bırakır; `sira` sırasını açar | unit (game) | ⬜ |
| AK-2.5 | Yerleştirme sırasında hedef karşılaştırması yok (UI'da hücre ışığı yok) | gözle | ⬜ |

**T Görev Listesi:**
- [x] T-4: `board.ts` RED → GREEN (sınır/çakışma/yerleşim geometrisi)
- [x] T-5: `game.ts` place/undo RED → GREEN (rotasyon komutu yok, kol başına bir parça)

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Yerleşik parçaya dokunuş | Rotasyon yok; dokunuş no-op (geri alma ayrı komut) |
| `sira` modunda yerleşik parça | Kilitli; geri alma son parçayı kaldırır, kolu/sırayı açar |
| Aynı kol tekrar | Yerleşmiş parçanın kolu kullanılmıştır; ikinci parça no-op |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/board.ts` | geometri safı (yerleşim hücreleri, sınır/çakışma) |
| `model/pieces.ts` | rotasyon matrisleri + benzersiz varyantlar |
| `model/game.ts` | place/undo komutları (rotasyon komutu yok) |

### 7.3 UC-3 — Mandal onayı

**Status:** ✅ Approved (2026-12-28)

**Kapsam:**
- dahil: 4 parça doluluğunda mandal aktifleşmesi, tam kaplama doğrulaması, yanlış onayda `wrongConfirms`, zaferde tek `saveRequested`.
- hariç: çoklu onay history'i, mandal animasyon süresi sözleşmesi.

**Akış:**
1. Dört parça yerleşmeden mandal pasif.
2. Mandal onayı: hedefin tüm hücreleri dolu + hedef dışı boş + çakışma yoksa `victory`.
3. Aksi halde durum `playing` kalır; `wrongConfirms +1`, `moves +1` (K9).

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-3.1 | Mandal MUST yalnız 4 parça yerleşikse aktif olsun | AK-3.1 |
| FR-3.2 | Onay MUST tüm silüeti tam/çakışmasız kaplamayı doğrulasın | AK-3.2 |
| FR-3.3 | Yanlış onay MUST kayıp değil; `wrongConfirms +1` + rapor/ses | AK-3.3 |
| FR-3.4 | Zafer MUST tek `saveRequested {mode,tier,levelNo+1,completed:true}` yayınlasın | AK-3.4 |

**Kabul Senaryoları (GWT):**
1. **AK-3.1 — GIVEN** 3 parça yerleşik **WHEN** mandal kontrol edilir **THEN** pasiftir.
2. **AK-3.2 — GIVEN** 4 parça tamamı kaplıyor **WHEN** onay **THEN** `victory` + tek `saveRequested`.
3. **AK-3.3 — GIVEN** hedef eksik/taşmış **WHEN** onay **THEN** `playing` kalır, `wrongConfirms+1`, `moves+1`.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-3.1 | 3 parçada mandal no-op; 4 parçada aktif | unit (game) | ⬜ |
| AK-3.2 | Doğru kaplama `victory`; `saveRequested` payload'ı doğru | unit (game/module) | ⬜ |
| AK-3.3 | Yanlış onay state korur, sayaçlar artar | unit (game) | ⬜ |

**T Görev Listesi:**
- [x] T-5: confirm + wrongConfirms RED → GREEN
- [x] T-8: module save/event entegrasyonu

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Aynı parça iki kere onaylandı | `wrongConfirms` üst üste artar |
| Zafer sonrası mandal | Pasif; yeni seviye/continue |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/game.ts` | confirm state machine |
| `index.ts` | saveRequested emit |

### 7.4 UC-4 — Üç mod

**Status:** ✅ Approved (2026-12-28)

**Kapsam:**
- dahil: `siluet` varsayılan; `sayim` satır/sütun toplamları; `sira` sıralı kol kuralı.
- hariç: mod-özel generator/solver.

**Akış:**
1. Hub'da mod seçilir; `TetroMode` module option olur.
2. `siluet`: hedef hücreleri yeşil görünür.
3. `sayim`: hedef gizli; `rowSums`/`colSums` gösterilir (toplam 16 sabit).
4. `sira`: `siluet` + kollar sırayla (0→3): yalnız sıradaki boş kol aktif; yerleşen parça kilitli; undo son kolu/sırayı açar.

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-4.1 | `sayim` MUST hedef hücrelerini gizlesin; satır/sütun toplamlarını doğru versin | AK-4.1 |
| FR-4.2 | `sira` MUST kolları 0→3 sırasıyla kullanmaya zorlasın: yalnız sıradaki boş kol çevrilir/yerleştirilir, sıra dışı no-op; geri alma son kolu açar | AK-4.2 |
| FR-4.3 | Mod farkı MUST yalnız bilgi/kural olsun; generator/solver aynı çekirdek | AK-4.3 |

**Kabul Senaryoları (GWT):**
1. **AK-4.1 — GIVEN** mod `sayim` **WHEN** render **THEN** hedef hücreleri görünmez, satır/sütun toplamları `rowSums/colSums` ile doğru.
2. **AK-4.2 — GIVEN** mod `sira`, 0. kol boş **WHEN** 1. kol çevrilmek/yerleştirilmek istenir **THEN** no-op; 0. kol yerleşince 1. kol aktif olur, undo 0. kolu yeniden aktif yapar.
3. **AK-4.3 — GIVEN** aynı seed+tier **WHEN** üç mod üretilir **THEN** silüet makara yapısı aynı çekirdek kuraldadır.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-4.1 | Sayım modu toplamları doğru, hücre gizli | unit + gözle | ⬜ |
| AK-4.2 | Sıra modu sıralı kol/sıra kilidi davranışı | unit (game) | ⬜ |
| AK-4.3 | Modlar tek çekirdek | kod inceleme | ⬜ |

**T Görev Listesi:**
- [x] T-5: mode kuralları (game; `sira` sıralı kol)
- [x] T-9: UI bilgi katmanı

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| `sayim` + tek hücre toplamları | Gösterilebilir; kural değişmez |
| `sira` + yerleşik kol | Kilitli; geri alma son parçayı kaldırır, sırayı açar |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/game.ts` | mode davranışı |
| `ui/TetroSlotStage.tsx` | bilgi katmanı |

### 7.5 UC-5 — Par, yıldız, ilerleme ve rozet

**Status:** ✅ Approved (2026-12-28)

**Kapsam:**
- dahil: par hesabı, yıldız, coin/skill, checkpoint/progress, zeka reward rozeti.
- hariç: skill sistemi iç mekaniği, leaderboard.

**Akış:**
1. Solver tüm çözüm yollarını ve par'ı hesaplar (K10/K18); seviye açılışında `par` snapshot'ta.
2. Zafer: `starsForMoves(moves, par)` → 1–3★ (K11).
3. Hub save: `levelCoinReward` coin + `skillGains("tetro-slot", tier)` skill.
4. Zeka ≥100: `rewardUnlocked("zeka", zeka)` true → TetroSlot profil rozeti/gösterisi.

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-5.1 | Par MUST solver'ın tüm çözüm yolları içindeki minimum toplam kol adımı + 1 mandal onayı olsun (başlangıç indekslerinden) | AK-5.1 |
| FR-5.2 | Yıldız MUST K11 eşiklerini uygulasın | AK-5.2 |
| FR-5.3 | Kayıt MUST `tetro-slot.checkpoint` + `tetro-slot.progress`; bozuk payload yazmasın | AK-5.3 |
| FR-5.4 | Skill MUST `zeka 1.0 / hafiza 0.4 / dikkat 0.3` ile hesaplanır; modül profile yazmaz | AK-5.4 |
| FR-5.5 | `SKILL_REWARDS.zeka = { gameId: "tetro-slot", threshold: 100 }`; bir kez açılır | AK-5.5 |

**Kabul Senaryoları (GWT):**
1. **AK-5.1 — GIVEN** 1 veya 2 çözüm yollu seviye **WHEN** solver çalışır **THEN** `par = min(toplam kol adımı) + 1` (tüm çözüm yolları arasında).
2. **AK-5.2 — GIVEN** `moves = par, par+1, par+2, par+3` **WHEN** yıldız hesaplanır **THEN** `3, 2, 2, 1`.
3. **AK-5.3 — GIVEN** bozuk checkpoint **WHEN** hub okur **THEN** varsayılan devam; geçersizse yazmaz.
4. **AK-5.5 — GIVEN** zeka 99 **WHEN** zaferle 100 olur **THEN** reward eşlemesi `tetro-slot` açılır (bir kez).

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-5.1 | Par tüm çözüm yolları içinde min kol adımı + 1 ile tutarlı | unit (solver/scoring) | ⬜ |
| AK-5.2 | Yıldız sınırları | unit (scoring) | ⬜ |
| AK-5.3 | Checkpoint/progress bozuk payload | unit (progress) | ⬜ |
| AK-5.4 | Skill kazançları doğru | unit (skillGains) | ⬜ |
| AK-5.5 | Reward bir kez açılır; rozet görünür | unit + gözle | ⬜ |

**T Görev Listesi:**
- [x] T-6: `solver.ts` RED → GREEN
- [x] T-7: `scoring.ts` + `hints.ts`
- [x] T-10: hub progress
- [x] T-12: reward + rozet

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| İpucu kullanımı | `hintUsed`; hamleye eklenmez |
| Reward zaten açılmış | Tekrar tetiklenmez (eşik karşılaştırması) |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/solver.ts`, `model/scoring.ts` | par/yıldız |
| `pages/tetro-slot-hub/lib/progress.ts` | kayıt |
| `entities/skill/model/skill.ts` | SKILL_REWARDS.zeka |

## 8. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Eylem | Sonuç |
|:------|:------|:------|
| `playing` | `rotateReel(i, ±1)` | `playing`; `moves+1`; dairesel index (kullanılmış/sıra dışı kolda no-op) |
| `playing` | place parça | geçerli → `placed+` (rotasyon seçilen aday varyantından); `out-of-bounds`/`collision` → no-op; her kol en fazla bir parça |
| `playing` | undo | son parça kaldırılır, kolu serbest kalır; `sira` sırası/son kolu açılır |
| `playing` | confirm (<4 dolu) | no-op / pasif |
| `playing` | confirm (4 dolu, yanlış) | `playing`; `wrongConfirms+1`, `moves+1` |
| `playing` | confirm (4 dolu, doğru) | `victory`; tek `saveRequested` |
| `victory` | continue/new level | seviye+1; `playing` |

**Hata kategorileri:** `out-of-bounds`, `collision`, `invalid-reel` (kullanılmış/sıra dışı kol, no-op), `wrong-confirm` (rapor/ses), `corrupt-checkpoint` (varsayılan). Manuel rotasyon komutu yoktur; parça rotasyonu aday varyantından gelir.

**Limitler:** Tek modül örneği; aynı anda tek shell. Parça kütüphanesi 7 tür; benzersiz rotasyon varyantı 19; kademe 3; mod 3; kol 4; çözüm yolu 1–2.

## 9. Başarı Kriterleri (SC-x)

| Kod | Kriter | Ölçüm |
|:----|:--------|:------|
| SC-1 | `model/` katmanı saf: Pixi/DOM/React import 0 | grep + kod inceleme |
| SC-2 | 200 tohumlu seviyede %100 makara garantisi + %100 solver doğrulaması + her seviyede tam 1 veya 2 çözüm yolu | unit (generator/solver) |
| SC-3 | 1000 rastgele yerleşimde sınır/çakışma invariant'ları; rotasyon yalnız aday varyantından | property test |
| SC-4 | `bun run check` yeşil | CI |
| SC-5 | Home → TetroSlot → oyna → zafer → save tek akış | e2e |
| SC-6 | Lazy chunk: ana bundle `tetro-slot` kodu içermez | build çıktısı |
| SC-7 | Responsive 6 viewport: taşma/negatif koordinat yok | unit/e2e |
| SC-8 | Rotasyon değişimi yalnız makara adayında; yerleşik parça döndürülemez | unit + kod inceleme |

## 10. Aşama Eşlemesi (iş akışı)

| Aşama | Ürün |
|:------|:-----|
| 1. SPEC | Bu doküman |
| 2. SÖZLEŞME + TEST | T-2..T-7 model RED testleri (types/pieces/rng/generator/board/game/solver/scoring/hints) |
| 3. IMPL | T-8..T-12 module + UI + hub + catalog/i18n/icon/reward |
| 4. REVIEW | T-13 check + §A/§B bu dokümana eklenir |

## 11. Açık Kararlar

| # | Konu | Durum |
|:--|:-----|:------|
| A1 | `pieces.ts` TetroVizyon'dan import mu kopya mı? K16 kopya diyor; tek kaynak shared/games içi modüle taşınırsa kapanır | T-2'de kapanır |
| A2 | Üç mod kullanıcı onayı; `sira` yeni tanımı (sıralı kol 0→3, undo son kolu açar) — manuel rotasyon kalkınca eski kilit anlamı boşa düştü | ✅ KAPANDI (2026-12-28 onay) — sıralı kol; T-5'te uygulanır |
| A3 | Zor tahta ölçüsü (`6×6 + sıkı silüet`) | Solver testiyle kalibre edilir (T-4/T-6) |
| A4 | `sira` sıra kuralı basit `mode === "sira"` mi, rules portu mu? | Önce basit; sızarsa T-5'te yeniden değerlendirilir |
| A5 | Ses: WebAudio synth yeterli mi, asset bundle gerekli mi? | T-9'da kapanır |
| A6 | Çözüm yolu sayısı kademe dağılımı: 1–2 serbest mi (öneri: her kademede kabul), yoksa `kolay` 2 · `orta` 1–2 · `zor` 1 mi? | ✅ KAPANDI (2026-12-28 onay) — her kademede 1–2 serbest; T-4'te uygulanır |

## 12. İleri İş (bu pakette YAPILMAZ)

1. Puan sıralaması/leaderboard ve zamanlayıcı yarışı.
2. Satır/sütun temizleme (K15).
3. Reklam/kasa spin shader ve parçanın pixel serbest konumlanması.
4. Uzman kademe (`uzman` tierMult skill sistemi mevcut; oyun kademesi değil).
5. Çok oyuncu / günlük turnuva.

## 13. T Görev Özeti

| T | Görev | Bağımlılık | Durum |
|:--|:------|:-----------|:------|
| T-1 | SPEC onay kapısı | — | ✅ 2026-12-28 |
| T-2 | `model/types.ts`, `tiers.ts`, `pieces.ts` (benzersiz rotasyon varyantları) + RED testler | T-1 | ✅ |
| T-3 | `rng.ts` + deterministik test | T-2 | ✅ |
| T-4 | `generator.ts` RED → GREEN (makara garantisi + 1–2 çözüm yolu) + `board.ts` RED → GREEN | T-3 | ✅ |
| T-5 | `game.ts` RED → GREEN (state machine, place/undo/confirm, mod kuralları; rotasyon komutu yok) | T-4 | ✅ |
| T-6 | `solver.ts` RED → GREEN (exact-cover + çözüm yolu sayımı 1–2 + par) | T-5 | ✅ |
| T-7 | `scoring.ts` + `hints.ts` RED → GREEN | T-6 | ✅ |
| T-8 | `index.ts` IGameModule + save/event + module.test.ts | T-7 | ✅ |
| T-9 | `ui/` stage: makara, tahta, mandal, HUD, ses | T-8 | ✅ |
| T-10 | Hub `tetro-slot-hub`: progress + 3 mod + kademe + ders | T-8 | ✅ |
| T-11 | Catalog/i18n/icon/registerGame/route | T-10 | ✅ |
| T-12 | `SKILL_REWARDS.zeka` + profil rozeti; `skill.test.ts` boş-sözleşme `toEqual({})` beklentisini yeni eşlemeye günceller | T-11 | ✅ |
| T-13 | `bun run check` + e2e + responsive | T-9..T-12 | ✅ (e2e 19 test; responsive 360px) |

---

## A. DOĞRULAMA (§A)

> Review kapanışında doldurulur (§A/§B — SPEC-SABLONU BÖLÜM 2).

## B. TEST KAPSAMI (§B)

> Review kapanışında doldurulur.