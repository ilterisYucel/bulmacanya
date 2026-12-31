---
status: active
space: architecture
tags: [mimari, oyun, robo-kod, programlama, spec]
review_date: 2026-12-31
---

# ROBO-KOD — SPEC

> **İş akışı aşaması:** 1/5 — SPEC (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** ✏️ Specified — ONAY BEKLİYOR; implementasyon developer onayından sonra başlar (build tab).
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md) · [AGENTS-GAMES](../AGENTS-GAMES.md) · prototip `~/Downloads/game0-master/` (2017 PixiJS) · sprite pipeline `tools/generate-sprite.mjs` + `tools/sprites-prompts/` + `tools/sprites-spec.mjs` (tema taslağı: `~/.opencode/plan/robo-kod-sprites-theme.mjs` — T-10'da `tools/sprites-prompts/robo-kod.mjs` olur).

## 1. Amaç ve Bağlam

Old-school **programlama bulmacası**: oyuncu bir robotu komut karolarıyla programlar (yön komutları + döngü blokları), program çalışır, robot ızgarada yürür ve hedefi tamamlar. README §2 "Programlama" kategorisinin ilk oyunu (Mantık/komut dizisi | Zeka, dikkat). Prototip (game0) komut yığını + yürütme iskeletini veriyor; bu SPEC hedefi, döngü mekaniğini, seviye dilini, par/yıldız sistemini, responsive şemayı ve shell entegrasyonunu tanımlar.

**Döngü mekaniği (oyunun bel kemiği):** düz komut listesi = koşullu adımların zinciri (her yön komutu `if boşsa ilerle` — prototip `move()` semantiği); **TEKRAR(n)** blokları komutları gruplayıp n kez yürütür; **KOŞUL** bloğu (Sensör modu) sensörle döngü kurar. TEKRAR yeni komut türü değil, mevcut karoların **gruplayıcısı** — oynanabilirlik dili kirletmez.

- **Tür:** Programlama bulmacası + robot yönlendirme.
- **Hedef kitle:** Zeka skill'i 100/100'e ulaşmış (reward kapısı) veya yaklaşan orta profil oyuncu.
- **Oturum:** Bölüm başına ~2–5 dk; tek program = tek deneme döngüsü.
- **Kontroller:** Palet dokunuşu (karo ekle), ray dokunuşu (sil), +/− (TEKRAR n), ÇALIŞTUR/STOP.
- **Sonuç:** Yıldız (`1–3`, par karşılaştırmalı), seviye ilerlemesi, coin/skill; kayıp yok.

| Katman | Dahil | Hariç |
|:-------|:------|:------|
| Model (`model/`) | program IR, simülatör, solver (par), seviye (el yapımı + generator), oyun durumu | UI çizimi |
| Oyun modülü | `IGameModule` lifecycle, event/save, `__robokod` bridge | Hub ekranı |
| App | catalog, i18n, hub `robo-kod-hub`, reward rozeti, `SKILL_REWARDS.zeka` | Skill sistemi iç mekaniği |
| Sunum | Pixi tahta (tween + stagger), DOM ray/palet, sprite pipeline | Pixi atlas birleştirme |
| Platform | — | 400×800 konsol tuş haritası (A1, ileri iş) |

## 2. Kararlar (kullanıcı onaylı plan görüşmesi — 2026-12-31)

| Kod | Karar | Sonuç |
|:----|:------|:------|
| K1 | Kimlik + kategori | **RoboKod** — modül `robo-kod`, hub `robo-kod-hub`, SPEC `docs/ROBO-KOD-SPEC.md`; README §2 Programlama; katalog skills **zeka 1.0 + dikkat 0.3** |
| K2 | Yön modeli | **Facing hibriti:** İLERİ / GERİ / DÖN SOL / DÖN SAĞ. Robot yön taşır (sprite 4 yön). İLERİ/GERİ **koşullu adım** — duvar/kenar varsa dur (prototip `if free` semantiği; B1 düzeltmesi); DÖN her zaman başarır |
| K3 | Karolar | 6 komut karosu: 2 hareket (İLERİ, GERİ) + 2 dönüş (SOL, SAĞ) + **TEKRAR(n)** + **KOŞUL**. Palet DOM; tahta sprite |
| K4 | TEKRAR(n) | Blok: K komut, n tur; **iç içe** derinlik kademeyle (1/2/3). Yürütmede blok üstünde **"×i/n"** sayaç rozeti — tur görünür. n = +/− rozeti (yalnız düzenleme fazında); n ∈ [2,9] |
| K5 | KOŞUL (Sensör modu) | Başlıkta sensör; **her turdan önce** değerlendirilir: `YOL VAR` (ön hücre boş) · `DUVAR VAR` (ön duvar/kenar) · `ÖNÜNDE HEDEF` (ön hücrede alınmamış çip). 3 sensör bilinçli tavan — "duvara kadar git" dili bunlarla kurulur |
| K6 | Hedef | **Patika:** tüm çipler toplanır. **Sensör/Usta:** tüm çipler + robotun **son duruşu bayrakta** (A3: son duruş semantiği önerisi). Bayraklı çipsiz seviye geçerli (sadece bayrağa var) |
| K7 | Par + yıldız | **Par = optimal program karo sayısı** (solver: BFS program-ön-eki + robot-state memo, derinlik = karo bütçesi tavanı). Yıldız: ≤par 3★ · ≤par+2 2★ · üstü 1★ (DilliDüdük/TetroSlot şablonu) |
| K8 | Responsive | Prototip 800×600/64px **yalnız referans**. Üç layout ailesi: **DAR ≤480px** (telefon 360×760: board üstte kare, ray yatay kaydır, palet satır) · **KONSOL 400×800** (dikey bol: aynı yığın, daha uzun ray) · **GENİŞ ≥768px** (board solda, program dikey listede sağda, palet altta). Board: `ResizeObserver` + `calculateTasLayout` precedent'i — hücre = `floor(min(g,w)/gridN)`, **sabit px yok**. Touch-first; konsol tuş haritası A1 |
| K9 | Render | **Pixi tahta** (`@pixi/react` — AGENTS engine kuralı) + **DOM program rayı/palet** (React state). e2e: canvas sorgulanmaz — geometri DOM ray+status'ta, tahta durumu `__robokod` bridge snapshot'ından (TetroSlot precedent'i) |
| K10 | Ödül kapısı | **`SKILL_REWARDS.zeka = robo-kod`** — Zeka 100'e kadar kilitli (TetroSlot precedent'i: 🔒 rozet + progress CTA + `reward.lockNote` i18n + shake). TetroSlot **Dikkat** ödülü olarak kalır |
| K11 | İpucu | **"Adım Göster" 2 coin** (Programlama 2-3 bandı, README §7.3.2) — optimal çözümün oyuncu prefiksine göre ilk tutmayan karosu; seviye başına 1 hak; yalnız düzenleme fazında |
| K12 | Seviye pipeline | **Karışık:** her mod×kademe 2-3 **el yapımı** giriş seviyesi (ders merdiveni) + sonrası **tohumlu generator** (mulberry32, `baseSeed + levelNo*7919 + attempt*104729`) + solver par; Usta/Zor elit seti el yapımı |
| K13 | Kademe | Kolay 5×5 · Orta 6×6 · Zor 7×7; bütçe par+4 / +2 / +1; iç içe derinlik 1 / 2 / 3 |
| K14 | Modlar | **Patika** (yön + TEKRAR) · **Sensör** (+KOŞUL, 3 sensör) · **Usta** (iç içe + karışık + bayrak). 3 mod × 3 kademe (AGENTS binding), kademe zincir kilidi hub'da |
| K15 | Sprite pipeline | `tools/sprites-prompts/robo-kod.mjs` (BASE_PROMPT + BG_BASE_PROMPT + ELEMENTS + OUT_DIR `apps/games/src/robo-kod/assets`) + `sprites-spec.mjs` canvas girdileri; `FAL_KEY=... bun run sprites robo-kod --all`. Robot **tek sprite** (yukarıdan görünüm) — 4 yön runtime rotation ile (yön-çizim riski yok) |
| K16 | Yürütme UX | Komut komut animasyon: hareket 250ms tween, dönüş 180ms, çip pop; **aktif komut vurgusu** (instruction pointer ray'da); zaferde stagger + `useEndDelay(phase, 1300)` (TetroSlot K24-rev şablonu) |
| K17 | Oynanabilirlik kanıtı | Deterministik **simülatör** + verifier test matrisi (mod × kademe × seed, 3×3×30) + her mod×kademe e2e (AGENTS-GAMES playability proof) |

## 3. Mevcut Durum / Kök Nedenler (prototip analizi)

| Kod | Bulgu | Kanıt |
|:----|:------|:------|
| B1 | `isCollide` early-return bug'ı: ilk tuğlada `return 1`, döngü devam ederse `return 0` — çarpışma yarı yarıya okunur | `game0-master/static/index.js#robo.prototype.isCollide` |
| B2 | Statik boyut: 800×600 sabit canvas + 64px sprite; mobil/konsol yok | `game0-master/static/index.js` (SPRITE_SIZE, PIXI.Application sabiti) |
| B3 | Hedef/zafer yok: komut biterse `location.reload()`; `Brick-64.png` asset'i klasörde yok | `game0-master/static/index.js#launchCommand.onpointerdown` + `assets/images/` |

## 4. Mimari

```
apps/games/src/robo-kod/
├── model/                  # SAF — DOM/Pixi bilmez
│   ├── types.ts            # Tile, Program, RoboKodState, RoboKodSnapshot
│   ├── simulator.ts        # program → adımlar (deterministik; PC + döngü yığını)
│   ├── solver.ts           # BFS program-ön-eki + robot-state memo → par + optimal program
│   ├── levels.ts           # el yapımı JSON + tohumlu generator + verifier
│   └── game.ts             # createRoboKod / appendTile / removeTile / setRepeat / setSensor
│                           #   / run / step / stop / hintFor / toSnapshot
├── ui/
│   ├── RoboKodStage.tsx    # GameScreen + PixiBoard + ProgramRail + palet + modal
│   ├── PixiBoard.tsx       # @pixi/react: ızgara, duvar, çip, bayrak, robot (tween)
│   ├── ProgramRail.tsx     # DOM karolar + TEKRAR/KOŞUL blokları + instruction pointer
│   └── robo-kod.css        # 3 layout ailesi (K8)
├── assets/                 # sprite pipeline çıktısı (K15)
└── index.ts                # RoboKodModule (IGameModule + bridge __robokod)
apps/app/src/pages/robo-kod-hub/   # 3 mod kartı + kademe çipleri + reward kilidi
```

**Program IR:**

```ts
export type RoboMode = "patika" | "sensor" | "usta";
export type RoboTier = "kolay" | "orta" | "zor";
export type Facing = 0 | 1 | 2 | 3;            // 0=kuzey, saat yönü
export type Sensor = "path" | "wall" | "chip";
export type Tile =
  | { kind: "move"; dir: "fwd" | "back" }
  | { kind: "turn"; dir: "left" | "right" }
  | { kind: "repeat"; count: number; body: Tile[] }
  | { kind: "when"; sensor: Sensor; body: Tile[] };
export type Program = Tile[];                   // düz liste + iç içe body
```

**Simülatör durumu:** `{ row, col, facing, collected: Set<chipId>, pc, loopStack: [{remaining}] }` — adım başına 1 komut birimi; `step()` saf geçiş. Zafer: tüm çipler (+ bayrak kuralı K6/A3).

**Solver (par):** BFS program-ön-eki üzerinde; her program deterministik robot durumu verir; **robot-state memo** (pos × facing × collected mask) ile budama → optimal program = ilk zafer derinliği; derinlik tavanı = karo bütçesi (par+4). 7×7 + mask ≤ 2^16 + bütçe ≤ ~24 → uygulanabilir (A2: ölçüm T-2'de).

## 5. Purity Kuralları (ZORUNLU)

1. `model/` DOM/Pixi/React bilmez — saf TS; `simulator.step` saf geçiş (state → state).
2. `solver.ts` `simulator`'ı çağırabilir; tersi yasak (TetroSlot §6.6 deseni).
3. `levels.ts` generator'ı `solver`'ı çağırabilir (par + reddetme); runtime `solutionPath`'e bakmaz.
4. UI yalnız `api.getSnapshot()` + komut çağrıları; bridge `__robokod` DEV'de.
5. Seviye tohumu `baseSeed + levelNo*7919 + attempt*104729` (TetroSlot `resetGame` şablonu).

## 6. Use Case'ler

### 6.1 UC-1 — Program Editörü

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**

- dahil: palet→program ekleme, karo silme, TEKRAR n +/−, KOŞUL sensör seçimi, bloğun kapanışı, düzenleme fazı kilidi, bütçe sayacı
- hariç: sürükle-yeniden sıralama (A4), geri al/yinelenen

**Akış:**

1. Oyuncu palet karosu dokunur → program sonuna eklenir (ray'da görünür).
2. TEKRAR karosu → blok başlığı + kapanış işareti açılır; aradaki karolar body olur.
3. Blok başlığındaki +/− ile n ayarlanır (2-9); KOŞUL başlığında sensör seçilir.
4. Programdaki karo dokunuşu → silinir (body içindense blok kapanır).
5. ÇALIŞTUR basılır → ray kilitlenir (instruction pointer yürür).

**Gereksinimler (FR-x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-1.1 | Program MUST karoları sona eklesin; her eklenen karo bütçe sayacına işlensin; bütçe aşımı MUST engellensin (palet karosu eklenemez, sayaç kırmızı) | AK-1.1 |
| FR-1.2 | TEKRAR bloğu MUST en az 0 komutlu kapanabilsin; n ∈ [2,9] | AK-1.2 |
| FR-1.3 | KOŞUL bloğu MUST sensör başlığı taşısın; Patika modunda KOŞUL paletinde OLMASIN | AK-1.3 |
| FR-1.4 | Yürütme fazında program MUST kilitli olsun (ekle/sil yok) | AK-1.4 |

**Kabul Senaryoları (GWT):**

1. **AK-1.1 — GIVEN** boş program **WHEN** paletten İLERİ, DÖN SAĞ, İLERİ dokunulur **THEN** program `[move fwd, turn right, move fwd]`, bütçe sayacı 3; bütçe aşılınca 4. karo eklenemez.
2. **AK-1.2 — GIVEN** TEKRAR bloğu açık **WHEN** body'ye 2 karo eklenir + n=4 **THEN** blok `[repeat ×4 [move, turn]]`, kapanış işareti görünür; n=1'e düşürülemez.
3. **AK-1.3 — GIVEN** Sensör modu **WHEN** palet açılır **THEN** KOŞUL karosu palettedir; Patika modunda yoktur.
4. **AK-1.4 — GIVEN** program çalışıyor **WHEN** palet karosuna dokunulur **THEN** ekleme no-op, ray'da pointer yürüyor.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-1.1 | Ekleme + bütçe sayacı + aşım engeli | unit (game) + e2e | ⬜ |
| AK-1.2 | Blok kapanışı + n sınırları | unit | ⬜ |
| AK-1.3 | Mod-bazlı palet | unit + e2e | ⬜ |
| AK-1.4 | Yürütme kilidi | unit + e2e | ⬜ |

**T Görev Listesi:**

- [ ] T-4: game.ts edit komutları (append/remove/setRepeat/setSensor) RED→GREEN
- [ ] T-7: ProgramRail + palet UI (3 layout ailesi)

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Boş blok (TEKRAR/KOŞUL komutsuz) | Çalıştırılabilir — 0 tur/0 iterasyon; par sayımında başlık 1 karo |
| Bütçe aşımı | Palet karosu eklenemez (sayaç kırmızı) — bütçe = par+slack |
| n > 9 / body derinlik > kademe tavanı | UI engeller (model de reddeder — savunma) |
| body içi karo silinince blok kapanır | Blok kapanır, karolar ray'a taşınır |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `model/game.ts#appendTile/removeTile/setRepeatCount/setSensor` | Edit komutları |
| `model/types.ts#Tile/Program` | IR (Tile/Program tanımları) |
| `ui/ProgramRail.tsx` | Ray + palet + blok UI |
| `ui/robo-kod.css` | Layout aileleri (DAR/KONSOL/GENİŞ) |

### 6.2 UC-2 — Yürütme (Run/Step/Stop)

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**

- dahil: ÇALIŞTUR/STOP, komut komut animasyon, instruction pointer, döngü rozeti, robot tween (hareket/dönüş), çip pop
- hariç: hız kontrolü, adım-adım debugger (A5 ileri iş)

**Akış:**

1. ÇALIŞTUR → simülatör PC=0'dan adım adım ilerler.
2. Her komut birimi: move → 250ms tween (duvar/kenar → durur, koşullu adım); turn → 180ms sprite dönüşü; repeat/when → yığın push/pop + rozet güncelle.
3. Ray'da aktif komut vurgulanır (pointer); TEKRAR bloğunda "×i/n".
4. Program biter → zafer kontrolü (UC-3) veya faz `playing`'e döner (tekrar denenebilir).

**Gereksinimler (FR-x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-2.1 | Simülatör MUST deterministik olsun: aynı program + seviye → aynı adım dizisi | AK-2.1 |
| FR-2.2 | İLERİ/GERİ duvar/kenar varsa MUST durur (hücre değişmez), program devam eder | AK-2.2 |
| FR-2.3 | KOŞUL MUST her turdan önce değerlendirilsin (0 iterasyon geçerli) | AK-2.3 |
| FR-2.4 | Yürütme MUST iptal edilebilir olsun (STOP → robot mevcut hücrede durur, program reset edilmez) | AK-2.4 |

**Kabul Senaryoları (GWT):**

1. **AK-2.1 — GIVEN** 3 tohum × 3 kademe **WHEN** aynı program simüle edilir **THEN** adım dizileri birebir aynı (verifier matrisi).
2. **AK-2.2 — GIVEN** robot duvarın önünde **WHEN** İLERİ çalıştırılır **THEN** hücre değişmez, subsequent komutlar devam eder.
3. **AK-2.3 — GIVEN** `KOŞUL YOL VAR` + ön hücre duvar **WHEN** çalıştırılır **THEN** 0 iterasyon, blok atlanır.
4. **AK-2.4 — GIVEN** yürütme ortasında **WHEN** STOP **THEN** robot durur, ray pointer'ı aktif kalır, ÇALIŞTUR yeniden basılabilir.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-2.1 | Determinizm | unit (verifier) | ⬜ |
| AK-2.2 | Koşullu adım | unit + e2e | ⬜ |
| AK-2.3 | Sensör semantiği | unit | ⬜ |
| AK-2.4 | STOP/resume | unit + e2e | ⬜ |

**T Görev Listesi:**

- [ ] T-1: simulator.ts (PC + döngü yığını + sensör) RED→GREEN
- [ ] T-6: PixiBoard tween (hareket/dönüş/pop)
- [ ] T-8: yürütme UX (pointer + rozet + zafer stagger + modal 1300ms)

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Boş program + ÇALIŞTUR | No-op (faz playing kalır) |
| Döngü yığını derinlik > tavan | Editör engeller (AK-1.2); model savunması |
| Robot çip üstünde dururken toplanır | Pop animasyonu + collected set'e ek (aynı adımda) |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `model/simulator.ts#step` | Saf adım geçişi |
| `ui/PixiBoard.tsx` | Tween + sprite |
| `ui/ProgramRail.tsx` | Pointer + döngü rozeti |

### 6.3 UC-3 — Hedef ve Zafer

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**

- dahil: çip toplama, bayrak kuralı, zafer kontrolü, yıldız, coin, LevelEndModal (1300ms)
- hariç: skor tablosu (shell)

**Akış:**

1. Robot çip hücresine girer → çip toplanır (pop), sayaç güncellenir.
2. Program biter → zafer kontrolü: tüm çipler (+ bayrak kuralı K6/A3).
3. Zafer → stagger + `useEndDelay(phase, 1300)` → LevelEndModal (yıldız + coin + "Sonraki").
4. Yıldız: program karo sayısı ≤ par 3★ · ≤ par+2 2★ · üstü 1★.

**Gereksinimler (FR-x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-3.1 | Zafer MUST tüm çipler toplanmış + (bayraklı seviyede) K6 kuralı sağlanmış olsun | AK-3.1 |
| FR-3.2 | Yıldız MUST par/karo bütçesine göre 1-3 olsun | AK-3.2 |
| FR-3.3 | Modal MUST faz çıkışından 1300ms sonra insin (animasyon + nefes) | AK-3.3 |

**Kabul Senaryoları (GWT):**

1. **AK-3.1 — GIVEN** 4 çipli seviye **WHEN** program 4'ünü de toplar **THEN** phase=victory; 3'ünde kalır + program yeniden çalıştırılabilir.
2. **AK-3.2 — GIVEN** optimal program par=6 **WHEN** oyuncu 6/7/8/9 karolu çözer **THEN** 3/3/2/1★.
3. **AK-3.3 — GIVEN** phase victory **WHEN** 1300ms beklenir **THEN** `.level-end` görünür; 770ms'de henüz yok.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-3.1 | Zafer koşulu | unit + e2e | ⬜ |
| AK-3.2 | Yıldız eşikleri | unit | ⬜ |
| AK-3.3 | Modal gecikmesi | e2e + gözle | ⬜ |

**T Görev Listesi:**

- [ ] T-4: zafer kontrolü + yıldız (game.ts)
- [ ] T-8: stagger + modal entegrasyonu

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Çip iki kez geçilir | Tek toplanır (set) |
| Bayraklı + çipler bitti ama bayrak başka hücrede | A3: bayrak "son duruş" → zafer yok → oyuncu ek komut yazar |
| Yeniden başlat (restart) | Aynı seviye, program + sayaçlar sıfır |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `model/game.ts#isSolved/starsForTiles` | Zafer + yıldız |
| `model/scoring.ts` | levelScore |
| `ui/RoboKodStage.tsx` | Modal + stagger |

### 6.4 UC-4 — Seviyeler: El Yapımı + Generator + Solver Par

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**

- dahil: el yapımı giriş seviyeleri (JSON), tohumlu generator, solver par, verifier matrisi, reddetme kuralı
- hariç: günlük mod (ileri iş)

**Akış:**

1. `levelNo` → tohum `baseSeed + levelNo*7919 + attempt*104729`.
2. El yapımı set (mod×kademe başına 2-3) sabit tohumla; sonrası generator.
3. Generator: grid + duvar + çip (+ bayrak) yerleşimi → **simülatör/solver par** → par bütçesi aşılırsa reddet (yeniden tohumla).
4. Verifier: her (mod × kademe × seed) için generator çıktısı replay edilip par yeniden hesaplanır + çözülebilirlik kanıtı.

**Gereksinimler (FR-x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-4.1 | Her seviye MUST deterministik tohumdan üretinsin (aynı tohum → aynı seviye + par) | AK-4.1 |
| FR-4.2 | Par MUST solver ile optimal bulunmuş olsun; verifier replay par'ı eşit olsun | AK-4.2 |
| FR-4.3 | Generator seviyesi MUST çözülebilir olsun (verifier kanıtı; reddedilen yeniden tohumlanır) | AK-4.3 |
| FR-4.4 | El yapımı seviyeler MUST par+slack bütçesine uysun (ders merdiveni bozulmasın) | AK-4.4 |

**Kabul Senaryoları (GWT):**

1. **AK-4.1 — GIVEN** tohum T **WHEN** iki kez üretilir **THEN** grid + çipler + par birebir aynı.
2. **AK-4.2 — GIVEN** seviye **WHEN** solver par P döner **THEN** verifier'ın optimal programı P karolu; P+1'le çözülen program ≥2★.
3. **AK-4.3 — GIVEN** 3 kademe × 30 tohum **WHEN** verifier çalışır **THEN** 90/90 çözülebilir + par tutarlı.
4. **AK-4.4 — GIVEN** el yapımı seviye **WHEN** bütçe kontrol edilir **THEN** par ≤ kademe bütçesi.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-4.1 | Determinizm | unit | ⬜ |
| AK-4.2 | Par kesinlik | unit (solver+verifier) | ⬜ |
| AK-4.3 | Çözülebilirlik matrisi | unit (3×3×30) | ⬜ |
| AK-4.4 | El yapımı bütçe | unit | ⬜ |

**T Görev Listesi:**

- [ ] T-2: solver.ts BFS + state memo + par (RED→GREEN + A2 ölçümü)
- [ ] T-3: levels.ts (el yapımı JSON + generator + verifier matrisi)

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| 60 denemede kabul yok | Seviye null → bir kademe yukarı tohumla (TetroSlot deseni) |
| Çipsiz seviye (yalnız bayrak) | Geçerli (A3 bayrak semantiğiyle) |
| par > bütçe | Generator reddeder, yeniden tohumlar |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `model/solver.ts#solvePar` | BFS + memo |
| `model/levels.ts#generateLevel/handcrafted/verify` | Pipeline + verifier |
| `model/levels.test.ts` | Matris |

### 6.5 UC-5 — Modlar, Hub, Kilit Zinciri, Ödül Kapısı

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**

- dahil: 3 mod × 3 kademe, hub kartları, zincir kilit (devLocksBypassed), `SKILL_REWARDS.zeka` kilidi (rozet/CTA/shake/i18n), skill tag'leri
- hariç: katalog altyapısı (mevcut), i18n dosyaları (T-9'da)

**Akış:**

1. Ana ekran kartı: RoboKod + skill tag (zeka/dikkat); Zeka < 100 → 🔒 rozet + `reward.lockNote` (TetroSlot precedent'i).
2. Hub: 3 mod kartı + kademe çipleri (Kolay açık; Orta Kolay bitince; Zor Orta bitince).
3. Zeka 100 → kilit açılır (canlı kilit dili: progress CTA + shake + yeşil flash).

**Gereksinimler (FR-x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-5.1 | Katalog MUST `skills: [{zeka,1},{dikkat,0.3}]` taşısın | AK-5.1 |
| FR-5.2 | `SKILL_REWARDS.zeka = robo-kod` MUST TetroSlot'u (dikkat) etkilemesin | AK-5.2 |
| FR-5.3 | Kademe kilidi MUST zincir olsun + `devLocksBypassed()` dev'de açsın | AK-5.3 |
| FR-5.4 | Reward kilidi MUST TetroSlot'un canlı kilit dilini birebir kullanın | AK-5.4 |

**Kabul Senaryoları (GWT):**

1. **AK-5.1 — GIVEN** katalog **WHEN** kontrat testi çalışır **THEN** robo-kod skill etiketleri geçerli.
2. **AK-5.2 — GIVEN** Zeka 100 + Dikkat 50 **WHEN** hub açılır **THEN** RoboKod açık, TetroSlot kilitli rozetli.
3. **AK-5.3 — GIVEN** dev build **WHEN** kilit kontrol edilir **THEN** 3 kademe açık; `forceLocks=1`'de zincir kuralı.
4. **AK-5.4 — GIVEN** Zeka 60 **WHEN** hub'da Başla'ya dokunulur **THEN** shake + progress CTA + `reward.lockNote` (e2e).

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-5.1 | Katalog kontratı | unit (catalog.test) | ⬜ |
| AK-5.2 | Reward eşlemesi | unit (skill.test) | ⬜ |
| AK-5.3 | Zincir kilit | unit (hub progress) | ⬜ |
| AK-5.4 | Canlı kilit dili | e2e | ⬜ |

**T Görev Listesi:**

- [ ] T-5: modül + hub + katalog + SKILL_REWARDS + kilit

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Zeka 100 + seviye ilerlemesi | Bağımsız — reward yalnız giriş kapısı |
| Prod'da kilit + dev flag | `unlockAll` yalnız işlevsel (TetroSlot K deseni) |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/app/src/entities/game/model/catalog.ts` | +robo-kod |
| `apps/app/src/entities/skill/model/SKILL_REWARDS` | zeka → robo-kod |
| `apps/app/src/pages/robo-kod-hub/` | Hub |
| `robo-kod/index.ts` | Modül |

### 6.6 UC-6 — İpucu, Ders, i18n

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**

- dahil: "Adım Göster" 2 coin (optimal sıradaki karo), ders (mod başına 2-3 adım, TutorialModal), TR/EN/RU
- hariç: coin mağazası (shell)

**Akış:**

1. İpucu → `hintFor` (solver'ın optimal programının oyuncu prefiksine göre ilk tutmayan karosu) → ray'a eklenir/vurgulanır; 2 coin; seviye başına 1.
2. İlk açılışta ders overlay'i (mod başına 2-3 adım).

**Gereksinimler (FR-x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-6.1 | İpucu MUST optimal çözümün ilk tutmayan karosu olsun; coin 2; seviye başına 1 | AK-6.1 |
| FR-6.2 | Ders MUST mod başına ≤3 adım + kapatılabilir | AK-6.2 |
| FR-6.3 | Tüm oyun içi metin MUST TR/EN/RU | AK-6.3 |

**Kabul Senaryoları (GWT):**

1. **AK-6.1 — GIVEN** par=5 program, oyuncu 3 karolu yazmış **WHEN** ipucu **THEN** optimal 4. karo eklenir, coin −2, ikinci ipucu disabled.
2. **AK-6.2 — GIVEN** ilk açılış **WHEN** ders gösterilir **THEN** ≤3 adım + Geç.
3. **AK-6.3 — GIVEN** dil RU **WHEN** hub/stage açılır **THEN** metinler RU.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-6.1 | İpucu semantiği + coin | unit + e2e | ⬜ |
| AK-6.2 | Ders | e2e | ⬜ |
| AK-6.3 | i18n | gözle + e2e | ⬜ |

**T Görev Listesi:**

- [ ] T-9: hint + TutorialModal + strings TR/EN/RU

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| İpucu + yürütme aynı anda | İpucu yalnız düzenleme fazında |
| Coin yetersiz | HintSheet disabled (shell) |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `model/game.ts#hintFor` | İpucu |
| `ui/strings.ts` | i18n |
| `ui/RoboKodStage.tsx` | Ders + HintSheet |

### 6.7 UC-7 — Sprite Pipeline

**Status:** ✏️ Specified (onay bekliyor)

**Kapsam:**

- dahil: `tools/sprites-prompts/robo-kod.mjs` teması + `sprites-spec.mjs` canvas girdileri + üretim koşumu
- hariç: fal.ai anahtarı (developer verir), Pixi atlas birleştirme (tek tek PNG)

**Akış:**

1. Tema dosyası: BASE_PROMPT (koyu tema, kalın kontur, soft cel) + ELEMENTS (describe) + OUT_DIR.
2. `SPRITE_SPECS`'e 8 element canvas girdisi eklenir (robo-kod bloğu, game7/shapetris blokları öncesi).
3. `FAL_KEY=... bun run sprites robo-kod --all` → `apps/games/src/robo-kod/assets/` (script: `bun tools/generate-sprite.mjs`, package.json `"sprites"`).

**Element listesi (canvas):**

| Element | Canvas | Not |
|:--------|:-------|:----|
| `robot` | 128×128 | tek sprite (yukarıdan görünüm, tepe noktası yukarı) — 4 yön runtime rotation |
| `wall` | 96×96 | full: true (tam kare karo, duvar) |
| `floor` | 96×96 | full: true (zemin karosu) |
| `chip` | 64×64 | toplanacak hedef |
| `flag` | 96×96 | bitiş |
| `tile-repeat` | 64×64 | döngü oku ikonu |
| `tile-when` | 64×64 | sensör ikonu |
| `bg-board` | 1024×1024 | bg: true (tahta arka planı, opsiyonel) |

**Gereksinimler (FR-x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-7.1 | Tema dosyası MUST pipeline sözleşmesine uysun (BASE_PROMPT/ELEMENTS/OUT_DIR) | AK-7.1 |
| FR-7.2 | Her element MUST SPRITE_SPECS canvas'ına normalize çıksın (Pixi anchor 0.5 güveni) | AK-7.2 |

**Kabul Senaryoları (GWT):**

1. **AK-7.1 — GIVEN** tema dosyası **WHEN** `generate-sprite.mjs robo-kod` yüklenir **THEN** element listesi + OUT_DIR okunur.
2. **AK-7.2 — GIVEN** `--all` koşumu **WHEN** biter **THEN** 8-9 PNG, hepsi canvas boyutunda, şeffaf zemin.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-7.1 | Tema sözleşmesi | gözle (koşum) | ⬜ |
| AK-7.2 | Normalize çıktı | gözle (koşum) | ⬜ |

**T Görev Listesi:**

- [ ] T-10: tema dosyası (`tools/sprites-prompts/robo-kod.mjs` — taslak `~/.opencode/plan/robo-kod-sprites-theme.mjs`) + `sprites-spec.mjs`'e 8 element canvas girdisi + `bun run sprites robo-kod --all` koşumu (FAL_KEY)

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Model yüz çizer (inanimate) | describe'da "no face" kalıbı korunur (dusenin-dostu notu); `robot` character: true |
| Prompt >1000 karakter | Pipeline 422 — describe kısa tutulur |
| 4 yön tek sprite'tan | Runtime rotation (0/90/180/270°) — yön-çizim riski yok (K15) |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `tools/sprites-prompts/robo-kod.mjs` | Tema (BASE_PROMPT + BG_BASE_PROMPT + ELEMENTS + OUT_DIR `apps/games/src/robo-kod/assets`) |
| `tools/sprites-spec.mjs` | Canvas girdileri (8 element: robot 128, wall/floor/flag 96, chip/tile-repeat/tile-when 64, bg-board 1024 bg:true) |
| `apps/games/src/robo-kod/assets/` | Çıktı |

## 7. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
|:------|:---------|
| `editing` | Palet açık; ekle/sil/n/sensör serbest; bütçe sayacı aktif |
| `running` | Ray kilitli; pointer yürür; STOP ile `editing`'e döner (program korunur) |
| `victory` | Stagger + 1300ms + LevelEndModal; Sonraki/Yeniden |
| Hata: boş program | ÇALIŞTUR no-op |
| Hata: derinlik/n tavanı | Editör engeller; model reddeder (savunma) |
| Hata: KOŞUL Patika'da | Palet'te yok; snapshot'ta gelirse model "path" varsayar (savunma) |
| Yan etki | Çip pop sesi, döngü rozeti, coin (hint), save (shell) |
| Limit | Grid ≤7×7; mask ≤2^16; bütçe ≤ par+4; derinlik ≤3 |

## 8. Başarı Kriterleri (SC-x)

| Kod | Kriter | Ölçüm |
|:----|:-------|:------|
| SC-1 | 3 mod × 3 kademe oynanır + çözülür | e2e matrisi |
| SC-2 | Par kesin: solver = verifier replay | unit (AK-4.2/4.3) |
| SC-3 | Responsive: 360×760 + 400×800 + 1440×950 taşma yok | e2e + gözle |
| SC-4 | Zafer şekli görülür: animasyon 770ms + modal 1300ms | e2e + gözle |
| SC-5 | Zeka 100 reward kilidi açılır/kapanır | e2e (AK-5.4) |
| SC-6 | Sprites pipeline'dan normalize çıkar | koşum logu |
| SC-7 | `bun run check` temiz | gate |
| SC-8 | i18n TR/EN/RU tam | gözle |

## 9. Aşama Eşlemesi (iş akışı)

| Aşama | Ürün |
|:------|:-----|
| 1. SPEC | Bu doküman |
| 2. JSDoc | T-1..T-3 model sözleşmeleri (simulator/solver/levels JSDoc) |
| 3. TEST | RED: simulator/solver/levels/game birim testleri + verifier matrisi |
| 4. IMPL | T-1..T-12 |
| 5. KAPANIŞ | §A/§B bu dokümana |

## 10. Açık Kararlar

| # | Konu | Durum |
|:--|:-----|:------|
| A1 | Konsol (400×800) fiziksel tuş haritası | İleri iş — touch-first ships; tuş haritası konsol donanımıyla |
| A2 | Solver BFS performansı 7×7 derinlik-3 (mask 2^16 × pos 49 × facing 4) | T-2'de ölçülür; patlarsa IDDFS + bütçe tavanı |
| A3 | Bayrak semantiği: son duruş mu, geçiş üzerine mi? | T-3/T-4'te netleşir (öneri: **son duruş** — çipler biter, robot bayrakta) |
| A4 | Sürükle-yeniden sıralama | Append+delete ships; sürükleme ileri iş |
| A5 | Adım-adım debugger (step-through) | İleri iş |
| A6 | Seviye sayısı/mode başına el yapımı içerik | T-3'te 2-3 giriş + generator; elit set A6 |

## 11. İleri İş (bu pakette YAPILMAZ — referans)

1. Konsol tuş haritası (A1) — donanım gelince.
2. Step-through debugger (A5).
3. Sürükle-yeniden (A4).
4. Günlük RoboKod modu (TetroVizyon K36 deseni).
5. Pixi atlas birleştirme (sprite sayısı büyürse).

## 12. T Görev Özeti

| T | Görev | Bağımlılık |
|:--|:------|:-----------|
| T-1 | `simulator.ts` — PC + döngü yığını + sensör + saf adım (RED→GREEN) | — |
| T-2 | `solver.ts` — BFS + state memo + par + A2 ölçümü | T-1 |
| T-3 | `levels.ts` — el yapımı JSON + generator + verifier matrisi (3×3×30) | T-1/T-2 |
| T-4 | `game.ts` — edit komutları + zafer + yıldız + hintFor + toSnapshot | T-1/T-2 |
| T-5 | Modül `index.ts` + bridge + hub + katalog + SKILL_REWARDS.zeka + kilit | T-4 |
| T-6 | `PixiBoard.tsx` — ResizeObserver + robot tween + çip pop + bayrak | T-4 |
| T-7 | `ProgramRail.tsx` + palet — 3 layout ailesi + blok UI + pointer | T-4 |
| T-8 | Yürütme UX — animasyon + döngü rozeti + stagger + modal 1300ms | T-6/T-7 |
| T-9 | İpucu (2 coin) + ders + strings TR/EN/RU | T-4 |
| T-10 | Sprite teması + SPRITE_SPECS + üretim (`bun run sprites robo-kod --all`, FAL_KEY) | — (paralel) |
| T-11 | e2e — mod×kademe matrisi + reward lock + responsive 360/400/1440 | T-5..T-9 |
| T-12 | Gate: `bun run check` + README/SPEC kapanış (§A/§B) | tümü |

**review_date:** 2026-12-31
