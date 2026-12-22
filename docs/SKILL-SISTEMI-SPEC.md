---
status: active
space: architecture
tags: [skill, progression, ekonomi, oyun-katalogu, spec]
review_date: 2026-12-22
---

# SKILL-SISTEMI — SPEC

> **İş akışı aşaması:** 2/5 — sözleşme + test (SPEC onaylı 2026-12-22: 6 skill, 7 oyunluk katsayı matrisi, `gain = round(BASE × weight × tierMult)`, `SKILL_REWARDS` boş harita).
> **Durum:** 🟡 Geliştirmede — Revizyon (2026-12-22, gamify modal K11-K14) uygulandı; §A/§B review'da eklenecek.
> **İlişkili:** [README.md](../README.md) §4, [AGENTS-GAMES.md](../AGENTS-GAMES.md), [FAZ-ODEME-ENTEGRASYONU-SPEC.md](FAZ-ODEME-ENTEGRASYONU-SPEC.md) (coin kredisi aynı save noktası)

## 1. Amaç ve Bağlam

Oyunlardaki ilerleme şu ana kadar profildeki skill'lere hiç işlenmiyordu (profil statikti, kartlarda skill etiketi yoktu, kelime skill'i profilde yoktu). Bu SPEC skill sistemini kurar: **6 skill**, her oyunun en az 1 skill etiketi (katsayılı), tamamlanan bölümden **ispatlanabilir matematikle** skill kazancı, kartlarda skill tag chip'leri, profil modalında 0–100 göstergesi ve skill=100 ödül oyunu için hazır (boş) eşleme haritası.

Kapsam dışı: tekrar oynama azalımı (ileri faz), sezgi skill'i, gerçek ödül oyunları, sunucu senkronu.

## 2. Kararlar (ZORUNLU — kullanıcı onaylı, tarihli)

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K1 | **6 skill**: `zeka`, `dikkat`, `refleks`, `hafiza`, `hesaplama`, `kelime` — tek kaynak `entities/skill`; yeni skill gerekirse `SKILLS` tablosuna eklenir | `SKILLS`, `SKILL_IDS`, `SkillId` |
| K2 | **Katalog tek kaynak**: her oyun `GAME_CATALOG` girdisinde `skills: { id, weight }[]` taşır; kontrat testi her oyun için ≥1 etiket, tanımlı `SkillId`, `0 < weight ≤ 1`, tekrar yok kuralını zorlar. Yeni oyun ekleyen etiketi doldurmak zorundadır (AGENTS-GAMES bağlayıcı not) | `GameInfo.skills`, `catalog.test.ts` |
| K3 | **Onaylı katsayı matrisi (2026-12-22)** — aşağıdaki tablo; başlangıç değerleri | `GAME_CATALOG` |
| K4 | **Kazanım formülü**: `gain(skill, game, tier) = round(BASE × weight × tierMult)`, `BASE = 1`; `tierMult`: kolay `1`, orta `1.5`, zor `2`, uzman `2.5`. Bilinmeyen tier / geçersiz ağırlık → `0` | `skillGain`, `skillGains`, `skillTierMultiplier` |
| K5 | **Uygulama noktası**: her hub'ın `writeCheckpoint`/`recordSave` yolu, coin kredisinin yanında `applySkillGains(skillGains(gameId, tier))` çağırır (tek yazma noktası, tüm modlar) | 7 hub `lib/` |
| K6 | **Sınır**: skill değeri `[0, 100]` tam sayıya kenetlenir; 0/negatif/NaN kazanım yok sayılır; `applySkillGains` coin/ad korur | `applySkillGains`, `SKILL_MAX = 100` |
| K7 | **Ödül oyunu**: `SKILL_REWARDS: Partial<Record<SkillId, { gameId, threshold }>>` **boş harita** olarak kurulur; mevcut 7 oyun ödül olarak ayrılmaz. Developer "bu X'in 100/100 ödülü" dediğinde tek satır eklenecek; `rewardUnlocked(skill, value)` eşiği kontrol eder | `SKILL_REWARDS = {}`, `rewardUnlocked` |
| K8 | **Tekrar oynama azalımı** (%20) ileri faz — şimdilik her başarılı bölüm tam kazanım verir | A1 |
| K9 | **Kart tag'leri**: ana ekran oyun kartlarında skill'ler renkli pill chip olarak (birincil önce) gösterilir; açıklama metinlerindeki eski skill ibareleri kaldırılır (çelişki olmasın) | `GamesGrid`, `home.css`, i18n |
| K10 | **Profil modalı**: 6 skill (kelime dahil) + `0/100` değer + `role="progressbar"` (max 100) + ödül açıldıysa yıldız göstergesi | `ProfileModal` |
| K11 | **REVİZYON (2026-12-22, gamify):** her skill'e el çizimi ikon — zeka `brain` · dikkat `eye` · refleks `bolt` · hafiza `cards` · hesaplama `calculator` · kelime `book` (icon seti 23→28) | `SKILLS[].icon`, `packages/ui/src/icons.ts` |
| K12 | **Rütbe etiketleri:** skill değerine göre `Çaylak 0-24 · Amatör 25-49 · Usta 50-74 · Efsane 75-99 · MAX 100` (TR/EN/RU); `skillRank(value)` saf fonksiyon (negatif/NaN → Çaylak, monoton) | `SKILL_RANKS`, `skillRank` |
| K13 | **Renk tek kaynağı:** `tokens.css` `:root`'a `--bc-skill-<id>` (semantic renklere referans; dark otomatik türer); home tag chip'leri ve modal aynı token'ı kullanır | `tokens.css`, `home.css`, `modal.css` |
| K14 | **Gamify modal:** genişlik `min(94%, 520px)`; SVG halkalı + glow'lu seviye madalyonu ve "Sonraki seviyeye Z puan" mikro barı; skill kartları (renkli ikon dairesi, rütbe chip'i, `N/100`, gradyan parlayan bar); 100 olan skill'de yıldız + amber glow; açılış animasyonları (reduced-motion korunur) | `ProfileModal`, `modal.css` |

### Onaylı oyun–skill matrisi (K3)

| Oyun | Birincil (1.0) | İkincil |
| :--- | :------------- | :------ |
| TetroVizyon (`shapetris`) | zeka | dikkat 0.6 · refleks 0.2 |
| HarfGüder (`game7`) | kelime | refleks 0.5 · dikkat 0.3 |
| Düşenin Dostu (`dusenin-dostu`) | refleks | dikkat 0.5 |
| YolGezer (`isinci`) | zeka 0.8 | hafıza 0.7 · dikkat 0.5 |
| SözKilit (`cilingir`) | kelime | zeka 0.6 |
| DesenÇarkı (`desen-carki`) | dikkat | hafıza 0.6 · zeka 0.4 |
| Ezberci (`ezberci`) | hafıza | kelime 0.5 |

## 3. Mimari

### 3.1 `entities/skill` (yeni slice)

- `model/skill.ts`: `SkillId`, `SKILL_IDS`, `SKILLS`, `SKILL_LABEL_KEYS`, `SKILL_MAX`, `skillTierMultiplier`, `skillGain`, `skillGains(gameId, tier)`, `SKILL_REWARDS`, `rewardUnlocked`.
- `@x/profile.ts` → `SkillId`, `SKILL_IDS`, `SKILL_MAX` (profil modeli için FSD `@x` public API).
- `@x/game.ts` → `SkillId`, `SkillWeight` (katalog için).

### 3.2 `entities/game` (katalog)

- `GameInfo.skills: readonly SkillWeight[]`; `gameSkills(gameId)` yardımcısı.
- `@x/skill.ts` → `GameId`, `gameSkills` (skill matematiği için).

### 3.3 `entities/profile` (profil)

- `SkillId` artık `entities/skill/@x/profile`'dan; `EMPTY_PROFILE.skills` 6 skill, `parseProfile` eksik `kelime`'yi 0'a düşürür.
- `applySkillGains(gains)`: yükler → pozitif tam sayı ekleri 0..100'e kenetler → değişiklik varsa kaydeder + dinleyicileri tetikler.

### 3.4 Hub'lar (7)

- `cilingir`, `desen-carki`, `ezberci`, `game7`, `isinci`: `writeCheckpoint` → `creditCoins(...)` + `applySkillGains(skillGains(<id>, payload.tier))`.
- `shapetris`: `writeCheckpoint` → campaign/endless `levelNo`+`difficulty` ve daily `difficulty` dalında skill kazancı.
- `dusenin-dostu`: `recordSave` → geçerli `mode` + `difficulty` (+ `floorNo`) olduğunda skill kazancı.

### 3.5 UI

- `GamesGrid`: `.game-card__skills` içinde `.skill-tag.skill-tag--<id>` chip'leri (`t(SKILL_LABEL_KEYS[id])`).
- `ProfileModal`: `SKILLS` sırasıyla 6 satır, `{value}/100`, progressbar `aria-valuemax=100`; `rewardUnlocked` ise yıldız.
- i18n: `profile.kelime` (TR "Kelime", EN "Word", RU "Слово"); açıklama metinlerinden skill ibareleri çıkarılır.

## 4. Purity Kuralları

1. `entities/skill` saf model + hesaplama; React/DOM/localStorage'a dokunmaz.
2. Profil yazma yalnız `entities/profile` üzerinden (`applySkillGains`, `creditCoins`).
3. Hub'lar formülü kopyalamaz; `skillGains` + `applySkillGains` kullanır.
4. Aynı katman slice'ları arası import yalnız `@x` public API ile (Steiger `forbidden-imports`).

## 5. Use Case'ler

### 5.1 UC-1 — Skill tanımı ve oyun etiketleri

**Status:** 🟡 Geliştirmede

**Kapsam:** 6 skill sabiti; katalogda 7 oyunun ağırlıkları; kontrat testi.

**GWT:**
- G1: `SKILL_IDS` tam olarak `zeka, dikkat, refleks, hafiza, hesaplama, kelime` içerir.
- G2: her katalog oyununda ≥1 skill, tüm id'ler `SKILL_IDS`'te, `0 < weight ≤ 1`, tekrar yok; bilinmeyen `gameId` → boş liste / sıfır kazanım.

### 5.2 UC-2 — Skill kazancı matematiği (ispatlanabilir)

**Status:** 🟡 Geliştirmede

**Kapsam:** `skillTierMultiplier`, `skillGain`, `skillGains`, `rewardUnlocked`.

**GWT:**
- G1 determinizm: aynı `(gameId, tier)` çağrısı aynı haritayı verir.
- G2 sınır: her oyun × her tier için `0 ≤ gain ≤ ceil(BASE × 1 × 2.5) = 3`, tam sayı.
- G3 monotonluk: tier `kolay ≤ orta ≤ zor ≤ uzman`; ağırlık artışı kazancı azaltmaz.
- G4 100 simülasyonu (birincil ağırlık 1.0): kolay +1 → 100 bölüm; orta +2 → 50; zor +2 → 50; uzman +3 → 34.
- G5 bilinmeyen tier / geçersiz ağırlık → 0; `rewardUnlocked`: boş harita her zaman `false`; özel haritada 99 `false`, 100 `true`.
- G6 Sınırlar: `applySkillGains` 0/negatif/NaN yok sayar, 100 üstüne taşmaz, coin/ad korunur.

### 5.3 UC-3 — Hub save → skill kazancı

**Status:** 🟡 Geliştirmede

**Kapsam:** 7 hub'ın save noktası.

**GWT:**
- G1: geçerli bölüm save'i ilgili skill'leri matristeki ağırlık + tier çarpanıyla artırır (ör. Ezberci kolay hafiza +1, kelime +1; DesenÇarkı kolay dikkat +1, hafiza +1, zeka +0).
- G2: geçersiz payload (null/eksik alan) ne coin ne skill yazar.
- G3: shapetris daily ve campaign/endless farklı yollardan da olsa kazancı uygular; Düşenin Dostu `recordSave` geçerli difficulty'de uygular.

### 5.4 UC-4 — Kart tag'leri + profil göstergesi

**Status:** 🟡 Geliştirmede

**Kapsam:** `GamesGrid`, `ProfileModal`, i18n, CSS.

**GWT:**
- G1: ana ekran kartında oyunun skill'leri chip olarak görünür (ör. TetroVizyon: Zeka · Dikkat · Refleks).
- G2: profil modalında 6 skill satırı + `0/100` değer görünür; `kelime` çevirisi TR/EN/RU mevcut.
- G3: modalda `rewardUnlocked` true ise ödül yıldızı görünür (boş haritada görünmez).
- G4 (K11): her skill satırında kendi ikonu (beyin/göz/şimşek/kart/hesap makinesi/kitap) görünür; icon seti 28 ikon doğrulanır.
- G5 (K12): değer 0-24 Çaylak, 25-49 Amatör, 50-74 Usta, 75-99 Efsane, 100 MAX; eşik monotonluğu testle sabit.
- G6 (K14): modal 520px'e kadar genişler; seviye madalyonu SVG halkası `progress.ratio` ile dolar; 100 skill'de `is-max` sınıfı + yıldız; reduced-motion'da animasyonlar kapanır.

## 6. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| Geçersiz `tier` (bilinmeyen string) | `skillTierMultiplier` 0 → tüm kazanımlar 0 |
| Geçersiz `gameId` | `gameSkills` boş → tüm kazanımlar 0 |
| Geçersiz payload (null/eksik alan) | coin ve skill yazılmaz |
| Skill 100'e ulaşmış | Kenetlenir, taşmaz; `rewardUnlocked` eşiği geçince true |
| Bozuk/eski profil JSON | `kelime` dahil eksik skill'ler 0, mevcut alanlar korunur |

## 7. Başarı Kriterleri (SC)

| Kod | Kriter | Ölçüm |
| :-- | :----- | :---- |
| SC-1 | 6 skill ve katalog kontratı testle sabit | `skill.test.ts`, `catalog.test.ts` |
| SC-2 | Formül özellikleri (determinizm, sınır, monotonluk, 100 simülasyonu) testle sabit | `skill.test.ts` |
| SC-3 | 7 hub save yolu skill krediler | 7 hub `progress/checkpoint.test.ts` |
| SC-4 | Kart tag'leri ve profil modalı görünür | Playwright/gözle + i18n testi |
| SC-5 | `bun run check` + tam e2e temiz | gate |

## 8. Aşama Eşlemesi

| Aşama | Ürün |
| :---- | :--- |
| 1. SPEC | Bu doküman |
| 2. JSDoc/TEST | `entities/skill` kontratları + testler (RED) |
| 3. IMPL | skill entity, katalog, profil, 7 hub, UI, README/AGENTS |
| 4. KAPANIŞ | Reviewer §A/§B |

## 9. Açık Kararlar

| # | Konu | Durum |
| :- | :--- | :---- |
| A1 | Tekrar oynama azalımı (%20) | İleri faz (K8) |
| A2 | Sezgi skill'i | İleri faz (README §4) |
| A3 | Ödül oyunu eşlemesi | Boş harita (K7); developer belirtince doldurulur |
| A4 | Günlük kazanım tavanı / istismar önleme | İleri faz (backend/sync ile) |

## 10. İleri İş

Tekrar oynama azalımı · sezgi skill'i · ödül oyunları · haftalık raporlama/sunucu senkronu.

## 11. T Görev Özeti

- T1: `entities/skill` modeli + `@x` API'leri + testler.
- T2: `entities/game` katalog `skills` + `gameSkills` + kontrat testleri.
- T3: `entities/profile` kelime skill'i + `applySkillGains` + testler.
- T4: 7 hub save noktası + testler.
- T5: `GamesGrid` tag chip'leri, `ProfileModal` 6 skill + 100 göstergesi, i18n, CSS.
- T6: README §4, AGENTS-GAMES notu, bu SPEC.
- T7 (Revizyon K11-K14): 5 yeni ikon (`brain/eye/cards/calculator/book`) + icon testi; `SKILLS[].icon`; `skillRank` + testler; `--bc-skill-*` token'ları; gamify `ProfileModal` + `modal.css` + i18n rütbe/ilerleme anahtarları.
