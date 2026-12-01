---
status: active
space: architecture
tags: [oyun, kelime, hafiza, sis, ezber, entegrasyon, spec]
review_date: 2026-12-01
---

# FAZ-EZBERCI-ENTEGRASYONU — SPEC (Ezberci)

> **İş akışı aşaması:** 2/5 — sözleşme + test (SPEC onaylı 2026-12-01: isim **Ezberci**, 3 mod × 3 kademe, sis motoru `m` penceresi).
> **Durum:** 🟡 Geliştirmede — build tamam (2026-12-01); reviewer turu bekliyor. Kapı: `bun run check` temiz; Ezberci e2e **14/14** (3 mod × 3 kademe + yanlış kilit + sürükleme + Fırtına + 360×640).
> **Ek (2026-12-01):** §5.4 UC-4 ipucu ekonomisi eklendi (A2 kapandı) — Gözetle 1 · Sis Kalktı 2 · Süre Ekle 2 coin. Build tamam: `hints.test.ts` 3/3, e2e **18/18** (3 yeni ipucu testi), kapı 7/7; gözle kontrol developer'da.
> **İlişkili:** [FAZ-CILINGIR-ENTEGRASYONU-SPEC.md](FAZ-CILINGIR-ENTEGRASYONU-SPEC.md) (kelime verisi/deseni), [README.md](../README.md) §7

## 1. Amaç ve Bağlam

**Ezberci** (modül ID: `ezberci`) — sisli harf penceresiyle kelime kurma oyunu. Board'da tek kelime vardır; aynı anda **en fazla `m` harf açıktır**. Yeni bir harf açılınca **en eski açık harf otomatik kapanır**. Oyuncu gördüğü harfleri aklında tutar, alttaki **alfabe tepsisinden** harfleri cevap yuvalarına **sürükleyip bırakır** ve kelimeyi **kilitler**. Bölüm = 5 kelime; her kelime doğru kilitte sis kalkar.

| Kademe | m | L aralığı | Bellek yükü (L−m) |
| :----- | :- | :-------- | :---------------- |
| Kolay | 3 | 4–5 | 1–2 |
| Orta | 2 | 5–6 | 3–4 |
| Zor | 1 | 6–8 | 5–7 (insan sınırı 7±2) |

**Modlar (K5):**

| Mod | Board | Hedef stratejisi |
| :-- | :---- | :--------------- |
| **Sıralı** | harfler doğru sırada; kapalı yuvada pozisyon belli | kelimeyi teşhis et, tepsiden diz |
| **Karışık** | kelimenin harfleri karıştırılmış; pozisyon bilgi taşımaz | harf kümesini hatırla, kelimeyi tanı |
| **Fırtına** | sıralı board + pencere **2.5 sn**'de bir otomatik kayar | 90 sn içinde 5 kelimeyi kilitle |

**Veri notu:** Küratörlü `WORD_LIST` küçük (63 kelime). `minopens` (tek harfle teşhis) bu listede neredeyse her zaman 1 çıktığı için kademe filtresi **uzunluk + anagram tekilliği** üzerinden kurulur; çıkarım bonusu açma sayısıyla verilir. İçerik büyüdüğünde `minopens` filtresi eklenebilir (ileri iş).

## 2. Kararlar (ZORUNLU — kullanıcı onaylı, tarihli)

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K1 | Sis: aynı anda en fazla `m` harf açık; yeni açınca **en eski açık otomatik kapanır** | `openTile` FIFO |
| K2 | Giriş: alfabe tepsisi (29 harf) → cevap yuvalarına **sürükle-bırak**; board salt bilgi kaynağı | `placeLetter`/`clearSlot` |
| K3 | Bölüm = **5 kelime**; doğru kilit → sis kalkar; yanlış kilit → **+2 açma cezası** | `lock` |
| K4 | Skor: kelime başına `100 − 10×açma`; `açma ≤ 2` → **+30** çıkarım bonusu, `≤ 3` → +10; taban 20. Fırtına: kilit başına **50** | `wordScore` |
| K5 | 3 mod: **Sıralı** / **Karışık** / **Fırtına** (pencere 2.5 sn otomatik, 90 sn bölüm) | `EzberMode` |
| K6 | Kademeler: kolay m=3 L∈[4,5] · orta m=2 L∈[5,6] · zor m=1 L∈[6,8] | `TIER_RULES` |
| K7 | Üretim: `WORD_LIST` → uzunluk + **anagram sınıfı = 1** filtresi → 5 farklı kelime → maskele/karıştır (seed'li, deterministik) | `pickLevelWords` |
| K8 | İsim Ezberci, ID `ezberci`, ikon `hint` | katalog/i18n/export |
| K9 | Coin +1/bölüm (yalnız zaferde `saveRequested`) | `saveRequested` |
| K10 | Fırtına skoru kilit başına 50; süre 0 → gameover (kilitlenenler skorda) | modül zamanlayıcıları |

## 3. Mimari

### 3.1 Model (SAF)

- `words.ts`: `EZBER_TIERS` (L aralığı + m), `anagramKey`, `pickLevelWords(mode, tier, rng)` (5 farklı kelime, anagram tekili), `scramble(word, rng)`.
- `fog.ts`: `openTile(open, index, m)` — FIFO, en eski kapanır.
- `scoring.ts`: `wordScore(opens)`, `FIRTINA_WORD_SCORE`.
- `api-types.ts`: `EzberSnapshot`, `EzberApi`.

### 3.2 UI

`ui/EzberciStage.tsx` — board (kelime kutuları; aç/kapa), cevap yuvaları (L), alfabe tepsisi (29 harf, sürükle-bırak + dokun-seç/dokun-yerleştir), `Kilitle` butonu, geri bildirim, Fırtına süre chip'i; `GameScreen` kabuğu.

### 3.3 Entegrasyon

`registerGame("ezberci")` + `HUB_VIEWS` + `GAME_CATALOG` + i18n + export + `check-purity` + README.

## 4. Purity Kuralları (ZORUNLU)

1. `model/` yalnız relative + `@bulmacanya/shared` import eder (purity lint).
2. Rastgelelik yalnız enjekte edilen `rng`; modelde `Math.random` YOK.
3. UI oyun kuralını tekrar etmez; saf model fonksiyonlarını çağırır.

## 5. Use Case'ler

### 5.1 UC-1 — Kelime çöz (tüm modlar)

**Status:** 🟡 Geliştirmede

**Kapsam:** dahil: üretim, aç/kapa, cevap dizme, kilit, skor, 5 kelime/bölüm, Fırtına süre; hariç: ipucu, bonus, çoklu havuz.

**Gereksinimler (FR-1.x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-1.1 | System MUST kademeye göre 5 farklı kelime üretmek (uzunluk aralığı + anagram sınıfı 1) | AK-1.1 |
| FR-1.2 | System MUST yeni harf açınca en eski açığı kapatmak (m penceresi) | AK-1.2 |
| FR-1.3 | System MUST harfleri cevap yuvalarına yerleştirmek/geri almak | AK-1.3 |
| FR-1.4 | System MUST doğru kilitle kelimeyi geçmek, yanlış kilitte +2 açma cezası vermek | AK-1.4 |
| FR-1.5 | System MUST bölüm skorunu hesaplamak ve zaferde `saveRequested({mode,tier,levelNo+1,coins:1})` yayınlamak | AK-1.5 |
| FR-1.6 | System MUST Fırtına'da pencereyi 2.5 sn'de bir kaydırmak ve 90 sn sonunda gameover vermek | AK-1.6 |

**Kabul Senaryoları (GWT):**

1. **AK-1.1 — GIVEN** herhangi mod+kademe **WHEN** 1000 seed üretilir **THEN** 5 farklı kelime, uzunluk aralıkta, anagram sınıfı 1, board deterministik.
2. **AK-1.2 — GIVEN** m=2 ile 2 açık harf **WHEN** üçüncü açılır **THEN** en eski kapanır, açık kümesi boyutu m'yi geçmez.
3. **AK-1.3 — GIVEN** boş cevap **WHEN** harfler yerleştirilir/geri alınır **THEN** cevap yuvası doğru güncellenir.
4. **AK-1.4 — GIVEN** yanlış cevap **WHEN** kilitlenir **THEN** açma sayacı +2, kelime geçmez; doğru cevap → sonraki kelime.
5. **AK-1.5 — GIVEN** 5 kelime doğru kilitlenir **WHEN** son kilit **THEN** `phase=victory`, skor > 0, `saveRequested` (coin 1).
6. **AK-1.6 — GIVEN** Fırtına **WHEN** pencere ilerler **THEN** açık küme değişir; 90 sn sonunda `phase=gameover`.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-1.1 | Üretim: 5 farklı kelime, uzunluk + anagram filtresi | unit | ⬜ |
| AK-1.2 | FIFO aç/kapa, m sınırı | unit | ⬜ |
| AK-1.3 | Cevap yerleştirme/geri alma | unit | ⬜ |
| AK-1.4 | Kilit + ceza akışı | unit + e2e | ⬜ |
| AK-1.5 | Zafer + skor + coin | unit + e2e | ⬜ |
| AK-1.6 | Fırtına pencere/süre | unit + e2e | ⬜ |

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Eksik cevapla kilit | Kilit çalışmaz (uyarı), ceza yok |
| Aynı harf birden çok yuvada | Serbest (kelime kontrolü tam eşleşme) |
| Fırtına'da süre 0 | gameover; kilitlenenler skorda, coin YOK |
| Havuzda yeterli kelime yok | Üretim hatası `LEVEL_DATA_EMPTY` (test kapsar) |

**Involved Files:** `apps/games/src/ezberci/**`, `apps/app/src/pages/ezberci-hub/**`.

### 5.2 UC-2 — Hub ve ilerleme

**Status:** 🟡 Geliştirmede

**Kapsam:** 3 mod × 3 kademe; mod başına Kolay→Orta→Zor kilidi + checkpoint.

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-2.1 | System MUST kademe kilidini önceki kademede 1 bölümle açmak | AK-2.1 |
| FR-2.2 | System MUST checkpoint'ten devam noktası okumak | AK-2.2 |
| FR-2.3 | System MUST `saveRequested` ile coin kredisi + ilerleme yazmak | AK-2.1 |

**GWT:**

1. **AK-2.1 — GIVEN** ilerleme yok **WHEN** hub açılır **THEN** mod başına yalnız Kolay açık; bölüm bitince Orta açılır, coin +1.
2. **AK-2.2 — GIVEN** `{mode:"firtina", tier:"zor", levelNo:4}` checkpoint **WHEN** hub açılır **THEN** devam noktası Fırtına/Zor 5.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-2.1 | Kilit zinciri + coin, mod bağımsız | unit | ⬜ |
| AK-2.2 | Checkpoint devam | unit | ⬜ |

### 5.3 UC-3 — E2E doğrulama

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-3.1 | E2E MUST 3 mod × 3 kademede 5 kelimeyi çözüp zafer + coin doğrulamak | AK-3.1 |
| FR-3.2 | E2E MUST yanlış kilit cezasını ve sürükle-bırak yerleştirmeyi doğrulamak | AK-3.2 |
| FR-3.3 | E2E MUST Fırtına süresinin azaldığını ve pencerenin otomatik kaydığını doğrulamak | AK-3.3 |

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-3.1 | 9 kombinasyon zafer + coin | e2e | ⬜ |
| AK-3.2 | Yanlış kilit +2, sürükleme | e2e | ⬜ |
| AK-3.3 | Fırtına süre + otomatik pencere | e2e | ⬜ |

### 5.4 UC-4 — İpucu Ekonomisi (2026-12-01)

**Status:** ✅ Onaylı (2026-12-01)

**Kapsam:** dahil: 3 ipucu (harf-goster, sis-kaldir, sure-ekle) + coin host bağlantısı + UI popover + i18n; hariç: reklam/günlük kota (FAZ-1 shell'i).

**Kararlar:**

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K51 | 3 ipucu: `harf-goster` **1** · `sis-kaldir` **2** (kelime başına 1 kez) · `sure-ekle` **2** (yalnız Fırtına); fiyatlar tek kaynak `HINT_COSTS` | `model/hints.ts` |
| K52 | İpuçları **açma sayılmaz**: `opens`/totalOpens ve sis penceresi değişmez → skor cezası yok; bedel yalnız coin (game7/isinci tutarlılığı) | `requestHint` |
| K53 | `harf-goster` iki aşamalı: satın al → kapalı yuvaya dokun → harf **3 sn** (süre UI'da, `clearPeek`) | game7 glow emsali |
| K54 | `sis-kaldir`: tüm harfler **2 sn** aynı anda (pencere askıda); aynı kelimede ikinci alım reddedilir; yeni kelimede sıfırlanır | `sisUsedThisWord` |
| K55 | `sure-ekle`: `timeLeft += 15` (tavan yok), yalnız `playing` + Fırtına | `requestHint` |
| K56 | Shell öder: `EzberciHintHost { grant(type) }` + `coinHintHost(EZBER_HINT_COSTS)`; modül maliyet bilmez | isinci emsali |

**Gereksinimler (FR-1.x uzantısı FR-4.x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-4.1 | `requestHint` coin onayı sonrası uygular; onay yoksa yan etki YOK | AK-4.1 |
| FR-4.2 | İpuçları `opens`/pencere/skoru DEĞİŞTİRMEZ | AK-4.2 |
| FR-4.3 | Kullanılabilirlik: gözetle (kapalı yuva var), sis (kelimede kullanılmadı + kapalı yuva var), süre (Fırtına + playing) | AK-4.3 |
| FR-4.4 | Yeni kelime/bölümde peek/flash/sis-bayrağı sıfırlanır | AK-4.3 |

**Kabul Senaryoları (GWT):**

1. **AK-4.1 — GIVEN** coin yeterli **WHEN** `harf-goster` alınıp kapalı yuvaya dokunulur **THEN** harf görünür (`peekIndex`), `opens` aynı kalır; GIVEN coin yetersiz **WHEN** istenir **THEN** false, hiçbir durum değişmez.
2. **AK-4.2 — GIVEN** ipucu kullanıldı **WHEN** snapshot incelenir **THEN** `wordOpens`/`totalOpens`/pencere değişmemiştir.
3. **AK-4.3 — GIVEN** aynı kelimede sis-kaldır kullanıldı **WHEN** tekrar istenir **THEN** reddedilir; yeni kelimede tekrar kullanılabilir; Fırtına dışında süre-ekle kapalıdır; **GIVEN** Fırtına **WHEN** süre-ekle **THEN** `timeLeft` +15.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-4.1 | Peek akışı + coin düşüşü + ret yolu | e2e `ipucu/gözetle` (grant + coin 5→4) | 🟢 |
| AK-4.2 | Skor/açma dokunulmazlığı | e2e (`opens`/`totalOpens` değişmez) | 🟢 |
| AK-4.3 | Limitler + Fırtına +15 + kelime sıfırlama | e2e `ipucu/sis` + `ipucu/süre`; `hints.test.ts` matrisi | 🟢 |

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Yetersiz coin | `grant=false` → ipucu uygulanmaz, UI "coin yetersiz" mesajı (isinci deseni) |
| Peek sırasında açık yuvaya dokunma | Yok sayılır (açık yuva gözetlenmez) |
| Peek/flash aktifken yeni kelime | Peek/flash/sis-bayrağı sıfırlanır |
| Sis-kaldır ikinci alım (aynı kelime) | `hintAvailable=false` → buton kapalı + modül reddi (çift savunma) |
| Fırtına dışında süre-ekle | `hintAvailable=false` → buton kapalı + modül reddi |

**Involved Files:** `model/hints.ts` · `model/api-types.ts` · `index.ts` · `ui/EzberciStage.tsx` · `packages/shared` (EZBER_STRINGS) · `apps/app/src/app/App.tsx` · `apps/games/e2e/ezberci.e2e.test.ts` · README.

---

## 6. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| Idle → Initialized | `init` container + Pixi/DOM root + bölüm üretimi |
| Running | aç/yerleştir/kilit; Fırtına'da süre akar |
| Kelime kilidi | doğru → sonraki kelime; yanlış → +2 açma, devam |
| Victory | 5 kelime kilitli → skor + saveRequested (coin 1) |
| Gameover (Fırtına) | süre 0 → skor korunur, coin yok, Yeniden/Çıkış |
| exit | root unmount + `__ezberci` silinir |

## 7. Başarı Kriterleri (SC-x)

| Kod  | Kriter | Ölçüm |
| :--- | :----- | :---- |
| SC-1 | 3 mod × 3 kademe × 1000 seed üretim geçerli | unit |
| SC-2 | 360×640'ta board + tepsi + yuvalar kullanılabilir | layout/e2e |
| SC-3 | `bun run check` temiz | gate |
| SC-4 | E2E 9 kombinasyon + kilit cezası + Fırtına yeşil | `e2e:ezberci` |

## 8. Aşama Eşlemesi (iş akışı)

| Aşama | Ürün |
| :---- | :--- |
| 1. SPEC | Bu doküman |
| 2. JSDoc | `model/*` sözleşmeleri |
| 3. TEST | `words.test.ts`, `fog.test.ts`, `scoring.test.ts`, `progress.test.ts` (RED) |
| 4. IMPL | T-1..T-10 |
| 5. KAPANIŞ | Reviewer §A/§B |

## 9. Açık Kararlar

| # | Konu | Durum |
| :-- | :--- | :---- |
| A1 | `minopens` tabanlı kademe filtresi | Küratörlü liste küçük olduğu için ertelendi (içerik büyüyünce) |
| A2 | İpucu ekonomisi | **KAPANDI (2026-12-01)** — §5.4 UC-4: Gözetle 1 / Sis Kalktı 2 / Süre Ekle 2 coin |
| A3 | Çoklu kelime havuzu (uzman) | İleri iş |
| A4 | Fırtına tempo/süre tuning | Playtest sonrası |

## 10. İleri İş (bu pakette YAPILMAZ — referans)

1. İçerik genişletme + `minopens` filtresi.
2. ~~İpucu (harf açmadan göster)~~ → §5.4 UC-4 (2026-12-01); çoklu havuz modu.
3. Ses/haptik.

## 11. T Görev Özeti

T-1 `model/words.ts` + test · T-2 `model/fog.ts` + test · T-3 `model/scoring.ts` + test · T-4 `model/api-types.ts` · T-5 `ui/EzberciStage.tsx` · T-6 `index.ts` modül · T-7 hub + progress + test · T-8 entegrasyon · T-9 e2e · T-10 `bun run check` + reviewer.

**§5.4 ipucu görevleri (2026-12-01):**

- [x] T-11 `model/hints.ts` (EzberHintType + HINT_COSTS + closedTiles/hintAvailable) + `hints.test.ts` (RED→GREEN) — 3 pass
- [x] T-12 `api-types.ts` (peekIndex/flash/peekArmed/hintAvailable + API metotları) + `index.ts` (hintHost, requestHint, peekTile/clearPeek/clearFlash)
- [x] T-13 modül davranışı e2e (bridge: grant/ret/limit/sıfırlama — repo deseni: modül testi yok, akış e2e'de)
- [x] T-14 `ui/EzberciStage.tsx` — ipucu aksiyonu + popover + peek/flash render + armed mesajı
- [x] T-15 shared `EZBER_STRINGS` 3 dil (7 anahtar)
- [x] T-16 coinHintHost bağlantısı **hub'da** (isinci deseni — hub modülü doğrudan kurar; `ezberci/hints` subpath export) + App.tsx + README changelog (Sürüm 0.15)
- [x] T-17 e2e smoke (peek + coin + sis limit + Fırtına süre) — **18/18** + `bun run check` 7/7
