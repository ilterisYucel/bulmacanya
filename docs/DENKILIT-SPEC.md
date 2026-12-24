---
status: active
space: games
tags: [oyun, denkilit, hesaplama, kadran, kilit, orta-profil, spec]
review_date: 2026-12-23
---

# DENKİLİT — SPEC

> **İş akışı aşaması:** 1/5 — SPEC (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** ✅ Approved (2026-12-23) + **Revizyon K28** + **Revizyon K29 (halka→terim renk eşlemesi + isin ışın rengi = işaret rengi — 2026-12-24 onaylı — yürürlükteki tasarım)** — geliştirme sürüyor.
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [DESIGN-LANGUAGE](DESIGN-LANGUAGE.md), [SKILL-SISTEMI-SPEC](SKILL-SISTEMI-SPEC.md), [TAS-USTASI-SPEC](TAS-USTASI-SPEC.md), [README §2 / §4 / §7](../README.md), [AGENTS-GAMES.md](../AGENTS-GAMES.md)
> **Karar tarihi:** 2026-12-23 (plan görüşmesi: isim Denkilit, 3 mod, skill etiketi, yıldızsız skor onaylandı; K28 revizyonu: mod seti denklem/cark/isin, kompakt işaretler, büyük sayı çipleri).

## 0.1 REVİZYON K28 — DENKLEM KADRANI İŞARET BUTONLARI + ÇARK DENKLEMİ + GEOMETRİ (2026-12-23)

> K3/K4/K8'in bir kısmı **yürürlükten kalkmıştır**: `cift` (Çift Pencere) modu kaldırılmıştır (İşaret Işınları ile aynı mekaniğin kopyasıydı); yerine operatör **halkaları döndüren** **Çark Denklemi** (`cark`) gelmiştir. Denklem Kadranı'nda operatör halkaları kalkar, işaretler HUD ifade satırında kompakt buton olur. Tüm modlarda çip/halka geometrisi büyük okunur sayılar için sıkılaştırılır.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K28.1 | **Mod seti (3):** `denklem` (Denklem Kadranı) · `cark` (Çark Denklemi) · `isin` (İşaret Işınları). `cift` kaldırılır (kayıtlar yutulur: yalnız `denklem`, `cark`, `isin` geçerli) | `DenkMode`, i18n, hub, progress |
| K28.2 | **Denklem Kadranı v2:** sayı halkaları **3/4/5** (Kolay/Orta/Zor), tüm hücreler sayı. İşaretler bulmaca durumunda `ops[]` (halka−1 adet) olarak yaşar; HUD ifade satırında `n1 ⊕ n2 ⊕ n3 = v` kompakt **buton** (dokun = `+ ↔ −`, 1 hamle). **Kolay'da butonlar sabit/disabled** (üretim hep `+`); dar ekranda ifade satırı sarar | `tiers`, `puzzle`, `DenkilitStage`, `.denk-opbtn` |
| K28.3 | **Çark Denklemi (`cark`):** sayı/operatör halkaları dönüşümlü (`sayı · op · sayı · op …`, içten sayı ile), tek pencere ifadeyi okur; **operatör halkaları döner** (tek yönde `+/−` kombinasyonuyla hedefe ulaş). Kademe: Kolay **5 bant** (3 sayı + 2 op, 1–6, hedef 2–15) · Orta **7 bant** (4 sayı + 3 op, 1–9, hedef 2–27) · Zor **7 bant** (4 sayı + 3 op, 1–12, hedef 3–40, çözümde ≥1 `−`). Op halkaları da dönüşle 1 hamle sayar | `buildCark`, TIER_RULES, `Dial` |
| K28.4 | **Geometri sıkılaştırma:** çip doluluğu **0.85 token** (sayı, tüm modlar); `cark` op çipleri **0.6 token** (dolgun renkli rozet: `+` mor, `−` amber) ve op bantları **dar (0.62 token)** — sayılar kadar yer yemez ama göze çarpar. `isin` yuvaları **8/12/16/20** (`4·(r+2)`), iç halka yarıçapı **1.28 token** (dev boşluk gider). `denklem`/`cark` yuvaları `6+4r`; `denklem`/`cark`/`isin` iç yarıçap 1.0 / 1.0 / 1.28 | `layout.ts`, `tiers.ts` |
| K28.5 | **Bant-tabanlı `ringAt`:** halka merkezleri bant genişliklerinden hesaplanır (sayı 1.0, op 0.55 token); dokunma bandı kendi aralığında seçilir | `layout.ts` |
| K28.6 | **İpucu:** çözülmemişse önce ilk yanlış kadran dönüşünü, hepsi doğruysa ilk yanlış işareti çözer (denklem'de `ops`); ikisi de doğruysa `hintAvailable=false`, hamle +1 | `hints.ts`, `index.ts` |
| K28.7 | **API:** `toggleOp(index)` eklenir (yalnız `denklem`'de etkili); snapshot `ops` + `solutionOps` taşır. Skor, kilit, coin, cift→cark dışında kalan kurallar aynen geçerli | `DenkApi`, `index.ts` |

**K28 GWT:**

1. **AK-28.1 — GIVEN** her mod/kademe **WHEN** bulmaca üretilir **THEN** `denklem` 3/4/5 sayı halkası + `ops` 2/3/4 (Kolay hep `+`, Zor çözümde ≥1 `−`), `cark` 5/7/7 bant alternatif sayı/op (Zor çözüm ifadesinde ≥1 `−`), `isin` 3/3/4 halka × 2/3/4 ışın ve yuvalar 8/12/16/20.
2. **AK-28.2 — GIVEN** 3 mod × 3 kademe × 20 tohum **WHEN** çözüm dönüşleri + çözüm işaretleri uygulanır **THEN** ifade hedefe eşit, `phase=victory`.
3. **AK-28.3 — GIVEN** `cark` Orta **WHEN** op halkası 1 yuva döner **THEN** okunan ifade değişir, hamle +1; **GIVEN** hedef aralığı dışı üretim **THEN** yeniden dener, hedefler pozitif.
4. **AK-28.4 — GIVEN** `denklem` Kolay **WHEN** işaret butonları render edilir **THEN** disabled; **GIVEN** Orta/Zor **WHEN** `toggleOp` **THEN** `ops[i]` değişir, ifade değeri değişir, hamle +1.
5. **AK-28.5 — GIVEN** tüm kadranlar çözümde ama işaret yanlış **WHEN** ipucu istenir **THEN** işaret çözüme gelir; her şey doğruyken `hintAvailable=false`.
6. **AK-28.6 — GIVEN** 360px genişlikte `denklem` Zor / `cark` Zor / `isin` Zor **WHEN** layout hesaplanır **THEN** `valid=true`, `token ≥ 24`, sayı çipi `≥ 0.84 token`.
7. **AK-28.7 — GIVEN** 200 tohum × 3 kademe rastgele dönüş + işaret değişimi **WHEN** ipucu döngüsü uygulanır **THEN** daima zafer; değişmezler tutarlı.

## 0.2 REVİZYON K29 — HALKA→TERİM RENK EŞLEMESİ + IŞIN RENGİ (2026-12-24)

> Denklem Kadranı'nda işaretler HUD'a taşındığından (K28) "halkanın tepesindeki sayı üstteki ifadenin hangi terimidir?" bağı ilk bakışta görünmüyordu; `isin`de de ışın ile işlem (+/−) arasındaki bağ yalnız merkez rozetle kuruluyordu. K29 iki moda görsel eşleme ekler (saf UI; model değişmez).

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K29.1 | **Halka→terim renk eşlemesi (`denklem` + `cark`):** 12 hizasındaki (okunan) sayı çipi, denklemdeki terimle aynı **terim rengini** kenarlık olarak taşır (`--term-color`). Terim renkleri op dolgularından ayrı kanal: cyan · pembe · limon · mavi · turuncu (5 terime kadar; `cark`ta op halkaları atlanır, terim sırası yalnız sayı halkaları). Sade renk — numara rozeti yok | `ui/termColors.ts`, `Dial.tsx`, `DenkilitStage.tsx`, CSS `.is-read` / `.is-term` |
| K29.2 | **Seçili halka vurgusu:** seçili halkanın okunan çipi kalın halka + parlama, ifadedeki terimi hafif dolgulu → "çevirdiğim halka şu terimi değiştirir" | `.is-selected-ring`, `.denk-expr__num.is-term.is-selected` |
| K29.3 | **`isin` ışın rengi + yön çipleri = merkez rozet işareti:** `+` ışını mor, `−` ışını amber (rozet dolgularıyla aynı); **her ışın yönündeki sayı çipleri de o ışının renginde halka taşır** (`is-dir` / `is-minus`; okunan yuva = `readerSlot`, 4 yönde birer çip/halka). Hedef tutunca ışın, çipler ve rozet yeşile döner. Zor'da iki `+`/iki `−` aynı renkte — bilinçli kabul (aynı renk = aynı işlem) | `Dial.tsx` `.denk-ray.is-minus` + `.denk-chip--num.is-dir`, CSS |
| K29.4 | **Metin:** mod ipuçları + ders adımları renk eşlemesini anlatır ("Tepedeki renkli sayı, ifadedeki aynı renkli terime gider"; "mor ışın toplar, amber ışın çıkarır") | `ui/strings.ts` |
| K29.5 | **`isin` HUD okuyucu çipleri:** soldaki `yön + işaret` etiketi kaldırıldı (küçük ve "2, −2" gibi karışıyordu) — yalnız **yön oku** kalır (büyük/kalın, 21px, işaret renginde); çipin **çerçevesi işaret renginde** (mor `+`, amber `−`, hafif tint); `←` ayırıcısı `isin`de `=` olur (batı okuyla karışmasın); tutunca yeşil. Çipler `flex-wrap` ile responsive kalır. Erişilebilirlik: `aria-label` "Kuzey, artı" + `data-denk-reader-op` | `DenkilitStage.tsx`, `.denk-reader--isin`, `STR.readerDirLabel` |

**K29 GWT:**

1. **AK-29.1 — GIVEN** `denklem` Orta **WHEN** sahne çizilir **THEN** her halkanın okunan çipi `data-denk-read="true"` + `data-denk-term=i`; o çipin `--term-color` değeri ifadedeki `i`. terimin `--term-color` değerine eşit; çipin değeri terimin metnine eşit.
2. **AK-29.2 — GIVEN** halka döndürülür **WHEN** okunan yuva değişir **THEN** yeni çip işaretlenir, ifade terimi yeni değeri gösterir.
3. **AK-29.3 — GIVEN** `cark` Orta **WHEN** sahne çizilir **THEN** yalnız sayı halkalarının okunan çipi işaretlenir; terim sırası 0..N−1 ardışık.
4. **AK-29.4 — GIVEN** `isin` Zor **WHEN** sahne çizilir **THEN** ışın sayısı = okuyucu sayısı; her ışın `data-denk-ray-op` = okuyucu işareti; `−` ışınları `is-minus` sınıfını taşır; açık `+` ve `−` ışınlarının renkleri farklı; **her ışın yönündeki sayı çipleri** (`[data-denk-dir-op]`, sayı = okuyucu × halka) o ışının işaretini taşır ve `+`/`−` çiplerinin gölge-halka renkleri farklıdır.
5. **AK-29.5 — GIVEN** `isin` **WHEN** HUD çizilir **THEN** her okuyucu çipinde yalnız yön oku vardır (`+`/`−` glifi yok), `is-plus`/`is-minus` sınıfı işaretle uyumlu ve `+`/`−` çiplerinin çerçeve renkleri farklıdır.

## 1. Amaç ve Bağlam

**Denkilit** (modül ID: `denkilit`) — **kadran kilitli hesaplama oyunu** (orta profil). SözKilit ve DesenÇarkı'nın dönen kadran kilidi matematikle birleşir: kadranlardan okunan sayılar/operatörler ifade kurar, hedef sayılara ulaşılır. Amaç, `hesaplama` + `dikkat` becerilerini besleyen, 7–70 yaşın keyifle oynadığı (7 biraz zorlanabilir, yetişkin sıkılmaz), süre ve kayıp baskısı olmayan bir oturum sunmak.

- **Tür:** Sıra tabanlı bulmaca / kadran kilit (hesaplama ağırlıklı)
- **Hedef kitle:** 7–70 yaş; kural tek cümle, karar planlama gerektirir
- **Oturum:** 1–3 dk mod başına; bölüm ~30–60 sn
- **Kontroller:** Yalnız **dokunma/sürükleme** — kadranı sürükle = döndür, halkaya dokun = 1 yuva ilerle; köşe ⟲/⟳ butonları; süre baskısı YOK
- **Ton:** Sıcak atölye/kilit hissi; yuvarlak kadranlar, rakam çipleri, yumuşak parlama
- **Skill bağlantısı:** katalogda `skills: [{ hesaplama: 1.0 }, { dikkat: 0.5 }]` — `SKILL_REWARDS` dokunulmaz (ödül oyunu DEĞİL)
- **DenklemKurdu ilişkisi:** ayrı oyun — bu repoda SPEC'i yok (planı ayrı bilgisayarda); Denkilit bağımsız yeni paket, çakışma yok

### 1.1 Kapsam

| Katman | Dahil | Hariç |
| :----- | :---- | :---- |
| Oyun modülü | Kadran kilit çekirdeği (3 okuma modu: denklem/cift/isin), tersine deterministik üretim, 3 mod × 3 kademe, skor, ipucu (1 tür), moda özel mini ders | Çarpma/bölme, süreli mod, iki oyunculu, ses motoru, geri al, günlük tohum modu, yıldız/par solver, kayıp koşulu |
| UI | `GameScreen` kabuğu + DOM kadran (erişilebilir butonlar), `HintSheet`, `LevelEndModal`, `TutorialModal`, rakam çipleri (yalnız sayı) | Pixi canvas (kadran DOM — K9), yeni PNG asset seti |
| Entegrasyon | `IGameModule` (`saveRequested`), lazy kayıt, Home kartı + hub (`denkilit-hub`), checkpoint/progress/tutorial, coin (`levelCoinReward`), `skillGains("denkilit", tier)` | Backend/sync, liderlik tablosu, yeni ödül oyunu eşlemesi |
| Katalog/i18n | `GAME_CATALOG` girdisi + skills, yeni `dial` ikonu, hub/mod/kademe metinleri TR/EN/RU | Oyun içi sahne metinleri yalnız TR (repo deseni) |

### 1.2 Nasıl Oynanır — Oynanış Rehberi

Kadranlar iç içedir; her kadran yuvalarında **sayılar** (ve Denklem modunda **operatörler**) taşır. Kadranı sürükleyince (veya halkaya dokununca) döner; her yuva adımı **1 hamle**dir.

- **Denklem Kadranı (`denklem`):** Kadranlar içten dışa `sayı · işlem · sayı · işlem · sayı` dizilir. Üstteki **okuma penceresi** bir denklemi okur (ör. `6 + 4 − 3`), soldan sağa değerlendirilir. Hedef **HEDEF** sayıyı tut.
- **Çift Pencere (`cift`):** Kadranlar sayı taşır. **Üst pencere sayıları toplar**, **alt pencere (karşı yön) çıkarır** (ilk sayıdan diğerleri düşülür). İki hedef de aynı anda tutmalı.
- **İşaret Işınları (`isin`):** DesenÇarkı gibi çok yönlü: kuzey ışını toplar, güney çıkarır, doğu toplar, batı çıkarır (kademeye göre 2/3/4 ışın). Her ışının kendi hedefi var; **hepsi aynı anda** tutmalı. Tek kadran dönüşü tüm ışınları birden değiştirir.

Yanlış hamle cezası yoktur; kadranları istediğin kadar çevirebilirsin (hamle sayısı yalnız skoru etkiler). Kalan ipucu: **Halka Göster** (1 coin) yanlış duran bir kadranı çözüm dönüşüne getirir.

## 2. Kararlar (ZORUNLU — kullanıcı onaylı, tarihli)

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K1 | **Kimlik:** ad **Denkilit**, modül ID `denkilit` (SözKilit `cilingir` emsali); yeni ikon **`dial`** (el çizimi, 24×24); orta profil; ödül oyunu DEĞİL | `GAME_CATALOG`, `packages/ui/src/icons.ts` |
| K2 | **Kadran mekaniği:** iç içe DOM kadranlar; **sürükle = döndür** (mutlak açı eşleme), halkaya dokunma = 1 yuva; her yuva adımı 1 hamle; pencere/ışınlar kadran başına bir sembol okur; ifadeler **soldan sağa** değerlendirilir (öncelik yok), ara değer negatif serbest, hedefler pozitif | `model/puzzle.ts`, `ui/DenkilitStage.tsx` |
| K3 | **3 mod × 3 kademe:** `denklem` (Denklem Kadranı) · `cift` (Çift Pencere) · `isin` (İşaret Işınları); kilit Kolay→Orta→Zor (hub, `devLocksBypassed` bypass) | `DenkMode`, hub |
| K4 | **Kademe merdiveni:** aşağıdaki `TIER_RULES` (başlangıç değerleri, A1) | `model/tiers.ts` |
| K5 | **Tersine üretim + determinizm:** `mulberry32` tohumlu; çözüm dönüşlerinden hedefler hesaplanır, hedefler pozitif ve aralıkta olana dek yeniden doldurulur → her bölüm çözülebilir; başlangıç dönüşleri çözümden farklı üretilir (açılışta çözülmüş başlamaz); `isin` Orta/Zor'da **ψ çeldirici** (DesenÇarkı R2 deseni): son ışın hariç tüm ışınlar ψ dönüşünde hedefi tutar, son ışın bilerek tutmaz | `generatePuzzle`, `puzzle.test.ts` |
| K6 | **Skor:** `max(100, kadran × ışın × 80 − hamle × 5)`; yıldız yok; **kayıp yok** (`phase: playing | victory`); zaferde tek `saveRequested {mode, tier, levelNo+1, completed:true}` | `model/scoring.ts`, `index.ts` |
| K7 | **İpucu:** tek tür `ipucu` (1 coin) — çözüm dönüşünde olmayan **ilk** kadranı çözüme getirir (uygular); tüm kadranlar çözümdeyse/oyun bittiyse `hintAvailable=false` | `model/hints.ts`, `HintSheet` |
| K8 | **Görsel dil:** kadran yuvaları **yalnız sayı** gösteren **dolgun parlak** rakam çipi (fildişi dolgu + koyu rakam; ≥10 altın dolgu; pip/nokta YOK) ve dolgun renkli operatör rozeti (`+` mor, `−` amber); token renkleri (`--bc-*`), yeni PNG yok | `ui/Dial.tsx`, `denkilit.css` |
| K9 | **Erişilebilirlik:** DOM (Pixi yok), 44px+ dokunma/sürükleme, `prefers-reduced-motion`, kadran `aria-label`; süre baskısı yok | CSS + UI |
| K10 | **Entegrasyon:** katalog `denkilit` → skills **hesaplama 1.0 + dikkat 0.5** (`SKILL_REWARDS` boş); `denkilit-hub` (3 mod kartı + kademe butonları, kilit zinciri); moda özel ders `denkilit.tutorial.<mode>` (TutorialModal, hub "Nasıl Oynanır?"); hub i18n TR/EN/RU, sahne metinleri TR; coin hub'da `levelCoinReward`, skill `skillGains("denkilit", tier)` | katalog, hub, i18n, README |
| K11 | **Yaşam döngüsü:** `ModuleLifecycle`; girdi yalnız `playing`'de; zafer sonrası girdi reddedilir; `restart` = yeni tohum (yeni tahta), `nextLevel` = levelNo+1; bilinmeyen mod/kademe `WRONG_STATE`; `exit` DOM/dinleyici temizliği | `index.ts` |
| K12 | **Testler:** model birim + çözülebilirlik (20 tohum × 3 mod × 3 kademe) + fuzz (200×3) + e2e (9 mod/kademe + kilit + ders + ipucu/coin + sürükleme) | testler |

### K4 — `TIER_RULES` (başlangıç değerleri)

| Mod | Kolay | Orta | Zor |
| :-- | :---- | :--- | :-- |
| `denklem` | 5 kadran (3 sayı + 2 op), yalnız `+`, sayı 1–6, hedef 2–18 | 7 kadran (4 sayı + 3 op), `+`/`−`, sayı 1–9, hedef 2–27 | 9 kadran (5 sayı + 4 op), en az 1 `−`, sayı 1–9, hedef 3–36 |
| `cift` | 3 kadran, 1–9; T+ 3–27 · T− 1–9 | 4 kadran, 1–9; T+ 4–36 · T− 1–9 | 5 kadran, 1–12; T+ 5–45 · T− 1–12 |
| `isin` | 3 kadran × 2 ışın (K `+`, G `−`), 1–9 | 3 kadran × 3 ışın (K+, G−, D+) + ψ, 1–9 | 4 kadran × 4 ışın (K+, G−, D+, B−) + ψ, 1–9 |

- **Yuva sayıları:** `denklem`/`cift` — `slotsFor(r) = 6 + 4r` (çift → alt pencere tam karşı yuvayı okur); `isin` — `slotsFor(r) = 8(r + 2)` (4'e bölünür → ışın yuvaları tam hizalı).
- **Yerleşim:** `denklem`/`cift` iç halka yarıçapı `1.0 token`; `isin` `2.04 token` (16 yuvalı iç halka); `token = min(genişlik, yükseklik − üstBant) / (2·(innerUnits + kadran − 0.5))`; `token < 18px` → `valid=false`.
- **Değerlendirme:** `denklem` ifadesi `sayı (op sayı)*` soldan sağa; sayısal pencere/ışın (`+`) tüm sayıların toplamı, (`−`) `ilk − kalanlar` (soldan sağa). `−` hedefi üretimde ≥ 1 garantilenir.

## 3. Mimari

### 3.1 Oyun modülü (`apps/games/src/denkilit/`)

```
denkilit/
  index.ts               # DenkilitModule (ModuleLifecycle, DenkApi, __denkilit köprüsü)
  model/                 # SAF — yalnız relative + @bulmacanya/shared (purity)
    types.ts             # DenkMode, DenkTier, DenkSlot, DenkReader, DenkSnapshot, DenkApi, payload
    tiers.ts             # TIER_RULES (3 mod × 3 kademe), slotsFor, innerUnits
    puzzle.ts            # generatePuzzle, readerValue, readerSlot, isSolved, matchedMask, rotate, mulberry32
    layout.ts            # calculateLayout, ringRadius, ringAt, angleAt, slotPos
    hints.ts             # HINT_COSTS, canHint, applyHint
    scoring.ts           # levelScore
    puzzle.test.ts, layout.test.ts, playability.test.ts
  ui/
    DenkilitStage.tsx    # GameScreen + DOM kadran + HUD + HintSheet/LevelEndModal/TutorialModal
    Dial.tsx             # kadran halkası + sayı/op çipleri
    strings.ts           # sahne TR metinleri + moda özel TUTORIAL
    denkilit.css         # token tabanlı stiller
```

- `model/` **saf**: React/DOM/Pixi/localStorage yasak (purity listesine eklenir). Tüm oyun kuralları burada; UI yalnız snapshot çizer + `api` çağırır.
- `index.ts` `ModuleLifecycle`'tan türer; `getSnapshot`, `subscribe`, `rotate`, `setRotation` (sürükleme + deterministic e2e), `requestHint`, `restart`, `nextLevel`, `exit`; `saveRequested` yalnız zaferde bir kez.

### 3.2 App entegrasyonu

- `apps/app/src/entities/game/model/catalog.ts`: `denkilit` girdisi + skills (K10) + `catalog.test.ts` güncellemesi.
- `apps/app/src/pages/denkilit-hub/` (`index.ts`, `ui/DenkilitHub.tsx`, `lib/progress.ts` + test): `GameHero` + `CoinButton` + `ThemePicker hidden`; 3 mod kartı × kademe butonları; kilit `denkilit.progress`; `writeCheckpoint` = coin + skill; ders bayrağı `denkilit.tutorial.<mode>`.
- `apps/app/src/app/App.tsx`: `registerGame("denkilit", ...)`; view `denkilit-hub`; hub yönlendirmesi; `HINT_COSTS` importu.
- `apps/games/package.json`: `./denkilit`, `./denkilit/hints` export + `e2e:denkilit`; `scripts/check-purity.ts` listesine `denkilit`.
- `packages/ui/src/icons.ts` + `test/icons.test.ts`: `dial` ikonu (32→33).
- i18n: `games.denkilit.title/description`, `mode.denkilit.{denklem,cift,isin}.{name,desc}` TR/EN/RU.
- README §2 Hesaplama satırı + Sürüm/Değişiklik notu.

### 3.3 Purity Kuralları (ZORUNLU)

1. `denkilit/model/` yalnız relative import + `@bulmacanya/shared` (purity lint listesine eklenir).
2. Kadran/bulmaca/skor kararları saf fonksiyon; UI hesaplamaz, `api` üzerinden çağırır.
3. Rastgelelik `mulberry32` + tohum; `Math.random` yasak (deterministik test).
4. Coin/skill yazımı yalnız hub `writeCheckpoint` üzerinden; modül coin yazmaz/yaymaz (payload delta yok).
5. Sabit renk/ölçü token'ları `--bc-*`; oyun-özel değerler `denkilit.css` başında tanımlı.

## 4. Use Case'ler

### 4.1 UC-1 — Kadran çekirdeği, üretim ve değerlendirme

**Status:** ✅ Approved

**Kapsam:**
- dahil: kadran/yuva modeli, sembol değerlendirme, tersine üretim (3 mod), determinizm, çözülebilirlik
- hariç: mod hedefleri dışındaki skor/ipucu (UC-2/UC-3), hub (UC-4)

**Akış:**
1. Modül `start` → `TIER_RULES[mode][tier]` ile tohumlu bulmaca üretilir (`generatePuzzle`).
2. Kadran sürüklenir/dokunulur → `rotations` güncellenir, hamle +1, okunan değer(ler) yeniden hesaplanır.
3. Tüm okuyucuların değeri hedefine eşit olunca → zafer.

**Gereksinimler (FR-1):**
| Kod | Gereksinim | Eşleşme |
| :-- | :--------- | :------ |
| FR-1.1 | `denklem` kadranları `sayı (op sayı)+` dizilir (içten dışa sayı ile başlar, dönüşümlü); `cift`/`isin` tüm kadranlar sayıdır | AK-1.1 |
| FR-1.2 | Üretim tersinedir: çözüm dönüşleri `solution` için tüm okuyucu hedefleri değerlerle eşleşir; hedefler pozitif ve kademe aralığındadır | AK-1.2 |
| FR-1.3 | `denklem` değerlendirmesi soldan sağa; ara değerler negatif olabilir, hedef pozitif | AK-1.3 |
| FR-1.4 | `isin` yuva formülü `slotsFor(r)=8(r+2)`, ışın ofseti `raySlot(d,n)=d·n/4`; bir kadran dönüşü tüm ışın değerlerini etkiler | AK-1.4 |
| FR-1.5 | `isin` Orta/Zor'da ψ çeldirici: son ışın hariç tüm ışınlar ψ dönüşünde hedefi tutar, son ışın tutmaz (çözüm φ hepsini tutar) | AK-1.5 |
| FR-1.6 | Başlangıç dönüşleri çözüm değildir (açılışta zafer olmaz); aynı `(mode, tier, seed)` birebir aynı bulmacayı verir | AK-1.6 |
| FR-1.7 | Kadran dönüşü moda göre sarılır (`(x % n + n) % n`); geçersiz kadran indeksi yok sayılır | AK-1.7 |

**Kabul Senaryoları (GWT):**
1. **AK-1.1 — GIVEN** her mod/kademe **WHEN** bulmaca üretilir **THEN** `denklem`'de kadran sayısı 5/7/9 ve parite sayı-op dönüşümlü, `cift` 3/4/5 sayı, `isin` 3/3/4 sayı ve ışın sayısı 2/3/4'tür.
2. **AK-1.2 — GIVEN** 3 mod × 3 kademe × 20 tohum **WHEN** `solution` dönüşleri uygulanır **THEN** tüm okuyucu değerleri hedeflerine eşittir, `isSolved=true` ve hedefler pozitiftir.
3. **AK-1.3 — GIVEN** `denklem` ifadesi `9 − 4 + 3` **WHEN** değerlendirilir **THEN** sonuç 8'dir; `3 − 6 + 10` → 7.
4. **AK-1.4 — GIVEN** `isin` Zor **WHEN** tek kadran 1 yuva döner **THEN** 4 ışının en az biri değişir; ışın yuvaları 12/16/20/24 yuvada tam kardinal açıdadır.
5. **AK-1.5 — GIVEN** `isin` Orta/Zor tohum **WHEN** ψ dönüşleri uygulanır **THEN** son ışın dışındaki ışınlar `matched=true`, son ışın `false`; `solution` ile hepsi `true`.
6. **AK-1.6 — GIVEN** her tohum **WHEN** `initial` incelenir **THEN** `isSolved(initial)=false`; aynı tohumla iki üretim birebir aynıdır.
7. **AK-1.7 — GIVEN** dönüş `slots + 3` **WHEN** `rotate` uygulanır **THEN** `rotation = 3`; bilinmeyen indeks durumu değiştirmez.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
| :-- | :----- | :---- | :---- |
| AK-1.1 | Mod/kademe kadran-ışın yapısı | unit | ⬜ |
| AK-1.2 | Tersine üretim çözülebilirlik | unit + property | ⬜ |
| AK-1.3 | İfade soldan sağa değerlendirme | unit | ⬜ |
| AK-1.4 | Işın yuva hizası + etki | unit | ⬜ |
| AK-1.5 | ψ çeldirici | unit | ⬜ |
| AK-1.6 | Determinizm + çözülmemiş başlangıç | unit | ⬜ |
| AK-1.7 | Dönüş sarma + geçersiz indeks | unit | ⬜ |

**T Görev Listesi:**
- [ ] T-1.1: `model/types.ts`, `tiers.ts`
- [ ] T-1.2: `model/puzzle.ts` (üretim, değerlendirme, rotate, isSolved)
- [ ] T-1.3: `model/layout.ts` (geometri)
- [ ] T-1.4: `puzzle.test.ts` + `layout.test.ts` (AK-1.1..1.7)

**Edge Cases:**
| Durum | Davranış |
| :---- | :------- |
| `−` işlemli okuyucu negatif/0 hedef üretirse | Üretim o kadranı yeniden doldurur (hedef ≥ 1 garantisi) |
| `denklem` ifadesi hedef aralığı dışında çıkarsa | Üretim tekrar dener (sınırlı döngü, deterministik) |
| ψ için uygun boş dönüş bulunamazsa | O kadran için çeldirici yok (`trap=null`), çözüm etkilenmez |
| `collision`: aynı yuva iki ışın hedefi | `raySlot` kardinal olduğundan çakışmaz; ψ yerleşiminde boş yuva aranır |

### 4.2 UC-2 — Modlar, kademeler, zafer/skor

**Status:** ✅ Approved

**Kapsam:**
- dahil: 3 mod akışı, kademe kuralları, zafer, skor, `saveRequested`, ders, yeniden/sonraki
- hariç: hub kilit/coin yazımı (UC-4)

**Akış:**
1. Hub `(mode, tier, levelNo)` + tohumla modülü başlatır.
2. Oyuncu kadranları çevirir; her `rotate`/`setRotation` hamle +1, `isSolved` kontrol edilir.
3. Çözülünce `phase=victory`, `score += levelScore(...)`, tek `saveRequested`.
4. `restart` aynı mod/kademede yeni tohum; `nextLevel` levelNo+1.

**Gereksinimler (FR-2):**
| Kod | Gereksinim | Eşleşme |
| :-- | :--------- | :------ |
| FR-2.1 | `denklem`: tek pencere (üst) ifade hedefi tutunca zafer | AK-2.1 |
| FR-2.2 | `cift`: üst toplam ve alt çıkarma hedeflerinin **ikisi de** tutunca zafer; biri tutup diğeri tutmazsa oyun sürer | AK-2.2 |
| FR-2.3 | `isin`: kademenin tüm ışınları hedefi tutunca zafer; ψ durumunda zafer yok | AK-2.3 |
| FR-2.4 | Skor `max(100, kadran × ışın × 80 − hamle × 5)`; zaferde `lastGain` eklenir, `score` olayı yayılır | AK-2.4 |
| FR-2.5 | Zaferde tek `saveRequested {mode, tier, levelNo+1, completed:true}`; tekrar zaferde yeni payload yok | AK-2.5 |
| FR-2.6 | `restart` yeni tohum (aynı kademe, `attempt` artar), `nextLevel` levelNo+1; ikisi de sıfır hamle/durumla başlar | AK-2.6 |
| FR-2.7 | Bilinmeyen mod/kademe `WRONG_STATE` hatası | AK-2.7 |

**Kabul Senaryoları (GWT):**
1. **AK-2.1 — GIVEN** `denklem` Kolay **WHEN** pencere ifadesi hedefe eşitlenir **THEN** `phase=victory`, skor formülü uygulanır.
2. **AK-2.2 — GIVEN** `cift` **WHEN** üst toplam hedefte, alt çıkarma değil **THEN** `phase=playing`; alt da hedefe gelince `victory`.
3. **AK-2.3 — GIVEN** `isin` Orta **WHEN** ψ dönüşleri uygulanır **THEN** `phase=playing`; `solution` uygulanınca `victory`.
4. **AK-2.4 — GIVEN** 12 hamlede çözülen Zor `isin` **WHEN** zafer **THEN** `score = max(100, 4×4×80 − 60) = 1220`.
5. **AK-2.5 — GIVEN** zafer **WHEN** faz `victory` **THEN** tam bir `saveRequested`; `restart`+tekrar zaferde yeni payload.
6. **AK-2.6 — GIVEN** oyun **WHEN** `restart` **THEN** yeni tohum, hamle 0, `phase=playing`; `nextLevel` → levelNo+1.
7. **AK-2.7 — GIVEN** `tier=bilinmeyen` **WHEN** modül başlatılır **THEN** `WRONG_STATE`.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
| :-- | :----- | :---- | :---- |
| AK-2.1 | Denklem zaferi | unit | ⬜ |
| AK-2.2 | Çift pencere iki kısıt | unit | ⬜ |
| AK-2.3 | Işın zaferi + ψ direnci | unit | ⬜ |
| AK-2.4 | Skor formülü | unit | ⬜ |
| AK-2.5 | Tek `saveRequested` | unit | ⬜ |
| AK-2.6 | Restart/nextLevel | unit | ⬜ |
| AK-2.7 | Bilinmeyen mod/kademe reddi | unit | ⬜ |

**T Görev Listesi:**
- [ ] T-2.1: `model/scoring.ts`
- [ ] T-2.2: `index.ts` modül + api-types
- [ ] T-2.3: modül/zafer testleri (AK-2.1..2.7)

**Edge Cases:**
| Durum | Davranış |
| :---- | :------- |
| Zafer sonrası döndürme | Girdi reddedilir (durum değişmez) |
| `setRotation` hedef zaten çözümse | Anında zafer (hamle sayılır) |
| Bozuk `seed`/opsiyon | Varsayılan `kolay` + tohum yalnız modül dışından; bilinmeyen mod/kademe hata |

### 4.3 UC-3 — İpucu, coin, skill ve kayıt entegrasyonu

**Status:** ✅ Approved

**Kapsam:**
- dahil: `HINT_COSTS`, `coinHintHost`, `HintSheet`, `saveRequested` payload, hub `writeCheckpoint` (coin + `applySkillGains`), katalog skills
- hariç: ödüllü reklam değişikliği, yeni `SKILL_REWARDS`

**Gereksinimler (FR-3):**
| Kod | Gereksinim | Eşleşme |
| :-- | :--------- | :------ |
| FR-3.1 | `HINT_COSTS["ipucu"] = 1`; `applyHint` çözümde olmayan ilk kadranı çözüm dönüşüne getirir (uygular, hamle +1); tüm kadranlar çözümdeyken/zaferde `hintAvailable=false` | AK-3.1 |
| FR-3.2 | `coinHintHost` onayı olmadan ipucu verilmez; bakiye yetersizse `HintSheetButton` disabled | AK-3.2 |
| FR-3.3 | Hub `writeCheckpoint`: `levelCoinReward(tier, levelNo)` + `applySkillGains(skillGains("denkilit", tier))`; `denkilit.checkpoint`/`denkilit.progress` yazılır; kilit Kolay→Orta→Zor | AK-3.3 |
| FR-3.4 | Katalog: `denkilit` skills `hesaplama 1.0 + dikkat 0.5`; `SKILL_REWARDS` boş kalır | AK-3.4 |

**Kabul Senaryoları (GWT):**
1. **AK-3.1 — GIVEN** çözülmemiş `denklem` bulmacası **WHEN** ipucu istenir **THEN** ilk yanlış kadran `solution[ring]` değerine gelir, hamle +1, bakiye −1 coin; tüm kadranlar çözümdeyken istek reddedilir.
2. **AK-3.2 — GIVEN** bakiye 0 **WHEN** `HintSheet` açılır **THEN** maliyet chip'i 1, ipucu butonu disabled.
3. **AK-3.3 — GIVEN** `denkilit` Kolay levelNo 1 zaferi **WHEN** hub `writeCheckpoint` çağrılır **THEN** 1 coin, hesaplama +1, dikkat +1; geçersiz payload yazmaz.
4. **AK-3.4 — GIVEN** katalog **WHEN** kontrat testi koşar **THEN** `denkilit` skills hesaplama 1.0 + dikkat 0.5; `SKILL_REWARDS` boş.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
| :-- | :----- | :---- | :---- |
| AK-3.1 | İpucu kadranı çözüme getirir | unit | ⬜ |
| AK-3.2 | Yetersiz bakiyede disabled | e2e | ⬜ |
| AK-3.3 | Coin + skill + checkpoint | unit | ⬜ |
| AK-3.4 | Katalog kontratı | unit | ⬜ |

**T Görev Listesi:**
- [ ] T-3.1: `model/hints.ts` + test
- [ ] T-3.2: hub `lib/progress.ts` (+ test) ve `App.tsx` kaydı
- [ ] T-3.3: katalog girdisi + kontrat testi

**Edge Cases:**
| Durum | Davranış |
| :---- | :------- |
| İpucu istenirken oyun çözülmüş (zafer) | `hintAvailable=false`, istek reddedilir |
| İpucu host reddi | Kadran değişmez, coin düşmez |
| İpucu son yanlış kadranı çözerse | Zafer tetiklenir (`afterChange`), `saveRequested` yayılır |

### 4.4 UC-4 — Hub, ders ve e2e

**Status:** ✅ Approved

**Kapsam:**
- dahil: `denkilit-hub`, 3 mod kartı × kademe kilitleri, `TutorialModal`, README, e2e
- hariç: tema seçimi (hidden slot), yeni ödül oyunu

**Gereksinimler (FR-4):**
| Kod | Gereksinim | Eşleşme |
| :-- | :--------- | :------ |
| FR-4.1 | Hub'da 3 mod kartı + her modda 3 kademe butonu; kilit Kolay→Orta→Zor (dev bypass) | AK-4.1 |
| FR-4.2 | İlk açılışta (mod dersi görülmedi) veya "Nasıl Oynanır?"da 2 adımlı `TutorialModal`; kapatınca `denkilit.tutorial.<mode> = 1` | AK-4.2 |
| FR-4.3 | Home kartında "Denkilit" + açıklama + skill tag'leri (Hesaplama, Dikkat) + `dial` ikonu | AK-4.3 |
| FR-4.4 | E2E: 3 mod × 3 kademe duman + kilit/ipucu/coin/`LevelEndModal`/hub geri dönüş | AK-4.4 |

**Kabul Senaryoları (GWT):**
1. **AK-4.1 — GIVEN** ilerleme yok **WHEN** hub açılır **THEN** 3 modda Kolay açık, Orta/Zor kilitli; Kolay bitince Orta açılır.
2. **AK-4.2 — GIVEN** temiz depolama **WHEN** hub'da Kolay başlatılır **THEN** 2 adım ders görünür; kapatınca `denkilit.tutorial.<mode> = 1`; diğer modun dersi hâlâ açılır.
3. **AK-4.3 — GIVEN** ana ekran **WHEN** kartlar listelenir **THEN** Denkilit kartında Hesaplama ve Dikkat tag'leri vardır.
4. **AK-4.4 — GIVEN** dev sunucu **WHEN** e2e matrisi koşar **THEN** 9 mod×kademe çözülür, ipucu bakiye düşürür, zaferde coin rozeti görünür.

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
| :-- | :----- | :---- | :---- |
| AK-4.1 | Hub kilit zinciri | unit + e2e | ⬜ |
| AK-4.2 | Ders modalı + kalıcılık (mod başına) | e2e | ⬜ |
| AK-4.3 | Kart + tag | e2e | ⬜ |
| AK-4.4 | 9 mod×kademe e2e | e2e | ⬜ |

**T Görev Listesi:**
- [ ] T-4.1: `denkilit-hub` UI + progress testleri
- [ ] T-4.2: i18n + ikon `dial` + catalog/registry
- [ ] T-4.3: e2e `denkilit.e2e.test.ts` + README/SPEC güncellemeleri

**Edge Cases:**
| Durum | Davranış |
| :---- | :------- |
| Dev modda kilitler | `devLocksBypassed()` tümünü açar |
| Dil değişimi | Hub metinleri anında çevrilir; stage metinleri TR kalır |
| Küçük ekran | `layout.valid=false` → "Ekran çok küçük" mesajı, girdi yok |

## 5. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| `idle → initialized → running ⇄ paused → stopped` | `ModuleLifecycle` (repo deseni); `init` öncesi çağrılar `WRONG_STATE` |
| `phase: playing | victory` | Zafer sonrası girdi reddedilir; `restart` yeni bölüm (yeni tohum), `nextLevel` levelNo+1 |
| Bilinmeyen mod/tier | `WRONG_STATE` hatası (modül başlamaz) |
| Geçersiz kadran indeksi | Sessiz red; durum değişmez |
| İpucu host reddi | Kadran değişmez, coin düşmez |
| `exit` | DOM unmount, dinleyiciler temizlenir; sonrası event yayılmaz |
| `saveRequested` tekrarı | Zafer geçişinde bir kez; `restart` sonrası yeni zaferde yeniden |

## 6. Başarı Kriterleri (SC-x)

| Kod | Kriter | Ölçüm |
| :-- | :----- | :---- |
| SC-1 | Model purity + birim testler (üretim/değerlendirme/çeldirici/determinizm/skor/hint) | `bun test` apps/games |
| SC-2 | Çözülebilirlik: 3 mod × 3 kademe × 20 tohum `solution` → zafer + fuzz 200×3 ipucu döngüsü → zafer | `playability.test.ts` |
| SC-3 | Entegrasyon: katalog + skill + coin + kilit + ders | hub testleri + `bun run check` |
| SC-4 | E2E 9 mod×kademe + tutorial + ipucu + coin rozeti + sürükleme | `denkilit.e2e.test.ts` |
| SC-5 | Görsel/erişilebilirlik: kadran çipleri, 44px hedef, reduced-motion, ARIA | Playwright kontrol + gözle |

## 7. Aşama Eşlemesi (iş akışı)

| Aşama | Ürün |
| :---- | :--- |
| 1. SPEC | Bu doküman (onaylandı) |
| 2. JSDoc/TEST | `model/` sözleşmeleri + kırmızı birim testler |
| 3. IMPL | Modül + UI + hub + katalog/i18n + e2e |
| 4. KAPANIŞ | Reviewer §A/§B ekler (bu dokümana) |

## 8. Açık Kararlar

| # | Konu | Durum |
| :- | :--- | :---- |
| A1 | `TIER_RULES` sayısal değerleri (yuva sayıları, hedef aralıkları, skor katsayısı, 9 kadranın mobil sığması — gerekirse Zor kadran sayısı düşer) | Başlangıç değerleri; playtest sonrası tune (README kuralı) |
| A2 | DenklemKurdu ayrı oyun — bu repoda SPEC'i yok (planı diğer bilgisayarda); geldiğinde ayrı paket, çakışma yok | bilgi |
| A3 | `dial` ikon çizimi | görsel onay sonrası ince ayar |
| A4 | Ses | `soundEnabled` bayrağı taşınır; ses efekti sonraki faz |

## 9. İleri İş (bu pakette YAPILMAZ)

Çarpma/bölme ışınları · süreli Turbo modu · günlük tohum modu · iki oyunculu · günlük seri istatistikleri · ödül oyunu bağlama · DenklemKurdu (ayrı SPEC).

## 10. T Görev Özeti

- T1: `model/` (types, tiers, puzzle, layout, hints, scoring) + birim testler (UC-1/UC-2/UC-3).
- T2: `index.ts` modül yaşam döngüsü + `ui/strings.ts`.
- T3: `ui/DenkilitStage.tsx` + `Dial.tsx` + `denkilit.css` (kadran sürükleme, HUD/okuyucu panelleri, ipucu parlaması, `HintSheet`/`LevelEndModal`/`TutorialModal`).
- T4: `packages/ui` `dial` ikonu + test + export.
- T5: `denkilit-hub` + `progress.ts`/testleri + `App.tsx` kaydı + `package.json` export + purity listesi.
- T6: katalog `denkilit` + skills + i18n TR/EN/RU + README §2/§4/changelog.
- T7: `denkilit.e2e.test.ts` (9 mod×kademe, kilit, ders, ipucu, coin, sürükleme) + `bun run check`.
- T8: Görsel/Playwright duman + reviewer'a teslim.
