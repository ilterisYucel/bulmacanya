---
status: active
space: architecture
tags: [odeme, ipucu, coin, iyzico, google-play, admob, backend, monetizasyon, spec]
review_date: 2026-12-22
---

# FAZ-ODEME-ENTEGRASYONU — SPEC (İpucu Ekonomisi v2)

> **İş akışı aşaması:** 2/5 — sözleşme + test (SPEC onaylı 2026-12-22: **ekonomi v2** — abonelik kalktı, coin paketleri + ödüllü reklam + kademe ödülü + kazanım görseli; 3a mobil backendsiz → 3b backend).
> **Durum:** 🟡 Geliştirmede — 3a çekirdeği (ECONOMY + ödül wiring + UC-7 görsel) **+ K16/K17: ortak vitrin (her yerden erişim), pause/resume devam, reklam günlük tavanı + mock/native adapter portları** build tamam (`bun run check` 7/7; ezberci e2e vitrin testi dahil); native eklenti kurulumu (`@capacitor-community/admob`, `cordova-plugin-purchase`) ve cihaz testi developer'da; reviewer turu bekliyor.
> **İlişkili:** [README.md](../README.md) §7 (revize edildi), [AGENTS-GAMES.md](../AGENTS-GAMES.md) (coin kuralı), [FAZ-DESEN-CARKI-ENTEGRASYONU-SPEC.md](FAZ-DESEN-CARKI-ENTEGRASYONU-SPEC.md) (tier yapısı)

## 1. Amaç ve Bağlam

İpucu ekonomisi tek gelir modeli: **coin paketleri** satılır (1 coin = 1 standart ipucu; oyun ipucu maliyetleri 1-3 coin). Kanal: **Android → Google Play Billing**, **web → iyzico**. Ödüllü reklam yalnız mobil (1 izleme = 1 coin). Bölüm bitirme ödülü kademeye göre tek ayardan verilir. Coin/ipucu + ilerleme (3b) herkeste senkron; **abonelik modeli kaldırıldı**.

**Dilimleme:**
- **3a — Mobil-ilk, backendsiz:** Play Billing consumable + AdMob ödüllü (1 reklam = 1 coin) + yerel cüzdan + `ECONOMY` tek ayar + UC-7 kazanım görseli. Backend/iyzico/senkron YOK.
- **3b — Backend:** iyzico (web satış) + sunucu ledger + herkese senkron + 3a kredilerinin sunucuya taşınması.

**Paket kataloğu (K1):**

| Paket | Fiyat | İpucu başına | Play net (≈%15) |
|---|---|---|---|
| 20 coin | 10 TL | 0,50 TL | ~8,50 TL |
| 100 coin | 40 TL | 0,40 TL | ~34 TL |
| 500 coin | 150 TL | 0,30 TL | ~127,5 TL |
| 1000 coin | 250 TL | 0,25 TL | ~212,5 TL |

**Bölüm ödülü (K9):**

| Kademe | Kural | Örnek |
|---|---|---|
| Kolay | 2 bölümde 1 coin | 2., 4., 6. bölüm sonu +1 |
| Orta | 1 bölümde 1 coin | her bölüm sonu +1 |
| Zor | 1 bölümde 2 coin | her bölüm sonu +2 |
| Uzman | 1 bölümde 2 coin | her bölüm sonu +2 |

## 2. Kararlar (ZORUNLU — kullanıcı onaylı, 2026-12-22)

| Kod | Karar | Sonuç |
|---|---|---|
| K1 | Paket kataloğu **tek kaynak** (shared `COIN_PACKS`): 20/100/500/1000 coin = 10/40/150/250 TL (başlangıç) | `packages/shared/content/economy.ts` |
| K2 | **Satın alınan coin sunucu defterinde** (`coin_grants`); kazanılan coin mevcut yerel desende kalır (3a'da tümü yerel) | backend ledger |
| K3 | İki kanal adapter tek port: `IPurchaseVerifier.verify(receipt) → PurchaseReceipt` — `google-play` (Billing token → Play Developer API doğrula, acknowledge/consume) · `iyzico` (webhook) | backend `domain/ports` |
| K4 | Web: iyzico ödeme sayfası redirect; Android: Play Billing consumable (Capacitor IAP eklentisi — A2); iOS ileri iş (A5) | adapter |
| K5 | Satın alma **kimlik doğrulama gerektirir** (JWT); hesapsız kullanıcıya satış yok (3b) | `presentation/rest` |
| K6 | **Idempotent kredi**: aynı token/orderId ikinci kez kredi vermez | `coin_grants` unique |
| K7 | Vitrin: coin dükkânı — paketler ipucu karşılığıyla ("20 ipucu · 10 TL"); buton kanala göre | `features/purchases` (A6) |
| K8 | İpucu maliyetleri (1-3 coin) değişmez | README §7.3.2 |
| K9 | **Bölüm ödülü kademe tablosundan** (shared `LEVEL_COIN_REWARD` + `levelCoinReward`): kolay 2'de 1 · orta 1'de 1 · zor 1'de 2 · uzman 1'de 2. Modüller `coins` yaymaz; shell krediler. İstisnalar: shapetris günlük büyük ödül `DAILY_COIN_REWARD=5`; düşenin-dostu oyun içi toplama coinleri korunur | hub `writeCheckpoint` |
| K10 | **Ödüllü reklam** yalnız mobil: 1 izleme = **1 coin** (`AD_COIN_REWARD`), günlük tavan 8 (`AD_DAILY_CAP`) | AdMob (3a client-side) |
| K11 | **Senkron herkeste** (coin/ipucu + ilerleme + profil) — 3b backend ile; 3a'da cihaz yerel | backend |
| K12 | **Abonelik modeli KALKAR** (25/250 TL, deneme, günlük 15 ipucu, +5 coin bonusu, senkron kilidi) — tek gelir: coin paketleri + ödüllü reklam | README §7 revizyonu |
| K13 | (K11 ile birleşik) senkron kapsamı: herkes | — |
| K14 | Günlük ücretsiz ipucu **herkese 2** (`DAILY_FREE_HINTS`) | README §7.3.1 |
| K15 | **Coin kazanım görseli (UC-7):** bölüm sonu modalında animasyonlu "+N" altın coin rozeti (`LevelEndModal.coinReward`); ana ekran header coin rozeti dönüşte pop animasyonu; reklam ödülünde aynı "+1" gösterimi | `LevelEndModal` + CSS |
| K16 | **Vitrin her yerden erişilebilir (A6 kapandı):** tek ortak `CoinShopModal` (app kökü) — girişler: **ana ekran** coin rozeti · **tüm hub'lar** `GameHero` yanında `CoinShopChip` · **oyun içi** `GameScreen` "Coin" aksiyonu (`games/shared/shopBridge` → app kaydeder). **Kaldığı yerden devam:** modal oyunun üzerinde açılır, modül unmount olmaz; shell modal açılırken `pauseActiveModule()`, kapanınca `resumeActiveModule()` → süre/oyun durur, kaldığı yerden sürer | `features/purchases`, `active-module`, `shopBridge` |
| K17 | **Kanallar (A2 kapandı):** reklam `@capacitor-community/admob` (rewarded, yalnız Android; web'de `available=false`) · IAP `cordova-plugin-purchase` (consumable; web/dev'de mock true) · app portları `AdProvider`/`StoreProvider` — 3b'de aynı portlara sunucu doğrulaması eklenir | `features/purchases/model/{providers,native}.ts` |
| K18 | **Coin UX bütünlüğü (2026-12-22):** tüm oyunlarda tek **`HintSheet`** (alttan panel: ipucu butonları + **"Coin al"** satırı = bakiye + buton → vitrin). `shopBridge` v2 (`open`/`getBalance`/`subscribeBalance`) ile oyun içi **coin chip'i** (bakiye + "+" rozeti; header <1400 / sağ ray ≥1400). Home/hub chip'lerine "+" rozeti + `title="Coin al"` + ilk açılış pulse'ı (`bc.onboarding.coinSeen`). Sheet "Coin al" vitrini açar; vitrin kapanınca sheet açık kalır, bakiye reaktif tazelenir | `games/shared/{HintSheet,shopBridge}`, `features/purchases/model/onboarding` |
| K19 | **Fiyat her yerde (2026-12-22):** üç ücretsiz oyun coin'e bağlanır — TetroVizyon kenar-temizle 1 / kare-sil 1 · HarfGüder harf-vurgula 1 / harf-ac 2 / kurtarma 2 · Düşenin Dostu rota 2 / yavaş 1 (`HINT_COSTS` + `coinHintHost`). `HintSheetButton` tek şablon: solda etiket, sağda **coin fiyat chip'i** (`data-hint-cost`), "· N coin" metin eki yok; bakiye < maliyet → buton disabled; kurtarma butonunda fiyat | `games/*/model/hints.ts`, `HintSheetButton` |
| K20 | **Hub cüzdanı + oyun içi coin butonu (2026-12-22; düzeltme 2):** `CoinWalletBar` tek **`<button>`** (iç içe buton yok — "wallet pill + '+'" deseni): `[coin] N` + sağda dairesel `+`; hub `GameHero` sağ sütununda geri butonu altında **aynı genişlik ve yükseklikte (34px)**. Oyun içi sağ ray coin butonu İpucu/Yeniden/Çıkış ile aynı ölçüde (98×32) ama **amber/coin renginde** (ayırt edici); header (<1400) kompakt amber chip | `CoinWalletBar`, `GameScreen` |
| K21 | **Görsel standart (2026-12-22):** yeni **`coin` ikonu** ikon setinde (23 ikon); coin her yüzeyde bu ikon (`hint` ampul yalnız ipucu için); rakamlar `tabular-nums` + sabit boy/ağırlık; 4/8/12/16/24 ölçek; tek accent (amber coin, primary "Coin al") | `packages/ui/icons.ts`, `*.css` |

## 3. Mimari

### 3.1 3a — Mobil-ilk (bu paket)

- **Shared:** `packages/shared/src/content/economy.ts` — `LEVEL_COIN_REWARD`, `levelCoinReward(tier, completedLevelNo)`, `DAILY_COIN_REWARD`, `AD_COIN_REWARD`, `AD_DAILY_CAP`, `DAILY_FREE_HINTS`, `COIN_PACKS`.
- **App hub'ları:** `writeCheckpoint` / `recordSave` → `creditCoins(levelCoinReward(payload.tier, payload.levelNo))` (ezberci, desen-carki, cilingir, isinci, game7); shapetris: campaign/endless `levelCoinReward(difficulty, levelNo)`, daily `DAILY_COIN_REWARD`. Modüller (`saveRequested`) artık `coins` yaymaz. Düşenin-dostu oyun içi coin toplama kuralı korunur.
- **Oyun sahneleri:** başarı modalına `coinReward={levelCoinReward(tier, levelNo+1)}` (shapetris daily → `DAILY_COIN_REWARD`).
- **`LevelEndModal`:** `coinReward` prop → altın pill + coin ikonu + "+N" + pop animasyonu (reduced-motion uyumlu).
- **Ana ekran:** `.home-header__coins` pop animasyonu (dönüşte kazanç vurgusu).

### 3.2 3b — Backend (sonraki dilim)

- Hexagonal: `domain/purchase.ts` · `domain/ports/IPurchaseVerifier` · `application/creditCoins` (idempotent) · `infra/iyzico-adapter` + `infra/play-adapter` · `presentation/rest/purchases`; DB: `purchases`, `coin_grants`.
- App: `features/purchases` vitrini + kanal butonları (A6) · Android Capacitor IAP köprüsü (A2) · web checkout akışı.

## 4. Purity Kuralları

1. Ekonomi sabitleri yalnız `packages/shared` — hub'lar/oyunlar hardcode coin değeri YAZMAZ.
2. Backend `domain/application`: 3rd-party SDK import YOK — kanallar yalnız port üzerinden.
3. Vitrin kataloğu `COIN_PACKS`'ten gelir; UI kural tekrar etmez.

## 5. Use Case'ler

### UC-1 — Satın alma doğrulama + kredi (3b backend)

| Kod | Gereksinim | Eşleşme |
|---|---|---|
| FR-1.1 | System MUST doğrulanmış receipt için **tam bir kez** kredi yazmak (idempotent) | AK-1.1 |
| FR-1.2 | System MUST geçersiz/tutarsız receipt'i reddetmek, kredi yazmamak | AK-1.2 |
| FR-1.3 | System MUST token'daki SKU/tutarı `COIN_PACKS` ile eşleştirmek | AK-1.3 |

**GWT:**
1. **AK-1.1 — GIVEN** geçerli Play token (20'lik SKU) **WHEN** doğrulanır **THEN** bakiye +20; aynı token tekrar → kredi 0.
2. **AK-1.2 — GIVEN** sahte token **WHEN** doğrulanır **THEN** 4xx, defter değişmez.
3. **AK-1.3 — GIVEN** tutar/SKU katalogla uyuşmaz **WHEN** işlenir **THEN** red.

**Edge:** ağ kopukluğu (istek tekrarı → idempotent), refund webhook (A4), kullanıcı yok (401).

### UC-2 — Vitrin (app; 3b, A6 kararı sonrası)

| Kod | Gereksinim | Eşleşme |
|---|---|---|
| FR-2.1 | System MUST paketleri `COIN_PACKS`'ten render etmek (fiyat + ipucu karşılığı) — `CoinShopModal` (K16) | AK-2.1 |
| FR-2.2 | System MUST vitrine üç noktadan açmak: ana ekran coin rozeti · hub `CoinShopChip` · oyun içi GameScreen "Coin" aksiyonu (`shopBridge`) | AK-2.2 |
| FR-2.3 | System MUST satın alma sonrası bakiyeyi (modal + header/chip) tazelemek; kanal `StoreProvider` portundan (3a: Play/mock) | AK-2.3 |
| FR-2.4 | System MUST oyun içi vitrin açılırken aktif modülü `pause`, kapanınca `resume` etmek (modül unmount olmaz; süre durur) | AK-2.4 |

### UC-3 — Web checkout (iyzico; 3b)

| Kod | Gereksinim | Eşleşme |
|---|---|---|
| FR-3.1 | System MUST iyzico checkout oluşturmak | AK-3.1 |
| FR-3.2 | System MUST webhook'u doğrulamak (hash) ve UC-1'e yönlendirmek | AK-3.2 |
| FR-3.3 | System MUST iptal/dönüşte bakiyeyi değiştirmemek | AK-3.3 |

### UC-4 — Bölüm ödülü (3a)

| Kod | Gereksinim | Eşleşme |
|---|---|---|
| FR-4.1 | System MUST bölüm bitirme coin ödülünü `levelCoinReward(tier, completedLevelNo)`'dan hesaplamak (K9 tablosu) | AK-4.1 |
| FR-4.2 | System MUST modüllerin `coins` yaymasını kaldırmak; krediyi hub `writeCheckpoint`'te tek yerden vermek | AK-4.1 |
| FR-4.3 | System MUST shapetris günlük modunda `DAILY_COIN_REWARD` vermek | AK-4.2 |

**GWT:**
1. **AK-4.1 — GIVEN** kolay kademe 1. bölüm **WHEN** bitirilir **THEN** coin 0; kolay 2. bölüm → +1; orta 1. bölüm → +1; zor 1. bölüm → +2; uzman 1. bölüm → +2.
2. **AK-4.2 — GIVEN** shapetris günlük **WHEN** bitirilir **THEN** +5 coin; kampanya kolay 100. bölüm → +1 coin.
3. **AK-4.3 — GIVEN** bilinmeyen kademe/geçersiz sayı **WHEN** ödül hesaplanır **THEN** 0.

**Edge:** bayat `coins` alanlı eski payload → yok sayılır (payload'daki coin kullanılmaz); düşenin-dostu oyun içi coinleri değişmez.

### UC-5 — Ödüllü reklam (3a iskelet, mobil)

| Kod | Gereksinim | Eşleşme |
|---|---|---|
| FR-5.1 | System MUST 1 ödüllü reklam izleme karşılığında `AD_COIN_REWARD` (1) coin vermek | AK-5.1 |
| FR-5.2 | System MUST günlük `AD_DAILY_CAP` (8) tavanını uygulamak; aşımda reklam/ödül vermemek | AK-5.2 |
| FR-5.3 | System MUST reklam yalnız mobilde sunmak; iptal/başarısız izlemede coin vermemek | AK-5.3 |
| FR-5.4 | System MUST vitrindeki "Reklam izle → +1 coin" satırını yalnız `AdProvider.available()` iken göstermek (web'de gizli) | AK-5.3 |

**GWT:**
1. **AK-5.1 — GIVEN** tavan altı **WHEN** reklam tamamlanır **THEN** bakiye +1, günlük sayaç +1.
2. **AK-5.2 — GIVEN** günlük sayaç 8 **WHEN** reklam istenir **THEN** red, coin 0.
3. **AK-5.3 — GIVEN** reklam iptal **WHEN** kapanır **THEN** coin 0.

**Edge:** AdMob eklentisi yok (web) → buton gizli; gün sınırı yerel gece yarısı.

### UC-6 — Senkron (3b)

| Kod | Gereksinim | Eşleşme |
|---|---|---|
| FR-6.1 | System MUST coin/ipucu bakiyesini herkeste sunucudan okumak/yazmak | AK-6.1 |
| FR-6.2 | System MUST web'de alınan coin paketini mobilde göstermek | AK-6.1 |
| FR-6.3 | System MUST 3a yerel bakiyesini ilk girişte sunucuya taşımak (grandfathering) | AK-6.2 |

### UC-7 — Coin kazanım görseli (3a)

| Kod | Gereksinim | Eşleşme |
|---|---|---|
| FR-7.1 | System MUST bölüm sonu başarı modalında kazanılan coini `LevelEndModal.coinReward` ile görsel rozet olarak göstermek (metinsiz: ikon + sayı, pop animasyonu) | AK-7.1 |
| FR-7.2 | System MUST ana ekran header coin rozetini dönüşte pop animasyonuyla vurgulamak | AK-7.2 |
| FR-7.3 | Animasyon `prefers-reduced-motion`'da kapanmalı | AK-7.3 |

**GWT:**
1. **AK-7.1 — GIVEN** kolay 2. bölüm kazanıldı **WHEN** başarı modalı açılır **THEN** `[data-level-end-coins="1"]` görünür; zor bölümde değer 2.
2. **AK-7.2 — GIVEN** oyundan ana ekrana dönülür **WHEN** header çizilir **THEN** coin rozeti pop animasyonu sınıfını taşır.
3. **AK-7.3 — GIVEN** reduced-motion **WHEN** modal açılır **THEN** coin rozeti animasyonsuz görünür.

## 6. Yaşam Döngüsü / Hatalar

| Durum | Davranış |
|---|---|
| Bölüm başarısı | hub: `creditCoins(levelCoinReward(tier, levelNo))`; modal `+N` rozeti; header pop |
| 0 coin'lik bölüm (kolay 1.) | kredi yok, modal coin rozeti gösterilmez |
| Geçersiz save payload | kredi yok (mevcut doğrulama) |
| Receipt geçerli (3b) | idempotent kredi, 200 |
| Geçersiz/hash bozuk receipt (3b) | 4xx + log, defter yok |
| Çift token (3b) | 200 "zaten kredilendi", kredi 0 |
| Reklam tavanı aşımı (3a) | red, coin 0 |
| Refund (3b) | açık karar (A4) — şimdilik log |

## 7. Başarı Kriterleri (SC)

| Kod | Kriter | Ölçüm |
|---|---|---|
| SC-1 | Ekonomi tablosu + paketler unit testle sabit | `economy.test.ts` |
| SC-2 | Hub'lar kademe tablosundan krediler (kolay 2'de 1, zor 2) | hub progress testleri |
| SC-3 | `bun run check` temiz | gate |
| SC-4 | iyzico sandbox e2e tam döngü (3b) | e2e |
| SC-5 | Coin rozeti başarı modalında görünür | e2e/gözle |

## 8. Aşama Eşlemesi

| Aşama | Ürün |
|---|---|
| 1. SPEC | Bu doküman |
| 2. JSDoc/TEST | `economy.ts` sözleşmeleri + `economy.test.ts` (RED) |
| 3. IMPL | Shared ECONOMY, hub reward wiring, modal rozet, CSS |
| 4. KAPANIŞ | Reviewer §A/§B |

## 9. Açık Kararlar

| # | Konu | Durum |
|---|---|---|
| A1 | Hesap/JWT önce mi, ödemeyle aynı pakette mi (3b) | Öneri: aynı paket + minimal JWT |
| A2 | Capacitor IAP + AdMob eklentisi seçimi (community plugin vs RevenueCat) | Araştırma — 3a vitrin/reklam köprüsü buna bağlı |
| A3 | iyzico hesap/komisyon pazarlığı + KDV faturalama | Ticari |
| A4 | Refund politikası (coin geri çekme?) | Şimdilik log |
| A5 | iOS (App Store adapter) | İleri iş |
| A6 | Vitrin yeri: ana ekran mı, oyun hub'ları mı | UI kararı — 3a vitrin UI buna bağlı |
| A7 | Abonelik IAP'leri | KALKTI (K12) — geçersiz |

## 10. İleri İş

Abonelik yok (K12) · iOS adapter · ödüllü reklam kampanya yönetimi · çoklu para birimi.

## 11. T Görev Özeti

**3a (bu tur):**
- [x] T-1 `packages/shared/content/economy.ts` + index export + `economy.test.ts`
- [x] T-2 Hub reward refactor — ezberci, desen-carki, cilingir, isinci, game7, shapetris (`levelCoinReward` / `DAILY_COIN_REWARD`); modüllerden `coins` kaldırıldı + hub testleri
- [x] T-3 `LevelEndModal.coinReward` + CSS pop animasyonu (reduced-motion) + 6 sahnenin başarı modalına bağlama
- [x] T-4 Ana ekran header coin pop animasyonu
- [x] T-5 README §7 revizyonu (abonelik kaldırma + yeni tablolar) + Sürüm 0.20
- [x] T-7 **K16 vitrin:** `features/purchases` — `CoinShopModal` (COIN_PACKS + reklam satırı) + `shopStore`; girişler: ana ekran coin rozeti, hub `CoinShopChip` (`GameHero` aside), oyun içi `GameScreen` "Coin" aksiyonu (`shopBridge`); `active-module` pause/resume (App modal açılış/kapanışına bağlı)
- [x] T-8 **K17 StoreProvider:** `providers.ts` + `purchases.ts#buyCoinPack` + `native.ts` (web/dev mock; Android `cordova-plugin-purchase` dinamik köprü) + unit test
- [x] T-9 **K17 AdProvider:** `ad-daily.ts` (günlük tavan 8) + `purchases.ts#watchRewardedAd` + `native.ts` (web kapalı; Android AdMob dinamik köprü) + unit test
- [x] T-10 **K18 coin UX:** `HintSheet` (games/shared) + 7 oyun göçü (ezberci/desen/cilingir/isinci popover'ları, shapetris 2 ipucu, game7, dusenin); `shopBridge` v2 bakiye + `GameScreen` coin chip'i; home/hub "+" rozeti + onboarding pulse; i18n HintSheet etiketleri
- [x] T-11 **K19/K20/K21 özen:** `coin` ikonu (23 ikon, icons testi güncel) · shapetris/game7/dusenin `HINT_COSTS` + `coinHintHost` · `HintSheetButton` fiyat chip'i + bakiye-yetersiz disabled · `CoinWalletBar` (7 hub, full-width) · tipografi/ölçek/renk standardı
- [ ] T-12 Reviewer turu (§A/§B)

**3b / sonraki dilim:**
- T-11 backend: `domain/ports/IPurchaseVerifier` + `application/creditCoins` (idempotent) · T-12 `infra/play-adapter` + `infra/iyzico-adapter` + REST + auth · T-13 web checkout + ledger + senkron (K11) + grandfathering · T-14 e2e (sandbox/mock).

**Involved Files:** `packages/shared/src/content/economy.ts`, `index.ts` · `apps/app/src/pages/*-hub/lib/progress.ts` (+ `checkpoint.ts`) ve testleri · `apps/games/src/*/index.ts` (coins kaldırma) · `apps/games/src/shared/LevelEndModal.tsx` + `level-end.css` · `apps/games/src/*/ui/*Stage.tsx` (RozetRoot dahil) · `apps/app/src/pages/home/ui/home.css` · `README.md`.
