---
status: active
space: architecture
tags: [mimari, oyun, tetro-slot, tetromino, kaplama, skill-reward, spec]
review_date: 2026-12-25
---

# TETROSLOT — SPEC

> **İş akışı aşaması:** 1/5 — SPEC (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** ✏️ Specified — developer onay kapısı bekleniyor; RED test/implementation onaydan sonra başlar.
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [FAZ-SHAPETRIS-ENTEGRASYONU-SPEC](FAZ-SHAPETRIS-ENTEGRASYONU-SPEC.md), [DILLIDUDUK-SPEC](DILLIDUDUK-SPEC.md), [SKILL-SISTEMI-SPEC](SKILL-SISTEMI-SPEC.md), [README §4.4](../README.md), [AGENTS-GAMES](../AGENTS-GAMES.md)

## 1. Amaç ve Bağlam

**TetroSlot** (modül ID: `tetro-slot`) — TetroVizyon’un tetromino kaplama mekaniğini DilliDüdük’ün dört kollu kasa makinesi hissiyle birleştiren orta/üst profilli spatial puzzle oyunudur. Oyuncu dört makara kolundan bir tetromino adayı seçer; parça 5×5 veya 6×6 tahtaya hücre ızgarasında yerleşir, dokunma ile 90° CW döner ve dört parça yerleşince **mandal** basılarak silüet kaplaması onaylanır.

Makinadaki kumar hissi sunumdayken sonuçta şans kaybettirmez: **her makaranın 3–5 adayında o kolun çözüm parçası garantili bulunur**; kalanlar aynı hücre alanını kaplayan çeldiricilerdir. Ana çıktılar puan değil yıldız, seviye ilerlemesi, profil rozeti ve zeka skill 100’den sonra açılan ustalık/rozet gösterimidir.

- **Tür:** Spatial kaplama bulmacası + tetromino + dört kollu makara.
- **Hedef kitle:** Zeka skill’i 100/100’e ulaşmış veya yaklaşan orta profil oyuncu.
- **Oturum:** Bölüm başına ~2–5 dk; tek silüet = tek kasa.
- **Kontroller:** Makara dokunuşu/sürükleme; parça sürükle-bırak; parçaya dokununca 90° CW; geri alma; mandal onayı.
- **Sonuç:** Yıldız (`1–3`), bölüm ilerlemesi, coin/skill, profil rozeti; kayıp yok.

| Katman | Dahil | Hariç |
|:-------|:------|:------|
| Model | parça kütüphanesi, generator, solver, board, game state, scoring, hints | UI çizimi |
| Oyun modülü | `IGameModule` lifecycle, event/save | Hub ekranı |
| App | catalog, i18n, ikon, hub, registerGame, reward rozeti | Skill sistemi iç mekaniği |
| Sunum | ses (WebAudio), makara animasyonu | Reklam/kasa spin shader’ı |

## 2. Kararlar (kullanıcı onaylı plan görüşmesi — 2026-12-25)

| Kod | Karar | Sonuç |
|:----|:------|:------|
| K1 | Mekaniği ne olacak? | Dört makara kolu; her makara 3–5 tetromino adayı; her makarada çözüm parçası garantili |
| K2 | Parça seçimi şansa dayalı mı? | Değil: makara sunum; makara adım sayısı maliyetli, çözüm her kolda mevcut |
| K3 | Tahta/hedef | 16 yeşil hücrelik silüet; tahta 5×5–6×6; hedef dışı hücreler boş; dört parça 16 hücreyi tam kaplar |
| K4 | Yerleştirme kontrolü | Yalnız sınır + çakışma; hücre bazlı doğru/yanlış ışığı YOK; onay mandalla |
| K5 | Üç mod | `siluet` (yeşil hedef görünür, varsayılan), `sayim` (yalnız satır/sütun toplamları), `sira` (parça yerleşince kilitli) |
| K6 | Kademe | `kolay` / `orta` / `zor` |
| K7 | Çeldiriciler | Çözümle aynı hücre alanını kaplayan tetromino varyantları (S/Z, L/J, T/I rotasyon ailesi); farklı hücre sayılı çöp parça yok |
| K8 | İlerleme çıktısı | Puan kasma değil: yıldız + seviye + profil rozeti; ustalık gösterisi zeka reward’u |
| K9 | Hamle tanımı | Kol adımları (±1) + başarısız mandal onayları; yerleştirme/döndürme/geri alma sayılmaz |
| K10 | Par | Solver’ın en düşük toplam kol adımı + 1 mandal onayı |
| K11 | Yıldız | `moves ≤ par` → 3★; `≤ par+2` → 2★; üstü 1★ (DilliDüdük kalıbı) |
| K12 | Kimlik | Ad: TetroSlot; modül `tetro-slot`; hub `tetro-slot-hub`; ikon `kasa-kolu` |
| K13 | Skill etiketleri | `zeka 1.0`, `hafiza 0.4`, `dikkat 0.3` (`dikkat` mevcut `SkillId`; `gozlem` değil) |
| K14 | Reward | `SKILL_REWARDS.zeka = { gameId: "tetro-slot", threshold: 100 }`; bir kez açılır |
| K15 | Kayıp/temizleme | Kayıp yok; satır/sütun temizleme mekaniği taşınmaz (16 hücre zaten tam kaplanır) |
| K16 | Parça kütüphanesi | Saf tetromino kütüphanesi oyun paketine taşınır/kopyalanır; Shapetris’ten import bağımlılığı kurulmaz (A1 ile kapanır) |

## 3. Mevcut Durum / Kök Nedenler

> Revizyon/analiz SPEC'i değil — bölüm şablondan gerekebilir ama ilk sürümde boş.

## 4. Veri Sözleşmeleri

```ts
export type TetroMode = "siluet" | "sayim" | "sira";
export type TetroTier = "kolay" | "orta" | "zor";
export type PieceId = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type TetroPhase = "playing" | "victory";

export interface PieceDefinition {
  id: PieceId;
  cells: ReadonlyArray<readonly [number, number]>;
  anchor: readonly [number, number];
}

export interface TetroLevel {
  boardSize: 5 | 6;
  target: number[][];  // boardSize × boardSize; 1 = yeşil hedef
  solution: Array<{
    piece: PieceId;
    rotation: 0 | 1 | 2 | 3;
    row: number;
    col: number;
  }>;
  par: number;
  reels: Array<{
    size: number;
    candidates: PieceId[];
    solutionIndex: number;
  }>;
}

export interface PlacedPiece {
  piece: PieceId;
  rotation: 0 | 1 | 2 | 3;
  row: number;
  col: number;
  locked: boolean;  // sira modu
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
  reels: Array<{ candidates: PieceId[]; index: number }>;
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
    types.ts               # TetroMode, TetroTier, PieceId, TetroPhase, TetroSnapshot
    pieces.ts              # 7 tetromino matrisi + rotateCW (saf; TetroVizyon uyumlu)
    tiers.ts               # kol boyu, tahta boyu, kademe kuralları + guard'lar
    rng.ts                 # mulberry32 + seedFromString
    generator.ts           # tohumlu silüet + makara üretimi (çözüm içerir)
    solver.ts              # exact-cover DFS: minimum kol adımı + par
    board.ts               # hücre ızgarası, sınır/çakışma, rotate/undo geometrisi
    game.ts                # create/rotateReel/place/undo/confirm/snapshot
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
4. Ses/WebAudio yalnız `ui/audio.ts`; model event/komodası üretir.
5. Kayıt (localStorage) yalnız hub `lib/progress.ts`; model saf `toSnapshot` döner.
6. Solver ile generator ayrık: generator çözüm üretir, solver ayrı sözleşmeyle doğrular + par hesaplar; generator solver'a bağımlı test fixture'ı kullanabilir.

## 7. Use Case'ler

### 7.1 UC-1 — Kasa kollarından parça seçme

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**
- dahil: dört kol, makara dairesel ±1 adım, kol başına 3–5 aday, çözüm parçası garantisi.
- hariç: çoklu kol aynı anda açık, kol kilidi, kol sayısı değişimi.

**Akış:**
1. Seviye açılır; her kolda `reels[i].candidates` görünür, aktif indeks işaretli.
2. Oyuncu kol oku/dokunuşla `rotateReel(i, ±1)` çağırır; indeks dairesel döner.
3. Her adımda `moves +1` (K9).

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-1.1 | Game MUST `IGameModule` sözleşmesini karşılasın: lazy chunk, `mount/unmount/dispose`, `subscribe`, `getSnapshot`, `victory` + `saveRequested` + `tutorialRequested` eventleri | AK-1 |
| FR-1.2 | Katalog MUST `tetro-slot` kaydı içersin: ad/desc TR/EN/RU, ikon `kasa-kolu`, skills `zeka 1.0 / hafiza 0.4 / dikkat 0.3` | AK-1 |

**Kabul Senaryoları (GWT):**
1. **AK-1.1 — GIVEN** tohumlu seviye üretildi **WHEN** her kol makarası incelenir **THEN** her kolda çözüm parçalarından en az biri vardır.
2. **AK-1.2 — GIVEN** katalog **WHEN** `GAME_CATALOG` incelenir **THEN** `tetro-slot` kaydı üç skill etiketiyle bulunur.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-1.1 | 200 tohumda her kolda en az bir çözüm parçası | unit (generator) | ⬜ |
| AK-1.2 | Katalog testi kaydı + skill ağırlıklarını görür | unit (catalog) | ⬜ |
| AK-1.3 | Kol adımı daireseldir: `index ±1` sınırlarda saran | unit (game) | ⬜ |

**T Görev Listesi:**
- [ ] T-1: SPEC onay kapısı
- [ ] T-2: types/tiers/pieces + RED testler

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Makara boyu 3 (kolay) | Dairesel adım 0↔1↔2 |
| Aynı parça iki koldaki çözüm | İzinli; parça türü tekrar edebilir |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/generator.ts`, `model/rng.ts` | tohumlu makara + çözüm garantisi |
| `model/tiers.ts` | kol boyu kuralları |

### 7.2 UC-2 — Silüeti kaplama (yerleştirme + rotasyon + geri alma)

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**
- dahil: hücre ızgarasına oturma, sınır/çakışma kontrolü, 90° CW dokunuş rotasyonu, geri alma.
- hariç: pixel serbest konumlanma, hücre bazlı doğru/yanlış ışığı, parça swap.

**Akış:**
1. Makaradan aday parça seçilir, tahtaya hücre bazlı bırakılır (`row, col`).
2. Oyun yalnız sınır dışı + çakışma kontrolü yapar; ikisi de geçmezse yerleşir.
3. Yerleşik parçaya dokunuş 90° CW döndürür; döndürme aynı kontrollerden geçer.
4. Mandal onayına kadar parça geri alınabilir; `sira` modunda yalnız geri alma açar.

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-2.1 | Parça MUST hücre ızgarasına `row/col` ile otursun; serbest koordinat yasak | AK-2.1 |
| FR-2.2 | Yerleştirme MUST yalnız sınır + çakışma kontrolü yapsın; hedef eşleşme bilgisi UI'a sızmasın | AK-2.2 |
| FR-2.3 | Dokunuş MUST 90° CW döndürsün; geçersiz rotasyon parçayı kaldırmasın | AK-2.3 |
| FR-2.4 | Mandal öncesi geri alma MUST parçayı kaldırsın; `sira` kilidini açsın | AK-2.4 |

**Kabul Senaryoları (GWT):**
1. **AK-2.1 — GIVEN** parça kenara taşacak **WHEN** bırakma kontrolü **THEN** sınır hatası döner, parça yerleşmez.
2. **AK-2.2 — GIVEN** iki parça aynı hücreyi tutuşuyor **WHEN** yerleştirme **THEN** çakışma hatası döner.
3. **AK-2.3 — GIVEN** yerleşik parça **WHEN** dokunulur **THEN** rotation `+1 mod 4`; sınır/çakışmaya takılırsa durum değişmez.
4. **AK-2.4 — GIVEN** parça yerleşik **WHEN** geri alma **THEN** hücreler boşalır.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-2.1 | Sınır dışı parça yerleşmez; hata kategorisi `out-of-bounds` | unit (board) | ⬜ |
| AK-2.2 | Çakışan parça yerleşmez; `collision` | unit (board) | ⬜ |
| AK-2.3 | Rotasyon 90° CW; geçersiz rotasyon no-op | unit (board/game) | ⬜ |
| AK-2.4 | Undo parçayı kaldırır; `sira` kilidini açar | unit (game) | ⬜ |
| AK-2.5 | Yerleştirme sırasında hedef karşılaştırması yok (UI'da hücre ışığı yok) | gözle | ⬜ |

**T Görev Listesi:**
- [ ] T-3: `board.ts` RED → GREEN (sınır/çakışma/rotate)
- [ ] T-4: `game.ts` place/undo/rotate RED → GREEN

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Rotasyon boyutu değişen parça (S/Z/I) | Matris çapa merkezli döner; hücreler yeniden hizalanır |
| `sira` modunda yerleşik parça | Kilitli; tek komut undo serbest bırakır |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/board.ts` | geometri safı |
| `model/pieces.ts` | rotasyon matrisleri |
| `model/game.ts` | place/rotate/undo komutları |

### 7.3 UC-3 — Mandal onayı

**Status:** ✏️ Specified (onay bekliyor)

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
- [ ] T-5: confirm + wrongConfirms RED → GREEN
- [ ] T-6: module save/event entegrasyonu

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

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**
- dahil: `siluet` varsayılan; `sayim` satır/sütun toplamları; `sira` kilit kuralı.
- hariç: mod-özel generator/solver.

**Akış:**
1. Hub'da mod seçilir; `TetroMode` module option olur.
2. `siluet`: hedef hücreleri yeşil görünür.
3. `sayim`: hedef gizli; `rowSums`/`colSums` gösterilir (toplam 16 sabit).
4. `sira`: `siluet` + yerleşen parça kilitli; undo kilit açar.

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-4.1 | `sayim` MUST hedef hücrelerini gizlesin; toplam toplamları doğru verisin | AK-4.1 |
| FR-4.2 | `sira` MUST yerleşen parçayı kilitlesin; yalnız undo açsın | AK-4.2 |
| FR-4.3 | Mod farkı MUST yalnız bilgi/kural olsun; generator/solver aynı çekirdek | AK-4.3 |

**Kabul Senaryoları (GWT):**
1. **AK-4.1 — GIVEN** mod `sayim` **WHEN** render **THEN** hedef hücreleri görünmez, satır/sütun toplamları `rowSums/colSums` ile doğru.
2. **AK-4.2 — GIVEN** mod `sira`, parça yerleşik **WHEN** dokunulur **THEN** dönmez; undo serbest bırakır.
3. **AK-4.3 — GIVEN** aynı seed+tier **WHEN** üç mod üretilir **THEN** silüet makara yapısı aynı çekirdek kuraldadır.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-4.1 | Sayım modu toplamları doğru, hücre gizli | unit + gözle | ⬜ |
| AK-4.2 | Sıra modu kilit davranışı | unit | ⬜ |
| AK-4.3 | Modlar tek çekirdek | kod inceleme | ⬜ |

**T Görev Listesi:**
- [ ] T-7: mode kuralları (game + UI bilgi katmanı)

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| `sayim` + tek hücre toplamları | Gösterilebilir; kural değişmez |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/game.ts` | mode davranışı |
| `ui/TetroSlotStage.tsx` | bilgi katmanı |

### 7.5 UC-5 — Par, yıldız, ilerleme ve rozet

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**
- dahil: par hesabı, yıldız, coin/skill, checkpoint/progress, zeka reward rozeti.
- hariç: skill sistemi iç mekaniği, leaderboard.

**Akış:**
1. Solver par'ı hesaplar (K10); seviye açılışında `par` snapshot'ta.
2. Zafer: `starsForMoves(moves, par)` → 1–3★ (K11).
3. Hub save: `levelCoinReward` coin + `skillGains("tetro-slot", tier)` skill.
4. Zeka ≥100: `rewardUnlocked("zeka", zeka)` true → TetroSlot profil rozeti/gösterisi.

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-5.1 | Par MUST solver minimum kol adımları + 1 mandal olsun | AK-5.1 |
| FR-5.2 | Yıldız MUST K11 eşiklerini uygulasın | AK-5.2 |
| FR-5.3 | Kayıt MUST `tetro-slot.checkpoint` + `tetro-slot.progress`; bozuk payload yazmasın | AK-5.3 |
| FR-5.4 | Skill MUST `zeka 1.0 / hafiza 0.4 / dikkat 0.3` ile hesaplanır; modül profile yazmaz | AK-5.4 |
| FR-5.5 | `SKILL_REWARDS.zeka = { gameId: "tetro-slot", threshold: 100 }`; bir kez açılır | AK-5.5 |

**Kabul Senaryoları (GWT):**
1. **AK-5.1 — GIVEN** çözüm **WHEN** solver çalışır **THEN** `par = minKolAdim + 1`.
2. **AK-5.2 — GIVEN** `moves = par, par+1, par+2, par+3` **WHEN** yıldız hesaplanır **THEN** `3, 2, 2, 1`.
3. **AK-5.3 — GIVEN** bozuk checkpoint **WHEN** hub okur **THEN** varsayılan devam; geçersizse yazmaz.
4. **AK-5.5 — GIVEN** zeka 99 **WHEN** zaferle 100 olur **THEN** reward eşlemesi `tetro-slot` açılır (bir kez).

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-5.1 | Par solver ile tutarlı | unit (solver/scoring) | ⬜ |
| AK-5.2 | Yıldız sınırları | unit (scoring) | ⬜ |
| AK-5.3 | Checkpoint/progress bozuk payload | unit (progress) | ⬜ |
| AK-5.4 | Skill kazançları doğru | unit (skillGains) | ⬜ |
| AK-5.5 | Reward bir kez açılır; rozet görünür | unit + gözle | ⬜ |

**T Görev Listesi:**
- [ ] T-8: `solver.ts` RED → GREEN
- [ ] T-9: `scoring.ts` + `hints.ts`
- [ ] T-10: hub progress + reward + rozet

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
| `playing` | `rotateReel(i, ±1)` | `playing`; `moves+1`; dairesel index |
| `playing` | place parça | geçerli → `placed+`; `out-of-bounds`/`collision` → no-op |
| `playing` | rotate parça | geçerli → rotation+1; geçersiz → no-op |
| `playing` | undo | parça kaldırılır; `sira` kilidi açılır |
| `playing` | confirm (<4 dolu) | no-op / pasif |
| `playing` | confirm (4 dolu, yanlış) | `playing`; `wrongConfirms+1`, `moves+1` |
| `playing` | confirm (4 dolu, doğru) | `victory`; tek `saveRequested` |
| `victory` | continue/new level | seviye+1; `playing` |

**Hata kategorileri:** `out-of-bounds`, `collision`, `invalid-rotation` (no-op), `wrong-confirm` (rapor/ses), `corrupt-checkpoint` (varsayılan).

**Limitler:** Tek modül örneği; aynı anda tek shell. Parça kütüphanesi 7 tür; kademe 3; mod 3.

## 9. Başarı Kriterleri (SC-x)

| Kod | Kriter | Ölçüm |
|:----|:--------|:------|
| SC-1 | `model/` katmanı saf: Pixi/DOM/React import 0 | grep + kod inceleme |
| SC-2 | 200 tohumlu seviyede %100 makara garantisi + %100 solver doğrulaması | unit (generator/solver) |
| SC-3 | 1000 rastgele yerleşimde sınır/çakışma invariant'ları | property test |
| SC-4 | `bun run check` yeşil | CI |
| SC-5 | Home → TetroSlot → oyna → zafer → save tek akış | e2e |
| SC-6 | Lazy chunk: ana bundle `tetro-slot` kodu içermez | build çıktısı |
| SC-7 | Responsive 6 viewport: taşma/negatif koordinat yok | unit/e2e |

## 10. Aşama Eşlemesi (iş akışı)

| Aşama | Ürün |
|:------|:-----|
| 1. SPEC | Bu doküman |
| 2. SÖZLEŞME + TEST | T-2..T-10 model RED testleri (generator/solver/board/game/scoring/hints/progress) |
| 3. IMPL | T-11..T-15 UI + hub + catalog/i18n/icon/reward |
| 4. REVIEW | §A/§B bu dokümana eklenir |

## 11. Açık Kararlar

| # | Konu | Durum |
|:--|:-----|:------|
| A1 | `pieces.ts` TetroVizyon'dan import mu kopya mı? K16 kopya diyor; tek kaynak shared/games içi modüle taşınırsa kapanır | T-2'de kapanır |
| A2 | Üç mod kullanıcı onayı | Plan görüşmesi önerisi; K5 onay kapısında doğrulanır |
| A3 | Zor tahta ölçüsü (`6×6 + sıkı silüet`) | Solver testiyle kalibre edilir (T-8) |
| A4 | `sira` kilidi basit `mode === "sira"` mi, rules portu mu? | Önce basit; sızırsa T-4'te yeniden değerlendirilir |
| A5 | Ses: WebAudio synth yeterli mi, asset bundle gerekli mi? | T-11'de kapanır |

## 12. İleri İş (bu pakette YAPILMAZ)

1. Puan sıralaması/leaderboard ve zamanlayıcı yarışı.
2. Satır/sütun temizleme (K15).
3. Reklam/kasa spin shader ve parçanın pixel serbest konumlanması.
4. Uzman kademe (`uzman` tierMult skill sistemi mevcut; oyun kademesi değil).
5. Çok oyuncu / günlük turnuva.

## 13. T Görev Özeti

| T | Görev | Bağımlılık |
|:--|:------|:-----------|
| T-1 | SPEC onay kapısı | — |
| T-2 | `model/types.ts`, `tiers.ts`, `pieces.ts` + RED testler | T-1 |
| T-3 | `rng.ts` + deterministik test | T-2 |
| T-4 | `generator.ts` RED → GREEN (makara garantisi) + `board.ts` RED → GREEN | T-3 |
| T-5 | `game.ts` RED → GREEN (state machine, place/rotate/undo/confirm, mod kuralları) | T-4 |
| T-6 | `solver.ts` RED → GREEN (exact-cover + par) | T-5 |
| T-7 | `scoring.ts` + `hints.ts` RED → GREEN | T-6 |
| T-8 | `index.ts` IGameModule + save/event + module.test.ts | T-7 |
| T-9 | `ui/` stage: makara, tahta, mandal, HUD, ses | T-8 |
| T-10 | Hub `tetro-slot-hub`: progress + 3 mod + kademe + ders | T-8 |
| T-11 | Catalog/i18n/icon/registerGame/route | T-10 |
| T-12 | `SKILL_REWARDS.zeka` + profil rozeti; `skill.test.ts` boş-sözleşme `toEqual({})` beklentisini yeni eşlemeye günceller | T-11 |
| T-13 | `bun run check` + e2e + responsive | T-9..T-12 |

---

## A. DOĞRULAMA (§A)

> Review kapanışında doldurulur (§A/§B — SPEC-SABLONU BÖLÜM 2).

## B. TEST KAPSAMI (§B)

> Review kapanışında doldurulur.