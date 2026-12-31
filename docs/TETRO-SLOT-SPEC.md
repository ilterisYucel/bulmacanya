---
status: active
space: architecture
tags: [mimari, oyun, tetro-slot, tetromino, kaplama, skill-reward, spec]
review_date: 2026-12-31
---

# TETROSLOT — SPEC

> **İş akışı aşaması:** 2/5 — SÖZLEŞME + TEST → IMPL (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** ✅ Approved — 2026-12-28 developer onayı; T-2..T-13 build; 2026-12-30 mekanik revizyonu T-14..T-18; 2026-12-30 uzamsal sıra T-19..T-21; 2026-12-30 kasa içi durum şeridi (K23, DilliDüdük K17.7 portu); 2026-12-31 Onayla-düz + satranç toplamları + col-major T-22..T-24; 2026-12-31 sayım reveal kareleri K26 (developer onayı; T-25..T-27).
> **Revizyon:** 2026-12-28 — manuel rotasyon kaldırıldı; rotasyon varyasyonları makara adayı; üretim 1–2 çözüm yollu (K17–K18). 2026-12-30 — **mekanik revizyonu** (K19–K21, onaylı plan görüşmesi): Silüet = Onayla-düz geometrik tiling kontrolü (tahta tıklama yok, N/4 geri bildirimli); Sıra = feasibility-aware YERLEŞTİR + `doomed` uyarı şeridi; `undo` yalnız Sayım; par moda bağlı. 2026-12-30 — **uzamsal slot sırası** (K22, onaylı plan görüşmesi — kural A): çözüm yolunun 4 parçası soldan sağa (bant: cx farkı ≤ 1, bant içi yukarıdan aşağıya) dizilir; `reel r` = sıradaki parça; aynı tiling'in slot permütasyonları tekilleştirilir. 2026-12-30 — **kasa içi durum şeridi** (K23, DilliDüdük K17.7 portu, developer talebi). 2026-12-31 — **Onayla-düz + satranç toplamları + col-major** (K24–K25, onaylı plan görüşmesi): Sayım Onayla-düz'e geçer (hücre tıklama + place + undo KALKAR; `tileWith`/`matchCount` siluet ile aynı dal); toplamlar satranç düzeni (satır sol başında, sütun üst başında, tahtayla aynı ızgara); K25: YERLEŞTİR aday kutularını **sütun-öncelikli** (col-major) tarar. 2026-12-31 — **sayım reveal kareleri** (K26, onaylı plan görüşmesi): sayım modunda her makaranın çözüm varyantının yerleşim kutusundan 1 hücre önceden görünür (K=4 sabit); arama uzayı ~%75 daralır (ölçüm: kolay 38→10, orta 70→15, zor 170→42 medyan); 2-yol uyumu K22 uzamsal sırasıyla garantili (0/49 uyumsuzluk).
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [FAZ-SHAPETRIS-ENTEGRASYONU-SPEC](FAZ-SHAPETRIS-ENTEGRASYONU-SPEC.md), [DILLIDUDUK-SPEC](DILLIDUDUK-SPEC.md), [SKILL-SISTEMI-SPEC](SKILL-SISTEMI-SPEC.md), [README §4.4](../README.md), [AGENTS-GAMES](../AGENTS-GAMES.md)

## 1. Amaç ve Bağlam

**TetroSlot** (modül ID: `tetro-slot`) — TetroVizyon’un tetromino kaplama mekaniğini DilliDüdük’ün dört kollu kasa makinesi hissiyle birleştiren orta/üst profilli spatial puzzle oyunudur. TetroVizyon’dan farklı olarak oyuncu parçayı döndürmez: her makaranın 3–5 adayı **rotasyon varyantlarıdır** (`piece + rotation`). Oyuncu silüete uyan varyantı kolları çevirerek seçer, parça 5×5 veya 6×6 tahtaya hücre ızgarasında yerleşir ve dört parça yerleşince **mandal** basılarak silüet kaplaması onaylanır.

Makinadaki kumar hissi sunumdayken sonuçta şans kaybettirmez: **her makaranın adaylarında o kolun çözüm varyantı garantili bulunur**; kalanlar aynı 4 hücre alanını kaplayan rotasyon/ayna varyantlarıdır. Generator her silüeti **1 veya 2 çözüm yollu** olacak şekilde solver ile doğrular; oyuncu aday kombinasyonlarını denemez, görsel zekâsıyla şekli oluşturan varyantları ve yerleşimi bulur. Ana çıktılar puan değil yıldız, seviye ilerlemesi, profil rozeti ve zeka skill 100’den sonra açılan ustalık/rozet gösterimidir.

- **Tür:** Spatial kaplama bulmacası + tetromino + dört kollu makara.
- **Hedef kitle:** Zeka skill’i 100/100’e ulaşmış veya yaklaşan orta profil oyuncu.
- **Oturum:** Bölüm başına ~2–5 dk; tek silüet = tek kasa.
- **Kontroller:** Makara dokunuşu/sürükleme; Silüet/Sayım: **Onayla** (hep açık, tiling kontrolü — tahta tıklama yok); Sıra: **YERLEŞTİR** (otomatik yerleşim). Hücre dokunuşu/undo yoktur (K24-rev). Manuel rotasyon yoktur (rotasyon makara adayından gelir).
- **Sonuç:** Yıldız (`1–3`), bölüm ilerlemesi, coin/skill, profil rozeti; kayıp yok.

| Katman | Dahil | Hariç |
|:-------|:------|:------|
| Model | parça kütüphanesi, generator, solver, board, game state, scoring, hints | UI çizimi |
| Oyun modülü | `IGameModule` lifecycle, event/save | Hub ekranı |
| App | catalog, i18n, ikon, hub, registerGame, reward rozeti | Skill sistemi iç mekaniği |
| Sunum | ses (WebAudio), makara animasyonu | Reklam/kasa spin shader’ı |

## 2. Kararlar (kullanıcı onaylı plan görüşmesi — 2026-12-25; revize 2026-12-28; mekanik revizyonu 2026-12-30; K24/K25 2026-12-31; K26 2026-12-31)

| Kod | Karar | Sonuç |
|:----|:------|:------|
| K1 | Mekaniği ne olacak? | Dört makara kolu; her makara 3–5 tetromino rotasyon varyantı adayı; her makarada çözüm varyantı garantili; her kol bir parça sağlar |
| K2 | Parça seçimi şansa dayalı mı? | Değil: makara sunum; makara adım sayısı maliyetli, çözüm her kolda mevcut |
| K3 | Tahta/hedef | 16 yeşil hücrelik silüet; tahta 5×5–6×6; hedef dışı hücreler boş; dört parça 16 hücreyi tam kaplar |
| K4 | Yerleştirme kontrolü | *(rev. 2026-12-31)* Hücre dokunuşuyla yerleştirme **kalktı** (K24 — Onayla-düz); `place`/`undo` API'den sadeleşti. `canPlace` + `TetroPlaceError` (`out-of-bounds` | `collision`) board iç geometrisi olarak kalır (placeNext feasibility + board.test) |
| K5 | Üç mod | `siluet` (yeşil hedef görünür, varsayılan), `sayim` (yalnız satır/sütun toplamları), `sira` (siluet + sıralı kol: yalnız sıradaki boş kol aktif; **YERLEŞTİR** otomatik yerleştirir, parça kilitli) |
| K6 | Kademe | `kolay` / `orta` / `zor` |
| K7 | Çeldiriciler | Aynı 4 hücre alanını kaplayan, görsel olarak benzersiz tetromino rotasyon varyantları (çözüm parçasının diğer rotasyonları ve ayna/akraba ailesi S/Z, L/J, T/I); simetrik rotasyon tekrarı ve farklı hücre sayılı çöp parça yok |
| K8 | İlerleme çıktısı | Puan kasma değil: yıldız + seviye + profil rozeti; ustalık gösterisi zeka reward’u |
| K9 | Hamle tanımı | *(rev. 2026-12-31)* Kol adımları (±1) + yanlış onaylar (siluet/sayim — Onayla-düz); placeNext/undo/reset sayılmaz |
| K10 | Par | *(rev. 2026-12-31)* Solver'ın tüm çözüm yolları içindeki en düşük toplam kol adımı **+ 1 mandal** (siluet/sayim — Onayla) veya **+ 4 YERLEŞTİR** (sira); mod `generateLevel`'a geçer |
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
| K21 | **Geri alma** *(rev. 2026-12-31)* | `undo`/`place` **KALKTI** (K24-rev — Onayla-düz): hiçbir modda hücre tıklama/undo yok; sahne-içi undo butonu + `ts-board--placeable` + `playPlace` silindi (`undo` ikonu ikon sözleşmesinde kalır) |
| K22 | **Uzamsal slot sırası** *(rev. 2026-12-31 — zincir bant)* | Çözüm yolunun 4 parçası gelecekleri kutuya göre **soldan sağa** dizilir: bant kuralı **zincir** — `box.cx - band[band.length-1].cx > 1` → yeni bant (ardışık cx farkı ≤ 1 → aynı bant; bant başı önceki bant sonundan >1). Bantlar `cx` artan; bant içi `cy` artan (yukarıdan aşağıya). Reel r = sıradaki parça → siluet'te 0. slot en soldaki parça, sira'da YERLEŞTİR soldan sağa akar. Uzamsal sıra sonrası **aynı geometrik tiling'in slot permütasyonu kopyaları tekilleştirilir** (`solutionPaths` ≤ 2 korunur). Solver/runtime değişmez (K19/K20/K24 kararları `solutionPaths`'e bakmaz) |
| K23 | **Kasa içi durum şeridi** *(yeni 2026-12-30, DilliDüdük K17.7 portu)* | Mod anlatımı (`ts-guide`) ve durum belirteçleri kasa (`ts-case`) içine alınır: `.ts-status` gravür plakası case'in son çocuğu, **full-width** (makara satırının genişliği değil kasa genişliği; içerik ortalanır), merkez eksende. Varsayılan içerik mod anlatımı; yanlış onayda (`wrong` sarsıntısı veya siluet/sayim `wrongMatch` ışığı) plaka `is-wrong` kırmızısına döner ve `[data-ts-wrong]` mesajını gösterir. Düz ekranda çıplak metin/chip kalmaz; stage'in tek çocuğu case'dir. Model/API değişmez — yalnız UI yerleşimi |
| K24 | **Onayla-düz + satranç toplamları** *(yeni 2026-12-31, onaylı plan görüşmesi)* | **Sayım Onayla-düz'e geçmez, geçer:** `confirm` siluet/sayim aynı dal — `tileWith(gizli hedef, seçili 4 varyant)` doğruysa parçalar tek geçişte yerleşir + zafer; yanlışsa `wrongConfirms+1, moves+1, wrongMatch = N/4` (K19 ile aynı). Hücre tıklama + place + undo + mandal kapısı + sahne-içi undo butonu kalkar (`TetroApi.place`/`undo` silindi); `hintFor` sayim'de reel-index'ten türetilir; par aynı (+1 mandal). **Toplamlar satranç düzeni:** satır toplamı sol başında, sütun toplamı üst başında (sol üst köşe Σ boş); tahtayla aynı 7px iç boşluk + 3px gap ile hücre merkezlerine hizalı; `[data-ts-row-sum]`/`[data-ts-col-sum]` korunur; 360/390px'te taşma yok. **K24 rev (2026-12-31 — tahta çizimi onarımı):** tahta her modda **kendi sabit kuralıyla** çizilir — `min(72vw, 340px)` + `aspect-ratio: 1/1` + inline `repeat(n, 1fr)` şablonu. K24'ün iki yan etkisi düzeldi: (1) siluet/sira — ternary `undefined` bırakmıştı (326×10 çubuklar), şablon geri geldi; (2) sayım — subgrid + wrap gap 8px çakışması köşe hücrelerini 9.5px küçültüyordu (ölçüm: 92.5 vs 102). Sayım wrap'ı `auto` track'li ızgara + `gap: 3px` (tahtayla eşit) → chip track'i chip, tahta track'i tahtanın kendi track'ine göre oturur; wrap tahtayı esnetmez (622px'e şiip stage'i 21px taşırıyordu → overflow 0), chip↔hücre merkez ±0.8px (e2e ±5px). **Chip'ler kutusuz** — sabit 34×34 alanda sadece kalın rakam (font-weight 800); boyut 360×760'da oyun box'ı üstü → tahta üstü mesafesi (34px), dikey satır chip'leri aynı. **Zafer animasyonu tüm modlarda**: parçaların reel 0→3 tek tek yerleşme stagger'ı (140ms/parça + 0.35s) yalnız siluet'te değildi — sayım/sıra da zaferde animasyonla yerleşir (sıra oyun sırasında değil yalnız zaferde yeniden oynar); modal gecikmesi 700→1300ms (animasyon bitişi 770ms + ~0.5s nefes — oyuncu ürettiği şekli görür). E2E: boyut eşitliği (±0.5px) her modda + overflow 0 + tahta 340px sabit (mobil 360px'te de overflow 0, yatay taşma 0) |
| K25 | **Col-major YERLEŞTİR** *(yeni 2026-12-31, onaylı plan görüşmesi)* | `placeNext` aday kutularını **sütun-öncelikli** tarar (soldan sağa sütun, sütun içinde yukarıdan aşağıya); ilk tamamlanabilir kutu (K20 feasibility aynen), hiç yoksa bu sırayla **ilk geometrik kutu** + `doomed`. Runtime `solutionPaths`'e bakmaz. Kanıt: adım-0 sapma row-major 0/2/1 → col-major 0/0/0; doom yalnız seed 96 (kolay+orta) |
| K26 | **Sayım reveal kareleri** *(yeni 2026-12-31, onaylı plan görüşmesi)* | `sayim` modunda hedefin **4 hücresi önceden görünür**: her makaranın **çözüm varyantının** tahtadaki yerleşim kutusundan 1 hücre (`solutionPaths[0]`'ın her adımı; adım başına 1 → 4 makara × 1 = K=4 sabit, tier bağımsız). Kural deterministik (adım sırası + kutu içi ilk uygun hücre) → seed rng sırası değişmez. Snapshot'ta `revealCells: ReadonlyArray<readonly [number, number]>` (siluet/sira'da boş). UI: `is-reveal` + `[data-ts-reveal]` — silüet yeşilinden görsel ayırt. **Etki:** arama uzayı ~%75 daralır (ölçüm: kolay medyan 38→10, orta 70→15, zor 170→42); geri bildirim (N/4), hint, par, solver, Onayla-düz **dokunmaz**. **2-yol garantisi:** K22 uzamsal sıra + zincir bant sayesinde kareler her iki çözümün parça bölgeleriyle de uyumludur (ölçüm: 3 tier × 20 tohumda 0/49 uyumsuzluk). Neden B (rastgele/hedef-ilk-k) değil C-kilitli: K=2–4'te arama uzayı eşdeğer veya daha kötü, ama "her makara bir parçasını gösterir" eşleşme bilgisi + determinizm + tek satır kural kazanır |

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
  /** K26 (yalnız sayim): her makaranın çözüm varyantı kutusundan 1 hücre — 4 eleman.
   *  Siluet/sira'da boş dizi. (solutionPaths[0]'dan türetilir; deterministik.) */
  revealCells: ReadonlyArray<readonly [number, number]>;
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
  locked: boolean;    // otomatik yerleşim (siluet confirm / sira placeNext)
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
  /** K26: sayim'de önceden görünür hücreler (4 × [row,col]); siluet/sira'da boş. */
  revealCells: ReadonlyArray<readonly [number, number]>;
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

**API ekleri (K19–K26):** `TetroApi.placeNext()` (sıra: col-major feasibility-aware otomatik yerleşim, K25), `TetroApi.resetBoard()` (doomed kurtarma — aynı seviye, sayaçlar sıfırlanır); `place`/`undo` API'den **sadeleşti** (K24-rev — hücre tıklama/undo yok). `TetroPlaceError` (`out-of-bounds` | `collision`) types.ts'te kalır — board iç geometri. Solver ekleri: `tileWith(target, variants)` (sabit varyant exact-cover) + `matchCount(target, variants)` (N/4 ışığı).

**Generator ekleri (K22 rev + K26):** `spatialOrder(path)` — çözüm yolunu soldan sağa (zincir bant: ardışık cx farkı > 1 → yeni bant; bant içi cy) dizer; hintPaths slot-permutasyon dedupe'sı. **K26:** `revealCells` — `solutionPaths[0]`'ın her adımı için o makaranın çözüm varyantının yerleşim kutusundan (`step.row/col` + `variantCells`) `target` içindeki ilk hücre; adım sırası deterministik, ek rng çağrısı yok.

## 5. Mimari

```text
apps/games/src/tetro-slot/
  index.ts                 # TetroSlotModule: IGameModule + lifecycle + save/event
  model/
    types.ts               # TetroMode, TetroTier, PieceId, TetroVariant, TetroSolutionPath, TetroSnapshot
    pieces.ts              # 7 tetromino matrisi + rotateCW + benzersiz rotasyon varyantları (saf; TetroVizyon uyumlu)
    tiers.ts               # kol boyu, tahta boyu, kademe kuralları + guard'lar
    rng.ts                 # mulberry32 + seedFromString
    generator.ts           # tohumlu silüet + rotasyon varyantı makara üretimi; 1–2 çözüm yolu (solver doğrular); par moda bağlı (K10); spatialOrder zincir-bant + dedupe (K22 rev)
    solver.ts              # exact-cover DFS: tüm çözüm yollarını say (1–2 kabul) + tileWith (sabit varyant tiling, K19/K24) + matchCount (N/4 ışığı) + feasibility (K20/K25)
    board.ts               # hücre ızgarası, sınır/çakışma (canPlace + TetroPlaceError — placeNext feasibility kullanır)
    game.ts                # create/rotateReel/confirm(siluet+sayim)/placeNext(sira, col-major K25)/resetBoard/hint/snapshot
    scoring.ts             # starsForMoves, levelScore
    hints.ts               # HINT_COSTS + ipucu planı
  model/*.test.ts          # RED sözleşme testleri
  ui/
    TetroSlotStage.tsx     # DOM stage: makara, tahta + satranç toplamları, Onayla/YERLEŞTİR, HUD
    tetro-slot.css
    sfx.ts                 # WebAudio synth (tik/open/wrong)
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

### 7.2 UC-2 — Yerleştirme (mod-özel: Onayla-düz / YERLEŞTİR)

**Status:** ✅ Approved (2026-12-28; revize 2026-12-31 — K24/K25 + K22 rev)

**Kapsam:**
- dahil: `siluet` + `sayim` Onayla-düz geometrik tiling + toplu yerleşim (aynı dal, K24); `sira` col-major feasibility-aware otomatik yerleşim + `doomed` + `resetBoard` (K25); K22 rev uzamsal slot sırası (zincir bant).
- hariç: hücre dokunuşu + place + undo (K24-rev — kalktı), pixel serbest konumlanma, parça swap, manuel parça rotasyonu (K17).

**Akış:**
1. **`siluet` + `sayim` (K19/K24):** Tahta tıklama yoktur. Onayla (hep açık) → seçili 4 varyant `tileWith` ile 16 hücreyi tam kaplıyor mu? Evet → parçalar tek tek yerleşir (reel 0→3) + `victory`. Hayır → `wrongConfirms+1`, `moves+1`, `wrongMatch` = N/4 ışığı.
2. **`sira` (K20/K25):** YERLEŞTİR → aktif kolun aday varyantı için aday kutular **sütun-öncelikli** (col-major: soldan sağa sütun, sütun içinde yukarıdan aşağıya) taranır; "kalan çarkların havuzuyla tamamlanabilirliği koruyan" ilk kutuya yerleşir. Hiç tamamlanabilir kutu yoksa parça bu sırayla **ilk geometrik** uygun kutuya düşer + `doomed=true` (hiç geometrik kutu yoksa parça düşmez). `doomed` iken çarklar kilitli, uyarı şeridi görünür; `resetBoard` aynı silüeti sıfırlar. 4. parça silüeti tamamlarsa otomatik `victory`.
3. Her kol en fazla bir parça sağlar; yerleşen parça kilitlidir (geri alma yok — K21/K24-rev).

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-2.1 | Parça MUST hücre ızgarasına `row/col` ile otursun; serbest koordinat yasak | AK-2.1 |
| FR-2.2 | `placeNext` MUST col-major sırayla tarasın: soldan sağa sütun, sütun içinde yukarıdan aşağıya; ilk tamamlanabilir kutu, yoksa bu sırayla ilk geometrik kutu + `doomed` | AK-2.2 |
| FR-2.3 | Yerleşen parçanın rotasyonu MUST seçilen makara adayından gelmeli; rotasyon komutu YOK | AK-2.3 |
| FR-2.5 | `siluet` + `sayim` Onayla MUST seçili varyantları `tileWith` ile geometrik doğrulasın — `solutionPaths`'e bakmasın (alternatif çözüm kazanır) | AK-2.5 |
| FR-2.6 | `sira` placeNext MUST tamamlanabilirliği koruyan ilk kutuyu seçsin; bozuluyorsa ilk geometrik kutu + `doomed` | AK-2.6 |
| FR-2.7 | `doomed` MUST kalıcı olsun: çarklar kilitli + uyarı şeridi + boş hedef hücreler işaretli; `resetBoard` aynı seviyeyi sıfırlasın (sayaçlar 0) | AK-2.7 |
| FR-2.8 | K22 rev: `solutionPaths` her MUST soldan sağa dizilsin — zincir bant (ardışık cx farkı > 1 → yeni bant), bant içi `cy` artan, bantlar `cx` artan; aynı tiling'in slot permütasyonları MUST tekil olsun | AK-2.8 |

**Kabul Senaryoları (GWT):**
1. **AK-2.1 — GIVEN** YERLEŞTİR col-major **WHEN** ilk parça yerleşir **THEN** parça 0. sütundadır (soldan sağa tarama; en soldaki tamamlanabilir kutu).
2. **AK-2.5 — GIVEN** 2 çözüm yollu seviye + kullanıcı kendi alternatif kombinasyonunu seçti **WHEN** Onayla **THEN** `victory` (solutionPaths'te olmasa da).
3. **AK-2.6 — GIVEN** aktif parça yalnız tamamlanabilirliği bozan kutuya sığıyor **WHEN** YERLEŞTİR **THEN** parça o kutuya düşer + `doomed=true`; doğru kombinasyonda hiçbir adımda `doomed` olmaz.
4. **AK-2.7 — GIVEN** `doomed` **WHEN** resetBoard **THEN** aynı silüet + `placed=[]` + `moves=0` + `wrongConfirms=0` + çarklar başlangıç indeksi.
5. **AK-2.8 — GIVEN** 3 kademe × 30 tohum **WHEN** her `solutionPaths` incelenir **THEN** her yol soldan sağa dizilidir (zincir bant: bant içi cx farkı ≤ 1 + cy artan; bant başları cx'ten monotom) ve iki yol aynı tiling permütasyonu değildir.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-2.1 | Col-major ilk yerleşim 0. sütunda (e2e) + canPlace sınır/çakışma sözleşmesi (board) | unit (board) + e2e | ⬜ |
| AK-2.2 | placeNext col-major tarama sırası | unit (game) | ⬜ |
| AK-2.3 | Rotasyon yalnız aday varyantından | unit (game) | ⬜ |
| AK-2.5 | Alternatif kombinasyon Onayla ile kazanır; yanlış onayda N/4 ışığı | unit (game) | ⬜ |
| AK-2.6 | Feasibility-aware ilk kutu; doomed dalı (geometrik-var + geometrik-yok) | unit (game/solver) | ⬜ |
| AK-2.7 | resetBoard aynı seviyeyi sıfırlar; doomed kilitleri | unit (game) | ⬜ |
| AK-2.8 | K22 rev: yollar zincir-bant dizili + tekil | unit (generator) | ⬜ |

**T Görev Listesi:**
- [x] T-4: `board.ts` RED → GREEN
- [x] T-5: `game.ts` place/undo RED → GREEN
- [x] T-15: `solver.tileWith`/`matchCount`/feasibility + `game.confirm(siluet)`/`placeNext`/`resetBoard` RED → GREEN
- [x] T-20: K22 spatial-order + dedupe invariant testleri (3 tier × 30 tohum) RED → GREEN
- [ ] T-22: Onayla-düz (place/undo kaldırma + satranç toplamları) RED → GREEN
- [ ] T-23: col-major placeNext + zincir-bant K22 test güçlendirme RED → GREEN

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
| `model/board.ts` | geometri safı (sınır/çakışma + TetroPlaceError) |
| `model/solver.ts` | tileWith + matchCount + feasibility |
| `model/game.ts` | confirm/placeNext(col-major)/resetBoard komutları |

### 7.3 UC-3 — Onay / yerleştir (5. slot)

**Status:** ✅ Approved (2026-12-28; revize 2026-12-31 — K24)

**Kapsam:**
- dahil: siluet+sayim Onayla (hep açık, aynı `tileWith` dalı) + N/4 ışığı + toplu yerleşim animasyonu; sira YERLEŞTİR (doomed dışında hep açık); zaferde tek `saveRequested`.
- hariç: onay history'i, animasyon süresi sözleşmesi.

**Akış:**
1. **`siluet` + `sayim` (K24):** Onayla her an aktif → `tileWith` → doğru: parçalar tek tek yerleşir + `victory`; yanlış: `wrongConfirms+1`, `moves+1`, `wrongMatch=N/4` (sarsıntı + buzz + ışık). Mandal kapısı yok — 4 parça doluluğu beklemez.
2. **`sira`:** YERLEŞTİR → K20/K25 akışı; Onayla yoktur (no-op).

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-3.1 | Siluet+sayim Onayla MUST hep aktif olsun (doluluk kapısı YOK; K24-rev) | AK-3.1 |
| FR-3.2 | Zafer MUST tek `saveRequested {mode,tier,levelNo+1,completed:true}` yayınlasın | AK-3.2 |
| FR-3.3 | Yanlış onay MUST kayıp değil; `wrongConfirms+1` + rapor/ses + siluet/sayim'de N/4 | AK-3.3 |
| FR-3.4 | Doğru onay MUST 4 parçayı **tek state geçişinde** yerleştirmiş olsun (animasyon UI'da reel sırasıyla) | AK-3.4 |

**Kabul Senaryoları (GWT):**
1. **AK-3.1 — GIVEN** mod siluet/sayim, 0 parça yerleşik **WHEN** Onayla **THEN** aktif (tiling denemesi; kapı yok).
2. **AK-3.2 — GIVEN** zafer **WHEN** olay dinlenir **THEN** tek `saveRequested`.
3. **AK-3.3 — GIVEN** yanlış onay **WHEN** snapshot okunur **THEN** `wrongMatch` ∈ 0..3 (4 olsaydı zafer olurdu).

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-3.1 | Siluet+sayim Onayla kapısız (hep aktif) | unit (game) + e2e | ⬜ |
| AK-3.2 | Tek saveRequested | unit (module) | ⬜ |
| AK-3.3 | Yanlış onay sayaç + N/4 (sarsıntı + `[data-ts-wrong]`) | unit (game) + e2e | ⬜ |
| AK-3.4 | Doğru onay = 4 placed + victory | unit (game) | ⬜ |

**T Görev Listesi:**
- [x] T-5: confirm + wrongConfirms
- [x] T-8: module save/event
- [x] T-16: siluet Onayla + N/4 + sira YERLEŞTİR RED → GREEN
- [ ] T-22: sayim Onayla-düz (kapısız Onayla + N/4 + sira no-op) RED → GREEN

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Aynı yanlış onay üst üste | `wrongConfirms` artar; N/4 yeniden hesaplanır |
| Zafer sonrası 5. slot | Pasif; yeni seviye/continue |
| `sira` + Onayla | No-op (yalnız YERLEŞTİR) |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/game.ts` | confirm/placeNext state machine |
| `ui/TetroSlotStage.tsx` | 5. slot + N/4 + doomed şeridi + animasyon |
| `index.ts` | saveRequested emit |

### 7.4 UC-4 — Üç mod

**Status:** ✅ Approved (2026-12-28; revize 2026-12-31 — K26)

**Kapsam:**
- dahil: `siluet` varsayılan; `sayim` satır/sütun toplamları + **revealCells** (K26 — her makaranın çözüm parçasından 1 önceden görünür hücre); `sira` sıralı kol kuralı.
- hariç: mod-özel generator/solver.

**Akış:**
1. Hub'da mod seçilir; `TetroMode` module option olur.
2. `siluet`: hedef hücreleri yeşil görünür.
3. `sayim`: hedef gizli; `rowSums`/`colSums` **satranç düzeninde** gösterilir — satır toplamı sol başında, sütun toplamı üst başında, sol üst köşe Σ boş (tahtayla aynı ızgara, hücre merkezleri hizalı; K24). **Ayrıca 4 hücre önceden görünür** (K26): her makaranın çözüm varyantının yerleşim kutusundan 1 hücre (`revealCells`) — silüet yeşilinden görsel ayırt (`is-reveal`); parça-havuzu eşleşmesi sayıma sızar (oyuncu "bu kareyi hangi parça kapatır" sorusunu tahtada çözer).
4. `sira`: `siluet` + kollar sırayla (0→3): yalnız sıradaki boş kol aktif; **YERLEŞTİR** otomatik yerleştirir (K20/K25 col-major); yerleşen parça kilitli.

**Gereksinimler:**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-4.1 | `sayim` MUST hedef hücrelerini gizlesin; satır/sütun toplamlarını doğru versin (satranç düzeninde sol baş/üst baş, hücre merkezine hizalı) | AK-4.1 |
| FR-4.2 | `sira` MUST kolları 0→3 sırasıyla kullanmaya zorlasın: yalnız sıradaki boş kol çevrilir/yerleştirilir, sıra dışı no-op; `doomed` iken dönüşler de no-op | AK-4.2 |
| FR-4.3 | Mod farkı MUST yalnız bilgi/kural olsun; generator/solver aynı çekirdek | AK-4.3 |
| FR-4.4 | `sayim` MUST `revealCells`'ta tam 4 hücre taşısın: her biri `target` içinde VE `solutionPaths[0]`'ın ilgili adımının çözüm varyantının yerleşim kutusunda (`step.row/col` + `variantCells`); `siluet`/`sira` MUST boş dizi alsın; UI MUST `is-reveal` + `[data-ts-reveal]` ile çizersin (silüet yeşilinden ayırt) | AK-4.4 |

**Kabul Senaryoları (GWT):**
1. **AK-4.1 — GIVEN** mod `sayim` **WHEN** render **THEN** hedef hücreleri görünmez, satır/sütun toplamları `rowSums/colSums` ile doğru; `[data-ts-row-sum]` sol sütunda satır merkezi, `[data-ts-col-sum]` üst satırda sütun merkezi hizalı (±2px), köşe Σ.
2. **AK-4.2 — GIVEN** mod `sira`, 0. kol boş **WHEN** 1. kol çevrilmek istenir **THEN** no-op; 0. kol YERLEŞTİRılınca 1. kol aktif olur; `doomed` iken dönüşler no-op.
3. **AK-4.3 — GIVEN** aynı seed+tier **WHEN** üç mod üretilir **THEN** silüet makara yapısı aynı çekirdek kuraldadır.
4. **AK-4.4 — GIVEN** mod `sayim` **WHEN** snapshot okunur **THEN** `revealCells.length === 4`; her hücre `target[r][c] === 1` ve `solutionPaths[0]`'ın bir adımının çözüm varyantı kutusuna düşer; 3 kademe × 30 tohumda her iki çözüm yolunun parça bölgeleriyle uyumsuzluk yok. GIVEN `siluet`/`sira` **THEN** `revealCells` boş. GIVEN sayim render **THEN** 4 hücre `[data-ts-reveal="true"]` işaretli.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-4.1 | Sayım toplamları doğru + satranç düzeni geometri (hizalı ±2px, köşe Σ) | unit + e2e | ⬜ |
| AK-4.2 | Sıra modu sıralı kol/sıra kilidi davranışı | unit (game) | ⬜ |
| AK-4.3 | Modlar tek çekirdek | kod inceleme | ⬜ |
| AK-4.4 | Sayim: 4 reveal hücresi (target üyeliği + çözüm kutusu üyeliği + 2-yol uyumu); siluet/sira boş; UI'da 4 `[data-ts-reveal]` | unit (generator/game) + e2e | ⬜ |

**T Görev Listesi:**
- [x] T-5: mode kuralları (game; `sira` sıralı kol)
- [x] T-9: UI bilgi katmanı
- [ ] T-22: sayim satranç toplamları (grid + hizalama e2e) RED → GREEN
- [x] T-26: `revealCells` (TetroLevel/TetroSnapshot + generator türetimi + game snapshot) RED sözleşme testi (3 tier × 30 tohum: target/kutu üyeliği + 2-yol uyumu + siluet/sira boş) → GREEN
- [x] T-27: Stage UI `is-reveal`/`[data-ts-reveal]` render + e2e + `bun run check` + README

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| `sayim` + tek hücre toplamları | Gösterilebilir; kural değişmez |
| `sira` + yerleşik kol | Kilitli; geri alma yok — sıradaki parça aktif koldan gelir |
| `sayim` + 2 çözüm yollu seviye | Reveal kareleri K22 zincir-bant sırası sayesinde her iki yolun parça bölgeleriyle de uyumludur (ölçüm: 0/49 uyumsuzluk) |
| `sayim` + confirm sonrası | Reveal hücreleri zafer ekranında da görünür (tahta dolu); kural değişmez |

**Involved Files:**
| Dosya | Rol |
|:------|:----|
| `model/generator.ts` | `revealCells` türetimi (solutionPaths[0] + variantCells; deterministik) |
| `model/game.ts` | snapshot'a `revealCells` aktarımı (mode'a bağlı) |
| `model/types.ts` | `TetroLevel.revealCells` + `TetroSnapshot.revealCells` |
| `ui/TetroSlotStage.tsx` | `is-reveal` + `[data-ts-reveal]` render (silüet yeşilinden ayırt) |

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
| `playing` (siluet) | confirm (hep açık) | `tileWith` geçerli → 4 parça yerleşir + `victory`; değil → `wrongConfirms+1`, `moves+1`, `wrongMatch=N/4` |
| `playing` (sayim) | confirm (hep açık; K24) | siluet ile aynı dal — `tileWith` geçerli → zafer; değil → `wrongConfirms+1`, `moves+1`, `wrongMatch=N/4`. Hücre tıklama/undo yoktur. `revealCells` (K26) yalnız bilgi katmanı — confirm akışına dokunmaz |
| `playing` (sira) | placeNext | col-major (K25) tarar: tamamlanabilir kutu → yerleşir (4. parçada silüet tammsa `victory`); bozuldu → ilk geometrik kutu + `doomed`; geometrik kutu yok → yalnız `doomed` |
| `playing` (sira) | confirm | no-op (yalnız YERLEŞTİR) |
| `doomed` | `resetBoard` | aynı seviye; `placed=[]`, `moves=0`, `wrongConfirms=0`, `doomed=false`, çarklar başlangıç indeksi (`hintUsed` korunur) |
| `victory` | continue/new level | seviye+1; `playing` |

**Hata kategorileri:** `out-of-bounds`, `collision` (`TetroPlaceError` — board iç geometri; placeNext feasibility kullanır), `invalid-reel` (kullanılmış/sıra dışı kol, no-op), `wrong-confirm` (rapor/ses/N-4 ışığı), `doomed` (kalıcı uyarı — hata değil durum), `corrupt-checkpoint` (varsayılan). Manuel rotasyon komutu yoktur; parça rotasyonu aday varyantından gelir.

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
| T-22 | SPEC revizyonu (K24/K25 + K22 zincir-bant rev) — bu doküman | — | ✅ 2026-12-31 |
| T-23 | Onayla-düz: `confirm` siluet+sayim aynı dal; `place`/`undo` + sahne-içi undo + `ts-board--placeable` + `playPlace` kaldırma; sayim satranç toplamları; col-major `placeNext`; K22 zincir-bant test güncellemesi — RED → GREEN | T-22 | ✅ 2026-12-31 |
| T-24 | e2e (sayim Onayla-düz akışı + satranç toplamları geometri + col-major 0. sütun) + `bun run check` + README 0.74 | T-23 | ✅ 2026-12-31 |
| T-25 | SPEC revizyonu (K26 sayım reveal kareleri) — bu doküman | — | ✅ 2026-12-31 |
| T-26 | `types.ts` + `generator.ts` + `game.ts`: `revealCells` türetimi (sayim: solutionPaths[0] adım-başına 1 hücre) + RED sözleşme testi (3 tier × 30 tohum: target/kutu üyeliği + 2-yol uyumu + siluet/sira boş) → GREEN | T-25 | ✅ 2026-12-31 |
| T-27 | Stage UI `is-reveal`/`[data-ts-reveal]` render (silüet yeşilinden ayırt) + e2e + `bun run check` + README 0.75 | T-26 | ✅ 2026-12-31 |
| T-28 | K24 rev — tahta çizimi onarımı: tahta her modda sabit 340px + kendi şablonu (subgrid kalktı), sayım wrap auto track + gap 3px (21px taşma → 0), siluet/sira inline şablonu geri; e2e boyut eşitliği (±0.5px) + overflow 0 her modda | T-27 | ✅ 2026-12-31 |

---

## A. DOĞRULAMA (§A)

> Review kapanışında doldurulur (§A/§B — SPEC-SABLONU BÖLÜM 2).

## B. TEST KAPSAMI (§B)

> Review kapanışında doldurulur.