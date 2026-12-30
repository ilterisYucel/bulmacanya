---
status: active
space: architecture
tags: [mimari, oyun, tetro-slot, tetromino, kaplama, skill-reward, spec]
review_date: 2026-12-30
---

# TETROSLOT — SPEC

> **İş akışı aşaması:** 2/5 — SÖZLEŞME + TEST → IMPL (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** ✅ Approved — 2026-12-28 developer onayı; T-2..T-13 build; 2026-12-30 mekanik revizyonu T-14..T-18; 2026-12-30 uzamsal sıra T-19..T-21.
> **Revizyon:** 2026-12-28 — manuel rotasyon kaldırıldı; rotasyon varyasyonları makara adayı; üretim 1–2 çözüm yollu (K17–K18). 2026-12-30 — **mekanik revizyonu** (K19–K21, onaylı plan görüşmesi): Silüet = Onayla-düz geometrik tiling kontrolü (tahta tıklama yok, N/4 geri bildirimli); Sıra = feasibility-aware YERLEŞTİR + `doomed` uyarı şeridi; `undo` yalnız Sayım; par moda bağlı. 2026-12-30 — **uzamsal slot sırası** (K22, onaylı plan görüşmesi — kural A): çözüm yolunun 4 parçası soldan sağa (bant: cx farkı ≤ 1, bant içi yukarıdan aşağıya) dizilir; `reel r` = sıradaki parça; aynı tiling'in slot permütasyonları tekilleştirilir.
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [FAZ-SHAPETRIS-ENTEGRASYONU-SPEC](FAZ-SHAPETRIS-ENTEGRASYONU-SPEC.md), [DILLIDUDUK-SPEC](DILLIDUDUK-SPEC.md), [SKILL-SISTEMI-SPEC](SKILL-SISTEMI-SPEC.md), [README §4.4](../README.md), [AGENTS-GAMES](../AGENTS-GAMES.md)

## 1. Amaç ve Bağlam

**TetroSlot** (modül ID: `tetro-slot`) — TetroVizyon’un tetromino kaplama mekaniğini DilliDüdük’ün dört kollu kasa makinesi hissiyle birleştiren orta/üst profilli spatial puzzle oyunudur. TetroVizyon’dan farklı olarak oyuncu parçayı döndürmez: her makaranın 3–5 adayı **rotasyon varyantlarıdır** (`piece + rotation`). Oyuncu silüete uyan varyantı kolları çevirerek seçer, parça 5×5 veya 6×6 tahtaya hücre ızgarasında yerleşir ve dört parça yerleşince **mandal** basılarak silüet kaplaması onaylanır.

Makinadaki kumar hissi sunumdayken sonuçta şans kaybettirmez: **her makaranın adaylarında o kolun çözüm varyantı garantili bulunur**; kalanlar aynı 4 hücre alanını kaplayan rotasyon/ayna varyantlarıdır. Generator her silüeti **1 veya 2 çözüm yollu** olacak şekilde solver ile doğrular; oyuncu aday kombinasyonlarını denemez, görsel zekâsıyla şekli oluşturan varyantları ve yerleşimi bulur. Ana çıktılar puan değil yıldız, seviye ilerlemesi, profil rozeti ve zeka skill 100’den sonra açılan ustalık/rozet gösterimidir.

- **Tür:** Spatial kaplama bulmacası + tetromino + dört kollu makara.
- **Hedef kitle:** Zeka skill’i 100/100’e ulaşmış veya yaklaşan orta profil oyuncu.
- **Oturum:** Bölüm başına ~2–5 dk; tek silüet = tek kasa.
- **Kontroller:** Makara dokunuşu/sürükleme; Silüet: **Onayla** (hep açık, tiling kontrolü — tahta tıklama yok); Sayım: hücre dokunuşu + mandal onayı; Sıra: **YERLEŞTİR** (otomatik yerleşim). Geri alma yalnız Sayım. Manuel rotasyon yoktur (rotasyon makara adayından gelir).
- **Sonuç:** Yıldız (`1–3`), bölüm ilerlemesi, coin/skill, profil rozeti; kayıp yok.

| Katman | Dahil | Hariç |
|:-------|:------|:------|
| Model | parça kütüphanesi, generator, solver, board, game state, scoring, hints | UI çizimi |
| Oyun modülü | `IGameModule` lifecycle, event/save | Hub ekranı |
| App | catalog, i18n, ikon, hub, registerGame, reward rozeti | Skill sistemi iç mekaniği |
| Sunum | ses (WebAudio), makara animasyonu | Reklam/kasa spin shader’ı |

## 2. Kararlar (kullanıcı onaylı plan görüşmesi — 2026-12-25; revize 2026-12-28; mekanik revizyonu 2026-12-30)

| Kod | Karar | Sonuç |
|:----|:------|:------|
| K1 | Mekaniği ne olacak? | Dört makara kolu; her makara 3–5 tetromino rotasyon varyantı adayı; her makarada çözüm varyantı garantili; her kol bir parça sağlar |
| K2 | Parça seçimi şansa dayalı mı? | Değil: makara sunum; makara adım sayısı maliyetli, çözüm her kolda mevcut |
| K3 | Tahta/hedef | 16 yeşil hücrelik silüet; tahta 5×5–6×6; hedef dışı hücreler boş; dört parça 16 hücreyi tam kaplar |
| K4 | Yerleştirme kontrolü | *(rev. 2026-12-30)* Hücre dokunuşuyla yerleştirme yalnız `sayim`; kontrol sınır + çakışma. Silüet/Sıra otomatik yerleşir (K19/K20) |
| K5 | Üç mod | `siluet` (yeşil hedef görünür, varsayılan), `sayim` (yalnız satır/sütun toplamları), `sira` (siluet + sıralı kol: yalnız sıradaki boş kol aktif; **YERLEŞTİR** otomatik yerleştirir, parça kilitli) |
| K6 | Kademe | `kolay` / `orta` / `zor` |
| K7 | Çeldiriciler | Aynı 4 hücre alanını kaplayan, görsel olarak benzersiz tetromino rotasyon varyantları (çözüm parçasının diğer rotasyonları ve ayna/akraba ailesi S/Z, L/J, T/I); simetrik rotasyon tekrarı ve farklı hücre sayılı çöp parça yok |
| K8 | İlerleme çıktısı | Puan kasma değil: yıldız + seviye + profil rozeti; ustalık gösterisi zeka reward’u |
| K9 | Hamle tanımı | *(rev. 2026-12-30)* Kol adımları (±1) + yanlış onaylar (siluet); yerleştirme/geri alma/reset sayılmaz |
| K10 | Par | *(rev. 2026-12-30)* Solver’ın tüm çözüm yolları içindeki en düşük toplam kol adımı **+ 1 mandal** (siluet/sayim) veya **+ 4 YERLEŞTİR** (sira); mod `generateLevel`'a geçer |
| K11 | Yıldız | `moves ≤ par` → 3★; `≤ par+2` → 2★; üstü 1★ (DilliDüdük kalıbı) |
| K12 | Kimlik | Ad: TetroSlot; modül `tetro-slot`; hub `tetro-slot-hub`; ikon `kasa-kolu` |
| K13 | Skill etiketleri | `zeka 1.0`, `hafiza 0.4`, `dikkat 0.3` (`dikkat` mevcut `SkillId`; `gozlem` değil) |
| K14 | Reward | `SKILL_REWARDS.zeka = { gameId: "tetro-slot", threshold: 100 }`; bir kez açılır |
| K15 | Kayıp/temizleme | Kayıp yok; satır/sütun temizleme mekaniği taşınmaz (16 hücre zaten tam kaplanır). `doomed` (K20) kayıp değil — puan/yıldız cezası |
| K16 | Parça kütüphanesi | Saf tetromino kütüphanesi oyun paketine taşınır/kopyalanır; Shapetris’ten import bağımlılığı kurulmaz (A1 ile kapanır) |
| K17 | Rotasyon | Oyuncu parçayı döndürmez; farklı rotasyon varyasyonları makara adayı olarak sunulur (TetroVizyon’daki dokun-90°-döndür kaldırıldı) |
| K18 | Çözüm yolu | Generator her seviyeyi 1 veya 2 çözüm yollu üretir; solver tüm çözüm yollarını sayar, 1–2 dışını reddeder; her yol dört koldan birer aday varyantı + yerleşimlerden oluşur. *(`solutionPaths` yalnız generator + ipucu — runtime kararlar K19/K20 geometrisi bağımsız)* |
| K19 | **Silüet akışı** *(rev. 2026-12-30)* | Tahta tıklama yok; **Onayla hep açık**: seçili 4 varyantın (rotasyon sabit) 16 hücreyi **geometrik exact-cover** kontrolü — runtime `tileWith`; `solutionPaths`'e bakılmaz → kullanıcının kendi bulduğu alternatif kombinasyon asla yanmaz. Doğru → parçalar **tek tek** yerleşir (reel 0→3 animasyon) + zafer. Yanlış → `wrongConfirms+1`, `moves+1` + **"N/4 çark doğru"** Mastermind ışığı (N = seçimin her kolu için bir tam kaplama var mı sayımı) |
| K20 | **Sıra akışı** *(rev. 2026-12-30)* | 5. slot **YERLEŞTİR**: **feasibility-aware** otomatik yerleşim — "kalan çarkların aday havuzuyla tamamlanabilirliği koruyan ilk kutu" → doğru kombinasyon şansız sıralamayla yanmaz. Tamamlanabilirlik bozulur → parça **ilk geometrik uygun kutuya** düşer + **`doomed`**: kalıcı uyarı şeridi ("Çözülemez kaldı — Yeniden Başla"), çarklar kilitli, boş hedef hücreler işaretli; `resetBoard` aynı silüeti sıfırlar (sayaçlar sıfırlanır; ⟳ hâlâ yeni seviye). Hiç geometrik kutu yoksa parça düşmez, yine `doomed`. 4. parça silüeti tamamlarsa **otomatik zafer** (Onayla yok) |
| K21 | **Geri alma** *(rev. 2026-12-30)* | `undo` yalnız `sayim` (sahne-içi buton modlu); siluet/sira'da yok |
| K22 | **Uzamsal slot sırası** *(yeni 2026-12-30, onaylı kural A)* | Çözüm yolunun 4 parçası gelecekleri kutuya göre **soldan sağa** dizilir: `cx = minSütun+maxSütun` farkı > 1 → yeni bant; bantlar `cx` artan; bant içi `cy = minSatır+maxSatır` artan (yukarıdan aşağıya). Reel r = sıradaki parça → siluet'te 0. slot en soldaki parça, sira'da YERLEŞTİR soldan sağa akar. Uzamsal sıra sonrası **aynı geometrik tiling'in slot permütasyonu kopyaları tekilleştirilir** (`solutionPaths` ≤ 2 korunur). Solver/runtime değişmez (K19/K20 kararları `solutionPaths`'e bakmaz) |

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
  /** sira: YERLEŞTİR tamamlanabilirliği bozdu → uyarı şeridi (K20). */
  doomed: boolean;
  /** siluet: son yanlış onayın Mastermind ışığı (N/4; null = hiç yanlış onay yok). */
  wrongMatch: number | null;
}
```

**API ekleri (K19–K21):** `TetroApi.placeNext()` (sıra: feasibility-aware otomatik yerleşim), `TetroApi.resetBoard()` (doomed kurtarma — aynı seviye, sayaçlar sıfırlanır); `place`/`undo` fiilen `sayim`'e iner. Solver ekleri: `tileWith(target, variants)` (sabit varyant exact-cover) + `matchCount(target, variants)` (N/4 ışığı).

**Generator ekleri (K22):** `spatialOrder(path)` — çözüm yolunu soldan sağa (bant: cx farkı ≤ 1, bant içi cy) dizer; hintPaths slot-permutasyon dedupe'sı.

## 5. Mimari

```text
apps/games/src/tetro-slot/
  index.ts                 # TetroSlotModule: IGameModule + lifecycle + save/event
  model/
    types.ts               # TetroMode, TetroTier, PieceId, TetroVariant, TetroSolutionPath, TetroSnapshot
    pieces.ts              # 7 tetromino matrisi + rotateCW + benzersiz rotasyon varyantları (saf; TetroVizyon uyumlu)
    tiers.ts               # kol boyu, tahta boyu, kademe kuralları + guard'lar
    rng.ts                 # mulberry32 + seedFromString
    generator.ts           # tohumlu silüet + rotasyon varyantı makara üretimi; 1–2 çözüm yolu (solver doğrular); par moda bağlı (K10); spatialOrder + dedupe (K22)
    solver.ts              # exact-cover DFS: tüm çözüm yollarını say (1–2 kabul) + tileWith (sabit varyant tiling, K19) + matchCount (N/4 ışığı) + feasibility (K20)
    board.ts               # hücre ızgarası, sınır/çakışma, yerleşim/undo geometrisi (rotasyon komutu yok)
    game.ts                # create/rotateReel/place(sayim)/placeNext(sira)/undo(sayim)/confirm/resetBoard/hint/snapshot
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
7. Runtime geometri bağımsız (K19/K20): Onayla/YERLEŞTİR kararları `solutionPaths`'e **bakmaz** — `tileWith`/feasibility runtime hesaplanır; `solutionPaths` yalnız generator kabulü + ipucu içindir. Böylece generator'ın saymadığı kullanıcı çözümü asla yanmaz.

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
| `model/generator.ts`, `model/rng.ts` | tohumlu makara + çözüm varyantı ve 1–2 çözüm yolu garantisi; `spatialOrder` + dedupe (K22) |
| `model/tiers.ts` | kol boyu kuralları |
| `model/solver.ts` | çözüm yolu sayımı + par doğrulaması (yol çıktısı — K22'de değişmez) |

### 7.2 UC-2 — Yerleştirme (mod-özel: hücre dokunuşu / Onayla / YERLEŞTİR)

**Status:** ✅ Approved (2026-12-28; revize 2026-12-30 — K19/K20/K21 + K22)

**Kapsam:**
- dahil: `sayim` hücre dokunuşu + sınır/çakışma kontrolü + geri alma; `siluet` Onayla-düz geometrik tiling + toplu yerleşim; `sira` feasibility-aware otomatik yerleşim + `doomed` + `resetBoard`; K22 uzamsal slot sırası (yollar soldan sağa, bant içi yukarıdan aşağıya).
- hariç: pixel serbest konumlanma, parça swap, manuel parça rotasyonu (K17).

**Akış:**
1. **`sayim`:** Aktif kolun o anki aday varyantı tahtaya hücre bazlı bırakılır (`row, col`); yalnız sınır + çakışma kontrolü; mandal öncesi geri alınabilir; `sira` kilidi mantığı yok.
2. **`siluet` (K19):** Tahta tıklama yoktur. Onayla (hep açık) → seçili 4 varyant `tileWith` ile 16 hücreyi tam kaplıyor mu? Evet → parçalar tek tek yerleşir (reel 0→3) + `victory`. Hayır → `wrongConfirms+1`, `moves+1`, `wrongMatch` = N/4 ışığı.
3. **`sira` (K20):** YERLEŞTİR → aktif kolun aday varyantı için "kalan çarkların havuzuyla tamamlanabilirliği koruyan" ilk kutu bulunca yerleşir. Hiç tamamlanabilir kutu yoksa parça ilk **geometrik** uygun kutuya düşer + `doomed=true` (hiç geometrik kutu yoksa parça düşmez). `doomed` iken çarklar kilitli, uyarı şeridi görünür; `resetBoard` aynı silüeti sıfırlar. 4. parça silüeti tamamlarsa otomatik `victory`.
4. Her kol en fazla bir parça sağlar; yerleşen parça kilitlidir (siluet/sira geri almasız — K21).

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-2.1 | Parça MUST hücre ızgarasına `row/col` ile otursun; serbest koordinat yasak | AK-2.1 |
| FR-2.2 | `sayim` yerleştirmesi MUST yalnız sınır + çakışma kontrolü yapsın | AK-2.2 |
| FR-2.3 | Yerleşen parçanın rotasyonu MUST seçilen makara adayından gelmeli; rotasyon komutu YOK | AK-2.3 |
| FR-2.4 | `undo` MUST parçayı kaldırsın; **yalnız `sayim`** sahnesinde butonulur (model komutu kalır, UI modlu) | AK-2.4 |
| FR-2.5 | `siluet` Onayla MUST seçili varyantları `tileWith` ile geometrik doğrulasın — `solutionPaths`'e bakmasın (alternatif çözüm kazanır) | AK-2.5 |
| FR-2.6 | `sira` placeNext MUST tamamlanabilirliği koruyan ilk kutuyu seçsin; bozuluyorsa ilk geometrik kutu + `doomed` | AK-2.6 |
| FR-2.7 | `doomed` MUST kalıcı olsun: çarklar kilitli + uyarı şeridi + boş hedef hücreler işaretli; `resetBoard` aynı seviyeyi sıfırlasın (sayaçlar 0) | AK-2.7 |
| FR-2.8 | K22: `solutionPaths` her MUST soldan sağa dizilsin — bant içi `cy` artan, bantlar `cx` artan; aynı tiling'in slot permütasyonları MUST tekil olsun | AK-2.8 |

**Kabul Senaryoları (GWT):**
1. **AK-2.1 — GIVEN** parça kenara taşacak **WHEN** bırakma **THEN** `out-of-bounds`; parça yerleşmez.
2. **AK-2.2 — GIVEN** iki parça aynı hücreyi tutuşuyor **WHEN** bırakma **THEN** `collision`.
3. **AK-2.5 — GIVEN** 2 çözüm yollu seviye + kullanıcı kendi alternatif kombinasyonunu seçti **WHEN** Onayla **THEN** `victory` (solutionPaths'te olmasa da).
4. **AK-2.6 — GIVEN** aktif parça yalnız tamamlanabilirliği bozan kutuya sığıyor **WHEN** YERLEŞTİR **THEN** parça o kutuya düşer + `doomed=true`; doğru kombinasyonda hiçbir adımda `doomed` olmaz.
5. **AK-2.7 — GIVEN** `doomed` **WHEN** resetBoard **THEN** aynı silüet + `placed=[]` + `moves=0` + `wrongConfirms=0` + çarklar başlangıç indeksi.
6. **AK-2.8 — GIVEN** 3 kademe × 30 tohum **WHEN** her `solutionPaths` incelenir **THEN** her yol soldan sağa (bant cx ≤ 1 fark, bant içi cy artan) dizilidir ve iki yol aynı tiling permütasyonu değildir.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-2.1 | Sınır dışı parça yerleşmez; `out-of-bounds` | unit (board) | ⬜ |
| AK-2.2 | Çakışan parça yerleşmez; `collision` | unit (board) | ⬜ |
| AK-2.3 | Rotasyon yalnız aday varyantından | unit (game) | ⬜ |
| AK-2.4 | Undo parçayı kaldırır (sayim sahnesinde) | unit (game) + gözle | ⬜ |
| AK-2.5 | Alternatif kombinasyon Onayla ile kazanır; yanlış onayda N/4 ışığı | unit (game) | ⬜ |
| AK-2.6 | Feasibility-aware ilk kutu; doomed dalı (geometrik-var + geometrik-yok) | unit (game/solver) | ⬜ |
| AK-2.7 | resetBoard aynı seviyeyi sıfırlar; doomed kilitleri | unit (game) | ⬜ |
| AK-2.8 | K22: yollar soldan sağa dizili + tekil (bant kuralı + dedupe) | unit (generator) | ⬜ |

**T Görev Listesi:**
- [x] T-4: `board.ts` RED → GREEN
- [x] T-5: `game.ts` place/undo RED → GREEN
- [x] T-15: `solver.tileWith`/`matchCount`/feasibility + `game.confirm(siluet)`/`placeNext`/`resetBoard` RED → GREEN
- [ ] T-20: K22 spatial-order + dedupe invariant testleri (3 tier × 30 tohum) RED → GREEN

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Aynı parça iki koldaki çözüm | İzinli; runtime tiling'da kopya varyant ayrı parça sayılır |
| `sira` + hiç geometrik kutu yok | Parça düşmez; yine `doomed` |
| `siluet` + Onayla yanlış | `wrongConfirms+1` + N/4 ışığı; tahta boşa döner (parça yerleşmez) |
| `doomed` + ipucu | İpucu çarkı kilitlenmez (rotateReel no-op); ipucu zaten kullanılmıştır |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/board.ts` | geometri safı (sınır/çakışma) |
| `model/solver.ts` | tileWith + matchCount + feasibility |
| `model/game.ts` | place/placeNext/confirm/undo/resetBoard komutları |

### 7.3 UC-3 — Onay / yerleştir (5. slot)

**Status:** ✅ Approved (2026-12-28; revize 2026-12-30)

**Kapsam:**
- dahil: siluet Onayla (hep açık) + tiling doğrulaması + N/4 ışığı + toplu yerleşim animasyonu; sayim mandalı (4 parça doluluk kapısı); sira YERLEŞTİR (doomed dışında hep açık); zaferde tek `saveRequested`.
- hariç: onay history'i, animasyon süresi sözleşmesi.

**Akış:**
1. **`siluet`:** Onayla her an aktif → `tileWith` → doğru: parçalar tek tek yerleşir + `victory`; yanlış: `wrongConfirms+1`, `moves+1`, `wrongMatch=N/4` (sarsıntı + buzz + ışık).
2. **`sayim`:** 4 parça yerleşmeden mandal pasif; onay `isSolved` → `victory`, değilse `wrongConfirms+1`, `moves+1`.
3. **`sira`:** YERLEŞTİR → K20 akışı; Onayla yoktur.

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-3.1 | Siluet Onayla MUST hep aktif olsun (doluluk kapısı YOK); sayim mandalı MUST 4 parça doluluğunda açılsın | AK-3.1 |
| FR-3.2 | Zafer MUST tek `saveRequested {mode,tier,levelNo+1,completed:true}` yayınlasın | AK-3.2 |
| FR-3.3 | Yanlış onay MUST kayıp değil; `wrongConfirms+1` + rapor/ses + siluet'te N/4 | AK-3.3 |
| FR-3.4 | Siluet doğru onay MUST 4 parçayı **tek state geçişinde** yerleştirmiş olsun (animasyon UI'da reel sırasıyla) | AK-3.4 |

**Kabul Senaryoları (GWT):**
1. **AK-3.1 — GIVEN** mod siluet, 0 parça yerleşik **WHEN** Onayla **THEN** aktif (tiling denemesi).
2. **AK-3.2 — GIVEN** zafer **WHEN** olay dinlenir **THEN** tek `saveRequested`.
3. **AK-3.3 — GIVEN** yanlış onay **WHEN** snapshot okunur **THEN** `wrongMatch` ∈ 1..3 (4 olsaydı zafer olurdu).

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-3.1 | Siluet Onayla kapısız; sayim mandalı kapılı | unit (game) | ⬜ |
| AK-3.2 | Tek saveRequested | unit (module) | ⬜ |
| AK-3.3 | Yanlış onay sayaç + N/4 | unit (game) | ⬜ |
| AK-3.4 | Doğru onay = 4 placed + victory | unit (game) | ⬜ |

**T Görev Listesi:**
- [x] T-5: confirm + wrongConfirms
- [x] T-8: module save/event
- [ ] T-16: siluet Onayla + N/4 + sira YERLEŞTİR RED → GREEN

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Aynı yanlış onay üst üste | `wrongConfirms` artar; N/4 yeniden hesaplanır |
| Zafer sonrası 5. slot | Pasif; yeni seviye/continue |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/game.ts` | confirm/placeNext state machine |
| `ui/TetroSlotStage.tsx` | 5. slot + N/4 + doomed şeridi + animasyon |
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
4. `sira`: `siluet` + kollar sırayla (0→3): yalnız sıradaki boş kol aktif; **YERLEŞTİR** otomatik yerleştirir (K20); yerleşen parça kilitli; undo YOK.

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-4.1 | `sayim` MUST hedef hücrelerini gizlesin; satır/sütun toplamlarını doğru versin | AK-4.1 |
| FR-4.2 | `sira` MUST kolları 0→3 sırasıyla kullanmaya zorlasın: yalnız sıradaki boş kol çevrilir/yerleştirilir, sıra dışı no-op; `doomed` iken dönüşler de no-op | AK-4.2 |
| FR-4.3 | Mod farkı MUST yalnız bilgi/kural olsun; generator/solver aynı çekirdek | AK-4.3 |

**Kabul Senaryoları (GWT):**
1. **AK-4.1 — GIVEN** mod `sayim` **WHEN** render **THEN** hedef hücreleri görünmez, satır/sütun toplamları `rowSums/colSums` ile doğru.
2. **AK-4.2 — GIVEN** mod `sira`, 0. kol boş **WHEN** 1. kol çevrilmek istenir **THEN** no-op; 0. kol YERLEŞTİRılınca 1. kol aktif olur; `doomed` iken dönüşler no-op.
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
| FR-5.1 | Par MUST solver'ın tüm çözüm yolları içindeki minimum toplam kol adımı **+ 1 mandal** (siluet/sayim) veya **+ 4 YERLEŞTİR** (sira) olsun (başlangıç indekslerinden) | AK-5.1 |
| FR-5.2 | Yıldız MUST K11 eşiklerini uygulasın | AK-5.2 |
| FR-5.3 | Kayıt MUST `tetro-slot.checkpoint` + `tetro-slot.progress`; bozuk payload yazmasın | AK-5.3 |
| FR-5.4 | Skill MUST `zeka 1.0 / hafiza 0.4 / dikkat 0.3` ile hesaplanır; modül profile yazmaz | AK-5.4 |
| FR-5.5 | `SKILL_REWARDS.zeka = { gameId: "tetro-slot", threshold: 100 }`; bir kez açılır | AK-5.5 |

**Kabul Senaryoları (GWT):**
1. **AK-5.1 — GIVEN** 1 veya 2 çözüm yollu seviye **WHEN** solver çalışır **THEN** `par = min(toplam kol adımı) + 1` (siluet/sayim) veya `+ 4` (sira) — tüm çözüm yolları arasında.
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
| `playing` | `rotateReel(i, ±1)` | `playing`; `moves+1`; dairesel index (kullanılmış/sıra dışı/`doomed`/ipucu-kilitli kolda no-op) |
| `playing` (sayim) | place parça | geçerli → `placed+` (rotasyon seçilen aday varyantından); `out-of-bounds`/`collision` → no-op; siluet/sira'da hücre tıklaması UI'da yoktur |
| `playing` (sayim) | undo | son parça kaldırılır, kolu serbest kalır |
| `playing` (siluet) | confirm (hep açık) | `tileWith` geçerli → 4 parça yerleşir + `victory`; değil → `wrongConfirms+1`, `moves+1`, `wrongMatch=N/4` |
| `playing` (sayim) | confirm (<4 dolu) | no-op / pasif |
| `playing` (sayim) | confirm (4 dolu, yanlış) | `playing`; `wrongConfirms+1`, `moves+1` |
| `playing` (sira) | placeNext | tamamlanabilir kutu → yerleşir (4. parçada silüet tammsa `victory`); bozuldu → ilk geometrik kutu + `doomed`; geometrik kutu yok → yalnız `doomed` |
| `doomed` | `resetBoard` | aynı seviye; `placed=[]`, `moves=0`, `wrongConfirms=0`, `doomed=false`, çarklar başlangıç indeksi (`hintUsed` korunur) |
| `victory` | continue/new level | seviye+1; `playing` |

**Hata kategorileri:** `out-of-bounds`, `collision`, `invalid-reel` (kullanılmış/sıra dışı kol, no-op), `wrong-confirm` (rapor/ses/N-4 ışığı), `doomed` (kalıcı uyarı — hata değil durum), `corrupt-checkpoint` (varsayılan). Manuel rotasyon komutu yoktur; parça rotasyonu aday varyantından gelir.

**Limitler:** Tek modül örneği; aynı anda tek shell. Parça kütüphanesi 7 tür; benzersiz rotasyon varyantı 19; kademe 3; mod 3; kol 4; çözüm yolu 1–2. Runtime tiling/feasibility derinlik ≤4 parça, ≤16+ hücre — mikrosaniye mertebesi (cap'li tam sayım).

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
| T-14 | SPEC revizyonu (K19–K21) — bu doküman | — | ✅ 2026-12-30 |
| T-15 | `solver.ts`: `tileWith` + `matchCount` + feasibility (`findCoverings`) RED → GREEN | T-14 | ✅ 2026-12-30 |
| T-16 | `game.ts` + `types.ts` + `generator.ts`: siluet confirm tiling + N/4, `placeNext` + `doomed` + `resetBoard`, hint siluet, par moda bağlı, `place` sayim-guard RED → GREEN | T-15 | ✅ 2026-12-30 |
| T-17 | `index.ts` API (`placeNext`/`resetBoard`) + Stage UI (5. slot modlu, doomed şeridi, N/4, toplu yerleşim animasyonu, undo modlu) + strings/tutorial | T-16 | ✅ 2026-12-30 |
| T-18 | e2e yeniden yazım (siluet spin→onay / sira spin→yerleştir akışları) + `bun run check` + README | T-17 | ✅ 2026-12-30 (e2e 22/22) |
| T-19 | SPEC revizyonu (K22 uzamsal sıra) — bu doküman | — | ✅ 2026-12-30 |
| T-20 | `generator.ts`: `spatialOrder` + dedupe + K22 invariant testleri (3 tier × 30 tohum) RED → GREEN | T-19 | ✅ 2026-12-30 |
| T-21 | `bun run check` + e2e + README 0.71 | T-20 | ✅ 2026-12-30 |

---

## A. DOĞRULAMA (§A)

> Review kapanışında doldurulur (§A/§B — SPEC-SABLONU BÖLÜM 2).

## B. TEST KAPSAMI (§B)

> Review kapanışında doldurulur.