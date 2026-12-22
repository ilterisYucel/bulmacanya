---
status: active
space: architecture
tags: [oyun, kelime, hafiza, sis, ezber, entegrasyon, spec]
review_date: 2026-12-22
---

# FAZ-EZBERCI-ENTEGRASYONU — SPEC (Ezberci)

> **İş akışı aşaması:** 2/5 — sözleşme + test (SPEC onaylı 2026-12-01: isim **Ezberci**, 3 mod × 3 kademe, sis motoru `m` penceresi).
> **Durum:** 🟢 Doğrulanmış — **Revizyon 2 (mekanik, onaylı 2026-12-22):** süpürme + açma bütçesi + seç-girişli Karışık modu (eski "aç-yaz" kopyalama döngüsünü kırar). Review tamam (2026-12-22; R2.1 görsel netlik + R2.2 kapanış dahil): `bun run check` 7/7, ezberci unit 41/41, hub 5/5, e2e 22/22; §A/§B aşağıda. Reviewer sapmaları: D1/D2/D4/D5/D6/D7/D8/D10 SPEC/kod düzeltmeleri uygulandı, D9 kabul + K16/FR-1.10 görsel netlik uygulandı; açık kalan: D3 (playtest), §B.2'de açık boşluklar.
> **Ek (2026-12-01):** §5.4 UC-4 ipucu ekonomisi eklendi (A2 kapandı) — Gözetle 1 · Sis Kalktı 2 · Süre Ekle 2 coin. `hints.test.ts` 3/3, e2e (dönem 1) 18/18.
> **Revizyon 2 (2026-12-22):** Kök neden: serbest açma + kalıcı cevap yuvaları → oyuncu harfleri tek tek açıp kopyalıyor, `m` penceresi hafıza yükü üretmiyordu. Çözüm: (a) kelime başına 1 ücretsiz **süpürme** (girdi kilitli), (b) **açma bütçesi** (tavan < L), (c) yanlış kilit/seçimde **emniyet supabı** (ilk kapalı kutu açılır + skor cezası), (d) **Karışık modu seç-girişli** (4 aday, yazmadan tanıma). `sis-kaldir` ipucu = ikinci süpürme.
> **Ek R2.1 (2026-12-22):** D9 görsel netlik — bütçe bittiğinde supabın ulaşamadığı (indeks > m) kapalı yuvalar **kilit ikonu** ile işaretlenir (K16/FR-1.10); ek metin yok, bütçe chip'i tükenince kırmızıya döner.
> **İlişkili:** [FAZ-CILINGIR-ENTEGRASYONU-SPEC.md](FAZ-CILINGIR-ENTEGRASYONU-SPEC.md) (kelime verisi/deseni), [README.md](../README.md) §7

## 1. Amaç ve Bağlam

**Ezberci** (modül ID: `ezberci`) — sisli harf penceresiyle kelime kurma oyunu. Board'da tek kelime vardır; aynı anda **en fazla `m` harf açıktır**, yeni açılan en eski açığı kapatır (FIFO). Her kelime **"Göster" süpürmesi** ile başlanabilir: pencere kelimenin üzerinden bir kez kayar, bittiğinde tüm sis çöker. Oyuncu hatırladığını **yazar** (Sıralı/Fırtına: alfabe tepsisi → cevap yuvaları) veya **seçer** (Karışık: 4 aday kelime). Sınırlı **açma bütçesi** ile boşlukları kontrol eder; doğru kilit/seçim kelimeyi geçirir, yanlışta ilk kapalı kutu açılır ve skordan düşülür. Bölüm = 5 kelime.

| Kademe | m | L aralığı | Açma tavanı | Süpürme adımı |
| :----- | :- | :-------- | :---------- | :------------ |
| Kolay | 3 | 4–5 | L−1 | 1.2 sn |
| Orta | 2 | 5–6 | L−2 | 1.0 sn |
| Zor | 1 | 6–8 | L−2 | 0.8 sn |

**Modlar (K5):**

| Mod | Board | Giriş | Hedef stratejisi |
| :-- | :---- | :---- | :--------------- |
| **Sıralı** | harfler doğru sırada; süpürme kelime sırasında kayar | **yaz** (tepsi → yuvalar) | süpürmede izle, ezberden yaz; bütçeyle kontrol et |
| **Karışık** | kelimenin harfleri karıştırılmış; pozisyon bilgi taşımaz | **seç** (4 aday, dokun) | karışık harflerin kümesini hatırla, kelimeyi adaylar arasından tanı |
| **Fırtına** | sıralı board + pencere **2.5 sn**'de bir otomatik kayar | **yaz** | 90 sn içinde 5 kelimeyi kilitle |

**Veri notu:** Küratörlü `WORD_LIST` (4 harf 93, 5 harf 218, 6 harf 66, 7 harf 19, 8 harf 8 — toplam 414) aday üretimi için yeterli; aynı uzunluk + ortak harf koşulu her kelimede sağlanıyor. `minopens` (tek harfle teşhis) bu listede neredeyse her zaman 1 çıktığı için kademe filtresi **uzunluk + anagram tekilliği** üzerinden kurulur; süpürme/bütçe/çıkarım bonusu açma sayısıyla verilir. İçerik büyüdüğünde `minopens` filtresi eklenebilir (ileri iş).

## 2. Kararlar (ZORUNLU — kullanıcı onaylı, tarihli)

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K1 | Sis: aynı anda en fazla `m` harf açık; yeni açınca **en eski açık otomatik kapanır**. **REVİZE (R2):** **Sıralı/Karışık'ta** her kelimede 1 ücretsiz **"Göster" süpürmesi** — pencere kelimenin üzerinden adım adım kayar, bitince tüm sis çöker (Fırtına'da Göster yoktur; pencere zaten 2.5 sn'de otomatik kayar) | `openTile` FIFO + `show` |
| K2 | Giriş: Sıralı/Fırtına alfabe tepsisi (29 harf) → cevap yuvalarına **sürükle-bırak**. **REVİZE (R2):** Karışık'ta **seç** — 4 aday kelime, dokun-seç; tepsi/yuva yok | `placeLetter`/`selectWord` |
| K3 | Bölüm = **5 kelime**; doğru kilit → sis kalkar (kelime geçer). **REVİZE (R2):** yanlış kilit/seçim → **ilk kapalı kutu açılır** (eski: +2 açma) + skor cezası | `lock`/`selectWord` |
| K4 | Skor: taban = `wordScore(opens) = max(20, 100 − 10×açma + bonus)`; `açma ≤ 2` → **+30**, `≤ 3` → +10. **REVİZE (R2):** kelime kazancı `max(0, taban − 20×yanlış)`; `açma` = **yalnız manuel açma**. Fırtına: taban **50**, yanlış −20 | `wordScore`/`wordGain` |
| K5 | 3 mod: **Sıralı** (süpürme + yaz) / **Karışık** (süpürme + seç) / **Fırtına** (pencere 2.5 sn otomatik + 90 sn bölüm) | `EzberMode` |
| K6 | Kademeler: kolay m=3 L∈[4,5] k=1 adım 1.2 sn · orta m=2 L∈[5,6] k=2 adım 1.0 sn · zor m=1 L∈[6,8] k=2 adım 0.8 sn (açma tavanı = L−k) | `TIER_RULES`/`openBudget` |
| K7 | Üretim: `WORD_LIST` → uzunluk + **anagram sınıfı = 1** filtresi → 5 farklı kelime → maskele/karıştır (seed'li, deterministik). **REVİZE (R2):** Karışık için `pickCandidates` — hedef + 3 çeldirici (aynı uzunluk, ≥1 ortak harf tercihli, fallback uzunluk-only), deterministik | `pickLevelWords`/`pickCandidates` |
| K8 | İsim Ezberci, ID `ezberci`, ikon `hint` | katalog/i18n/export |
| K9 | Coin +1/bölüm (yalnız zaferde `saveRequested`) | `saveRequested` |
| K10 | Fırtına skoru kilit başına 50; süre 0 → gameover (kilitlenenler skorda) | modül zamanlayıcıları |
| K11 | **YENİ (R2):** süpürme sırasında **girdi kilitli** — `placeLetter`/`clearSlot`/`lock`/`selectWord`/`openTile`/`peekTile` reddedilir; süpürme bitince açılır | `sweeping` |
| K12 | **YENİ (R2):** manuel açma bütçesi = `openBudget(tier, L)`; tavan dolunca `openTile` reddedilir (UI uyarı); açık yuvaya dokunmak bütçe yakmaz; bütçe yeni kelimede sıfırlanır | `openTile` |
| K13 | **YENİ (R2):** emniyet supabı — yanlış kilit/seçimde açılan kutu **bütçeden ve `opens`'ten sayılmaz**; skor cezası yalnız `wrongLocks` üzerinden (kelime kazancında düşülür) | `failWrong` |
| K14 | **YENİ (R2):** çeldirici politikası — 4 aday (hedef dahil), hepsi hedefle aynı uzunlukta, her çeldirici hedefle ≥1 harf paylaşır; yetersizse uzunluk-only fallback; yine yetersizse `LEVEL_DATA_EMPTY` | `pickCandidatesFrom` |
| K15 | **YENİ (R2):** `sis-kaldir` ipucu = **ikinci süpürme** (2 sn flaş kaldırıldı); fiyat 2 coin, kelime başına 1, `harf-goster`/`sure-ekle` aynı; ipucu açma saymaz (K52) | `requestHint` |
| K16 | **YENİ (R2.1):** Görsel netlik (D9) — bütçe bittiğinde supabın ulaşamayacağı (kapalı ∧ indeks > m) yuvalar **kilitli** görünür (padlock ikonu + soluk stil, ek metin yok); bütçe kaldıkça kilit yok; Fırtına'da uygulanmaz (pencere otomatik döner); bütçe chip'i tükenince kırmızı | `lockedTiles` |

## 3. Mimari

### 3.1 Model (SAF)

- `words.ts`: `TIER_RULES` (L aralığı + m + `openSlack` + `sweepStepSec`), `openBudget(tier,length)`, `CANDIDATE_COUNT`, `anagramKey`, `pickLevelWords(mode, tier, rng)` (5 farklı kelime, anagram tekili), `scramble(word, rng)`, `pickCandidates`/`pickCandidatesFrom` (4 aday).
- `fog.ts`: `openTile(open, index, m)` — FIFO, en eski kapanır (süpürme adımları da bunu çağırır).
- `scoring.ts`: `wordScore(opens)`, `FIRTINA_WORD_SCORE`, `WRONG_LOCK_PENALTY`, `wordGain(base, wrongLocks)`.
- `hints.ts`: `HINT_COSTS`, `closedTiles`, `hintAvailable(ctx)` (`sweeping` alanı ile genişler).
- `api-types.ts`: `EzberSnapshot` (`sweeping`, `sweepsUsed`, `openCap`, `candidates`, `locked`, `showAvailable`), `EzberApi` (`show`, `selectWord`, `flash`/`clearFlash` kaldırıldı).

### 3.2 UI

`ui/EzberciStage.tsx` — board (kelime kutuları; aç/kapa; **kilitli yuva** padlock ikonu — K16), **Göster** butonu + `açma kullanılan/tavan` göstergesi (tavan dolunca kırmızı), cevap yuvaları (L) + alfabe tepsisi (29 harf, sürükle-bırak + dokun-seç/dokun-yerleştir) **veya** Karışık'ta 4 aday paneli, `Kilitle` butonu, geri bildirim, Fırtına süre chip'i; `GameScreen` kabuğu. Gözetle (peek) görünümü korunur.

### 3.3 Entegrasyon

`registerGame("ezberci")` + `HUB_VIEWS` + `GAME_CATALOG` + i18n + export + `check-purity` + README. Hub i18n mod açıklamaları revize mekaniği yansıtır.

## 4. Purity Kuralları (ZORUNLU)

1. `model/` yalnız relative + `@bulmacanya/shared` import eder (purity lint).
2. Rastgelelik yalnız enjekte edilen `rng`; modelde `Math.random` YOK.
3. UI oyun kuralını tekrar etmez; saf model fonksiyonlarını çağırır; süpürme/bütçe/supap kararları modülde kalır.

## 5. Use Case'ler

### 5.1 UC-1 — Kelime çöz (tüm modlar)

**Status:** 🟢 Doğrulanmış (2026-12-22 — §A; AK-1.3/AK-1.6 kanıt sütunu sapmalı, bkz. §A.4 D6)

**Kapsam:** dahil: üretim + aday üretimi, aç/kapa (FIFO + bütçe), Göster süpürmesi, cevap dizme (Sıralı/Fırtına) / aday seçme (Karışık), kilit/supap, skor, 5 kelime/bölüm, Fırtına süre; hariç: çoklu kelime havuzu.

**Gereksinimler (FR-1.x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-1.1 | System MUST kademeye göre 5 farklı kelime üretmek (uzunluk aralığı + anagram sınıfı 1) ve Karışık için 4 aday üretmek (hedef dahil, aynı uzunluk, çeldiriciler ≥1 ortak harf tercihli, deterministik) | AK-1.1 |
| FR-1.2 | System MUST yeni harf açınca en eski açığı kapatmak (m penceresi) | AK-1.2 |
| FR-1.3 | System MUST harfleri cevap yuvalarına yerleştirmek/geri almak (Sıralı/Fırtına) | AK-1.3 |
| FR-1.4 | **REVİZE:** System MUST doğru kilitle kelimeyi geçmek; yanlış kilitte ilk kapalı kutuyu açmak (bütçe/`opens` artmaz), `wrongLocks`'ı artırmak ve kelime kazancından −20 düşmek | AK-1.4 |
| FR-1.5 | System MUST bölüm skorunu hesaplamak ve zaferde `saveRequested({mode,tier,levelNo+1,coins:1})` yayınlamak | AK-1.5 |
| FR-1.6 | System MUST Fırtına'da pencereyi 2.5 sn'de bir kaydırmak ve 90 sn sonunda gameover vermek | AK-1.6 |
| FR-1.7 | **YENİ:** System MUST **Sıralı/Karışık'ta** "Göster" ile kelime başına 1 kez süpürmeyi başlatmak (pencere adım adım kayar, bitince sis çöker); süpürme sırasında girdiyi kilitlemek (K11); Fırtına'da Göster yoktur (pencere otomatik) | AK-1.7 |
| FR-1.8 | **YENİ:** System MUST manuel açmayı `openBudget(tier,L)` tavanıyla sınırlamak; tavanda reddetmek ve uyarı vermek; yeni kelimede sıfırlamak | AK-1.8 |
| FR-1.9 | **YENİ:** System MUST Karışık'ta 4 adayı seçilebilir sunmak; doğru seçimde kelimeyi geçmek, yanlışta supabı (FR-1.4) uygulamak ve tekrar seçime izin vermek | AK-1.9 |
| FR-1.10 | **YENİ (R2.1):** System MUST bütçe bittiğinde `lockedTiles` (kapalı ∧ indeks > m) yuvaları kilitli işaretlemek (görsel: padlock ikonu + soluk stil, ek metin yok); bütçe > 0, `sweeping`, oyun dışı faz veya Fırtına'da `locked=[]` | AK-1.10 |

**Kabul Senaryoları (GWT):**

1. **AK-1.1 — GIVEN** herhangi mod+kademe **WHEN** 1000 seed üretilir **THEN** 5 farklı kelime, uzunluk aralıkta, anagram sınıfı 1, board deterministik; Karışık'ta 4 aday hedefi içerir, hepsi aynı uzunlukta, çeldiriciler ≥1 ortak harf taşır, aynı seed aynı adayları verir.
2. **AK-1.2 — GIVEN** m=2 ile 2 açık harf **WHEN** üçüncü açılır **THEN** en eski kapanır, açık kümesi boyutu m'yi geçmez.
3. **AK-1.3 — GIVEN** boş cevap **WHEN** harfler yerleştirilir/geri alınır **THEN** cevap yuvası doğru güncellenir.
4. **AK-1.4 — GIVEN** yanlış cevap **WHEN** kilitlenir **THEN** ilk kapalı kutu açılır, `opens` değişmez, `wrongLocks` +1, kelime geçmez; doğru cevapta sonraki kelime (kazanç = taban − 20×yanlış).
5. **AK-1.5 — GIVEN** 5 kelime doğru kilitlenir **WHEN** son kilit **THEN** `phase=victory`, skor > 0, `saveRequested` (coin 1).
6. **AK-1.6 — GIVEN** Fırtına **WHEN** pencere ilerler **THEN** açık küme değişir; 90 sn sonunda `phase=gameover`.
7. **AK-1.7 — GIVEN** Sıralı/Karışık **WHEN** "Göster" çağrılır **THEN** `sweeping=true`, pencere adım adım kayar, bitince `open=[]` ve `sweeping=false`, `sweepsUsed=1`; süpürme boyunca yazma/seçme/açma reddedilir; ikinci ücretsiz "Göster" reddedilir.
8. **AK-1.8 — GIVEN** kolay L=4 (tavan 3) **WHEN** 3 kutu açılır **THEN** `opens=3`; dördüncü açma reddedilir (`opens=3`, uyarı); GIVEN yanlış kilit **WHEN** supap açılır **THEN** `opens`/bütçe değişmez.
9. **AK-1.9 — GIVEN** Karışık **WHEN** yanlış aday seçilir **THEN** ilk kapalı kutu açılır, `wrongLocks+1`, kelime geçmez; **WHEN** doğru aday seçilir **THEN** kelime geçer (kazanç = taban − 20×yanlış).
10. **AK-1.10 — GIVEN** Sıralı/Zor, bütçe var **WHEN** bütçe tükenir **THEN** `locked` = kapalı ∧ indeks > `windowM`; kilitli yuvalarda padlock (SVG) görünür, kilitli olmayan kapalı yuvada görünmez; bütçe kaldıkça `locked=[]`; Fırtına'da `locked=[]`.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-1.1 | Üretim: 5 farklı kelime + aday kuralları + determinizm | unit | 🟢 |
| AK-1.2 | FIFO aç/kapa, m sınırı | unit | 🟢 |
| AK-1.3 | Cevap yerleştirme/geri alma | e2e (`#sürükle-bırak...`: yerleştir + yuvaya dokun → boşalır) | 🟢 |
| AK-1.4 | Kilit + supap + skor cezası | unit + e2e | 🟢 |
| AK-1.5 | Zafer + skor + coin | unit + e2e | 🟢 |
| AK-1.6 | Fırtına pencere/süre | unit + e2e → **yalnız e2e, gameover boş** (G1) | 🟡 |
| AK-1.7 | Süpürme akışı + girdi kilidi | e2e | 🟢 |
| AK-1.8 | Açma bütçesi + supap muafiyeti | unit + e2e | 🟢 |
| AK-1.9 | Karışık seç akışı | unit + e2e | 🟢 |
| AK-1.10 | Kilitli yuva görsel durumu (K16) | unit + e2e | 🟢 |

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Eksik cevapla kilit (Sıralı/Fırtına) | Kilit çalışmaz (uyarı), ceza yok |
| Aynı harf birden çok yuvada | Serbest (kelime kontrolü tam eşleşme) |
| Bütçe doluyken açma | Red + UI uyarı; `opens` değişmez |
| Açık yuvaya dokunma | Yok sayılır; bütçe yakmaz |
| Süpürme sırasında Göster/yaz/seç/aç | Red (girdi kilidi) |
| Yanlış kilitte kapalı kutu kalmamışsa | Supap no-op; yalnız skor cezası |
| Supap erişim sınırı | `firstClosed` hep ≤ m → yüksek yuvalar yalnız bütçe/ipucuyla açılır; yeni bilgi garantisi yok (D9 kabul) |
| Bütçe bitti + kapalı yüksek yuva | Kilitli görünür (padlock, K16); dokunma `budgetFull` uyarısı verir (mevcut metin) |
| Çeldirici havuzu yetmezse | ≥1 ortak harf koşulu gevşer → uzunluk-only; yine 4 bulunamazsa `LEVEL_DATA_EMPTY` |
| Fırtına'da süre 0 | gameover; kilitlenenler skorda, coin YOK |
| Gözetle (armed) iken süpürme başlarsa | `peekArmed` korunur; süpürme süresince `peekTile` reddedilir, süpürme bitince gözetleme yapılabilir (D8) |
| Havuzda yeterli kelime yok | Üretim hatası `LEVEL_DATA_EMPTY` (aday havuzu unit testte; kelime havuzu test kapsamı dışı → G2) |

**Involved Files:** `apps/games/src/ezberci/**`, `apps/app/src/pages/ezberci-hub/**`.

### 5.2 UC-2 — Hub ve ilerleme

**Status:** 🟢 Doğrulanmış (2026-12-22 — §A.3; R2'de değişiklik yok, kanıt `progress.test.ts`)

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
| AK-2.1 | Kilit zinciri + coin, mod bağımsız | unit | 🟢 |
| AK-2.2 | Checkpoint devam | unit | 🟢 |

### 5.3 UC-3 — E2E doğrulama

**Status:** 🟢 Doğrulanmış (2026-12-22 — §A.2: `e2e:ezberci` 22/22)

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-3.1 | E2E MUST 3 mod × 3 kademede 5 kelimeyi çözüp zafer + coin doğrulamak | AK-3.1 |
| FR-3.2 | **REVİZE:** E2E MUST yanlış kilit supabını (kutu açılır, `opens` artmaz, −20 kazanç) ve sürükle-bırak yerleştirmeyi doğrulamak | AK-3.2 |
| FR-3.3 | E2E MUST Fırtına süresinin azaldığını ve pencerenin otomatik kaydığını doğrulamak | AK-3.3 |
| FR-3.4 | **YENİ:** E2E MUST süpürme akışını (Göster → kayma → sis çöküşü → girdi kilidi) ve açma bütçesi reddini doğrulamak | AK-3.4 |
| FR-3.5 | **YENİ:** E2E MUST Karışık'ta aday seçimini (yanlış → supap, doğru → ilerleme) doğrulamak | AK-3.5 |

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-3.1 | 9 kombinasyon zafer + coin | e2e | 🟢 |
| AK-3.2 | Yanlış kilit supabı + sürükleme | e2e | 🟢 |
| AK-3.3 | Fırtına süre + otomatik pencere | e2e | 🟢 |
| AK-3.4 | Süpürme + bütçe reddi | e2e | 🟢 |
| AK-3.5 | Karışık seç akışı | e2e | 🟢 |

### 5.4 UC-4 — İpucu Ekonomisi (2026-12-01, R2 güncellemesi)

**Status:** ✅ Onaylı (2026-12-01; R2 2026-12-22)

**Kapsam:** dahil: 3 ipucu (harf-goster, sis-kaldir, sure-ekle) + coin host bağlantısı + UI popover + i18n; hariç: reklam/günlük kota (FAZ-1 shell'i).

**Kararlar:**

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K51 | 3 ipucu: `harf-goster` **1** · `sis-kaldir` **2** (kelime başına 1 kez) · `sure-ekle` **2** (yalnız Fırtına); fiyatlar tek kaynak `HINT_COSTS` | `model/hints.ts` |
| K52 | İpuçları **açma sayılmaz**: `opens`/totalOpens ve bütçe değişmez → skor cezası yok; bedel yalnız coin | `requestHint` |
| K53 | `harf-goster` iki aşamalı: satın al → kapalı yuvaya dokun → harf **3 sn** (süre UI'da, `clearPeek`) | game7 glow emsali |
| K54 | **REVİZE (R2):** `sis-kaldir` = **ikinci süpürme** (kelime başına 1; aynı fiyat 2 coin); süpürme bittiğinde sis tamamen çöker; aynı kelimede ikinci alım reddedilir; yeni kelimede sıfırlanır | `sisUsedThisWord` + `startSweep` |
| K55 | `sure-ekle`: `timeLeft += 15` (tavan yok), yalnız `playing` + Fırtına | `requestHint` |
| K56 | Shell öder: `EzberciHintHost { grant(type) }` + `coinHintHost(EZBER_HINT_COSTS)`; modül maliyet bilmez | isinci emsali |

**Gereksinimler (FR-1.x uzantısı FR-4.x):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-4.1 | `requestHint` coin onayı sonrası uygular; onay yoksa yan etki YOK | AK-4.1 |
| FR-4.2 | İpuçları `opens`/bütçe/pencere/skoru DEĞİŞTİRMEZ | AK-4.2 |
| FR-4.3 | Kullanılabilirlik: gözetle (kapalı yuva var), sis (kelimede kullanılmadı + kapalı yuva var), süre (Fırtına + playing); **süpürme sırasında hepsi kapalı** (K11) | AK-4.3 |
| FR-4.4 | Yeni kelime/bölümde peek/sis-bayrağı sıfırlanır | AK-4.3 |

**Kabul Senaryoları (GWT):**

1. **AK-4.1 — GIVEN** coin yeterli **WHEN** `harf-goster` alınıp kapalı yuvaya dokunulur **THEN** harf görünür (`peekIndex`), `opens` aynı kalır; GIVEN coin yetersiz **WHEN** istenir **THEN** false, hiçbir durum değişmez.
2. **AK-4.2 — GIVEN** ipucu kullanıldı **WHEN** snapshot incelenir **THEN** `wordOpens`/`totalOpens`/bütçe değişmemiştir.
3. **AK-4.3 — GIVEN** aynı kelimede sis-kaldir kullanıldı **WHEN** tekrar istenir **THEN** reddedilir; yeni kelimede tekrar kullanılabilir; Fırtına dışında süre-ekle kapalıdır; **GIVEN** Fırtına **WHEN** süre-ekle **THEN** `timeLeft` +15.

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-4.1 | Peek akışı + coin düşüşü + ret yolu | e2e `ipucu/gözetle` (grant + coin 5→4) | 🟢 |
| AK-4.2 | Skor/açma dokunulmazlığı | e2e (`opens`/`totalOpens` değişmez) | 🟢 |
| AK-4.3 | Limitler + süpürme + Fırtına +15 + kelime sıfırlama | e2e `ipucu/sis` + `ipucu/süre`; `hints.test.ts` matrisi | 🟢 |

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Yetersiz coin | `grant=false` → ipucu uygulanmaz, UI "coin yetersiz" mesajı (isinci deseni) |
| Peek sırasında açık yuvaya dokunma | Yok sayılır (açık yuva gözetlenmez) |
| Peek/sis aktifken yeni kelime | Peek/sis-bayrağı sıfırlanır |
| Sis-kaldir ikinci alım (aynı kelime) | `hintAvailable=false` → buton kapalı + modül reddi (çift savunma) |
| Fırtına dışında süre-ekle | `hintAvailable=false` → buton kapalı + modül reddi |
| Süpürme sırasında ipucu | `hintAvailable` tümü kapalı; modül reddeder |

**Involved Files:** `model/hints.ts` · `model/api-types.ts` · `index.ts` · `ui/EzberciStage.tsx` · `packages/shared` (EZBER_STRINGS) · `apps/app/src/app/App.tsx` · `apps/games/e2e/ezberci.e2e.test.ts` · README.

---

## 6. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| Idle → Initialized | `init` container + Pixi/DOM root + bölüm üretimi (+ Karışık adayları) |
| Running — kelime başı | sis dolu; "Göster" (1 ücretsiz süpürme) veya doğrudan bütçeli açma |
| Süpürme (alt-faz) | pencere `sweepStepSec` adımlarla kayar; girdi kilitli; bitince sis tamamen çöker |
| Cevap fazı | Sıralı/Fırtına: yaz + bütçeli açma; Karışık: 4 adaydan seç |
| Kelime kilidi/seçimi | doğru → kelime geçer; yanlış → supap (ilk kapalı açılır) + `wrongLocks++`, −20 kazanç |
| Pause | süpürme iptal edilir (sis kapanır, `sweeping=false`); Fırtına zamanlayıcıları durur |
| Victory | 5 kelime → skor + saveRequested (coin 1) |
| Gameover (Fırtına) | süre 0 → skor korunur, coin yok, Yeniden/Çıkış |
| exit | root unmount + `__ezberci` silinir |

## 7. Başarı Kriterleri (SC-x)

| Kod  | Kriter | Ölçüm |
| :--- | :----- | :---- |
| SC-1 | 3 mod × 3 kademe × 1000 seed üretim + aday kuralları geçerli | unit |
| SC-2 | 360×640'ta board + Göster/bütçe + yuvalar/adaylar kullanılabilir | layout/e2e |
| SC-3 | `bun run check` temiz | gate |
| SC-4 | E2E 9 kombinasyon + supap + süpürme + bütçe + seç + Fırtına yeşil | `e2e:ezberci` |
| SC-5 | Kopyalama döngüsü kapalı: `openCap < L` her kademede; süpürmede girdi kilitli | unit + e2e |

## 8. Aşama Eşlemesi (iş akışı)

| Aşama | Ürün |
| :---- | :--- |
| 1. SPEC | Bu doküman (Revizyon 2 dahil) |
| 2. JSDoc | `model/*` sözleşmeleri |
| 3. TEST | `words.test.ts`, `fog.test.ts`, `scoring.test.ts`, `hints.test.ts`, `progress.test.ts` (RED) |
| 4. IMPL | T-1..T-17 + T-18..T-25 |
| 5. KAPANIŞ | Reviewer §A/§B |

## 9. Açık Kararlar

| # | Konu | Durum |
| :-- | :--- | :---- |
| A1 | `minopens` tabanlı kademe filtresi | Küratörlü liste küçük olduğu için ertelendi (içerik büyüyünce) |
| A2 | İpucu ekonomisi | **KAPANDI (2026-12-01)** — §5.4 UC-4 |
| A3 | Çoklu kelime havuzu (uzman) | İleri iş |
| A4 | Fırtına tempo/süre tuning | Playtest sonrası |
| A5 | Revizyon 2 tuning (adım süreleri 1.2/1.0/0.8, tavan L−1/L−2, −20 ceza) | Başlangıç değeri — playtest sonrası tune |

## 10. İleri İş (bu pakette YAPILMAZ — referans)

1. İçerik genişletme + `minopens` filtresi.
2. Çoklu havuz modu.
3. Ses/haptik.
4. Revizyon 2 playtest tuning (A5).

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

**Revizyon 2 (mekanik, 2026-12-22) görevleri:** (build tamam — `bun run check` 7/7, ezberci unit 38/38, e2e 21/21)

- [x] T-18 `model/words.ts` — `TIER_RULES` (`openSlack`, `sweepStepSec`), `openBudget`, `CANDIDATE_COUNT`, `pickCandidates`/`pickCandidatesFrom` + `words.test.ts` (RED→GREEN)
- [x] T-19 `model/scoring.ts` — `WRONG_LOCK_PENALTY`, `wordGain` + `scoring.test.ts`
- [x] T-20 `model/hints.ts` — `hintAvailable` `sweeping` bağımlılığı + `hints.test.ts`; `api-types.ts` — `sweeping`/`sweepsUsed`/`openCap`/`candidates` + `show`/`selectWord` (flash kaldırıldı)
- [x] T-21 `index.ts` — süpürme motoru (`show`/`startSweep`/`sweepStep`/`finishSweep`), açma bütçesi, supap (`failWrong`), `selectWord` + aday üretimi, `wordGain` skoru, `sis-kaldir` = ikinci süpürme
- [x] T-22 `ui/EzberciStage.tsx` — Göster butonu + bütçe göstergesi, süpürme durumu, Karışık aday paneli, flash kaldırma
- [x] T-23 shared `EZBER_STRINGS` 3 dil (`show`, `budgetFull`, `pickWord`, `wrongLock` metni) + hub i18n mod açıklamaları
- [x] T-24 e2e revizyonu — supap/skor cezası, süpürme + girdi kilidi, bütçe reddi, Karışık seç (doğru/yanlış), 9 kombinasyon uyumu — **21/21** (R2.1 ile **22/22**)
- [x] T-25 `bun run check` 7/7 ✓ · README changelog (Sürüm 0.17) ✓ · reviewer ✓ (2026-12-22 — §A/§B)

**R2.1 (görsel netlik, 2026-12-22) görevleri:**

- [x] T-26 `model/fog.ts#lockedTiles` + `fog.test.ts` (RED→GREEN); `api-types.ts#EzberSnapshot.locked`; `index.ts#getSnapshot` (Fırtına/sweeping/faz dışı → [])
- [x] T-27 `ui/EzberciStage.tsx` — kilitli yuva padlock ikonu (`data-ezberci-locked`) + tükenen bütçe chip'i kırmızı; e2e `#görsel netlik...`

**R2.2 (reviewer kapanışı, 2026-12-22):**

- [x] T-28 D4 — `EzberSnapshot.showAvailable` + `index.ts#showAvailable` tek kaynak; UI `canShow` kaldırıldı
- [x] T-29 D7 — `requestHint` `wordIndex` guard'ı (`shortcut:` refund notu)
- [x] T-30 D10/G9 — `apps/games/tsconfig.json#include` + `e2e`; `desen-carki.e2e.test.ts#Snap.shapes` düzeltmesi
- [x] T-31 G11 — e2e `clearSlot` assertion'ı (`#sürükle-bırak...`) — e2e **22/22** (213 assertion), gate 7/7, unit 41/41

---

## A. DOĞRULAMA (§A)

> Revizyon 2 (mekanik) turu — kanıtlar **revize SPEC**'in K/FR/AK tanımlarına karşı verildi. Kod değişikliği YAPILMADI (reviewer yazma kısıtı); sapmalar §A.4'te, karar developer'da. Denetim tabanı: working tree @`98acd37` üzeri commit'siz değişiklikler.

### A.1 Değişiklik Matrisi

| # | Dosya#Sembol | Değişiklik | Neden (SPEC ref) |
| :-- | :----------- | :--------- | :--------------- |
| 1 | `apps/games/src/ezberci/model/words.ts#TIER_RULES` | `TierRule`e `openSlack` + `sweepStepSec` eklendi (kolay 1/1.2 · orta 2/1.0 · zor 2/0.8) | K6 |
| 2 | `apps/games/src/ezberci/model/words.ts#openBudget` | YENİ saf fonksiyon — tavan = L − k | K6/K12, FR-1.8 |
| 3 | `apps/games/src/ezberci/model/words.ts#pickCandidatesFrom` · `#pickCandidates` · `#CANDIDATE_COUNT` | YENİ — hedef + 3 çeldirici, aynı uzunluk, ≥1 ortak harf tercihli, uzunluk-only fallback, `LEVEL_DATA_EMPTY` | K7/K14, FR-1.1 |
| 4 | `apps/games/src/ezberci/model/fog.ts#openTile` | Değişmedi (süpürme adımları + supap da aynı FIFO yolunu çağırıyor) | K1 |
| 5 | `apps/games/src/ezberci/model/scoring.ts#wordGain` · `#WRONG_LOCK_PENALTY` | YENİ — kazanç = max(0, taban − 20×yanlış); `wordScore` dokunulmadı | K4/K13, FR-1.4 |
| 6 | `apps/games/src/ezberci/model/hints.ts#hintAvailable` · `#HintContext` | `sweeping` alanı — süpürmede 3 ipucu da kapalı | K11/K15, FR-4.3 |
| 7 | `apps/games/src/ezberci/model/api-types.ts#EzberSnapshot` | +`sweeping`/`sweepsUsed`/`openCap`/`candidates`; −`flash` | K1/K11/K12/K14/K15 |
| 8 | `apps/games/src/ezberci/model/api-types.ts#EzberApi` | +`show()`/`selectWord(index)`; −`clearFlash()` | K1/K2 |
| 9 | `apps/games/src/ezberci/index.ts#show` · `#startSweep` · `#sweepStep` · `#finishSweep` | YENİ süpürme motoru — `openTile` adım adımı kaydırır, bitişte `open=[]`; Fırtına `advanceId` deseni yeniden kullanıldı | K1/K11, FR-1.7 |
| 10 | `apps/games/src/ezberci/index.ts#openTile` | +`sweeping` reddi, +bütçe tavanı +`budgetFull` uyarısı, açık yuva yok sayma | K11/K12, FR-1.8 |
| 11 | `apps/games/src/ezberci/index.ts#lock` · `#completeWord` · `#failWrong` | Kilit Karışık'ta kapalı; doğru → `wordGain`; yanlış → supap (bütçe/`opens` artmaz) | K3/K4/K13, FR-1.4 |
| 12 | `apps/games/src/ezberci/index.ts#selectWord` | YENİ — aday seçimi (doğru → ilerleme, yanlış → supap) | K2, FR-1.9 |
| 13 | `apps/games/src/ezberci/index.ts#requestHint` | `sis-kaldir` = ikinci süpürme; onay sonrası `sweeping` kontrolü | K15/K52, FR-4.1 |
| 14 | `apps/games/src/ezberci/index.ts#newLevel` · `#nextWord` | Aday listesi üretimi (seed'li) + `sweepsUsed`/`wordWrong` sıfırlama | K7/K14, FR-4.4 |
| 15 | `apps/games/src/ezberci/index.ts#stopTimers` | `sweepId` temizliği + yarım süpürmenin iptali (pause/newLevel/exit) | §6 Yaşam döngüsü |
| 16 | `apps/games/src/ezberci/ui/EzberciStage.tsx#EzberciStage` | Göster butonu + `Açma x/tavan` göstergesi, Karışık'ta aday paneli (`data-ezberci-candidate`), yuva/tepsi yalnız Sıralı+Fırtına, flash render/timer kaldırıldı | §3.2, FR-1.7/1.9 |
| 17 | `packages/shared/src/content/ui-strings.ts#EZBER_STRINGS` | +`show`/`budgetFull`/`pickWord` (TR/EN/RU); `wrongLock` metriği "bir harf açıldı" | T-23 |
| 18 | `apps/app/src/shared/lib/i18n.ts` (`mode.ezberci.sirali.desc`, `mode.ezberci.karisik.desc`) | Mod açıklamaları süpürme/seç mekaniğine göre güncellendi (3 dil) | §3.3 |
| 19 | `apps/games/e2e/ezberci.e2e.test.ts#solveLevel` (+ 4 yeni test) | Karışık adaya göre çöz; supap/bütçe/süpürme/seç senaryoları; `Snap`/`Bridge` R2 alanları | UC-3, FR-3.1–3.5 |
| 20 | `README.md` (Sürüm + Değişiklik notu) | 0.16 → 0.17, R2 mekaniği changelog | AGENTS convention |
| 21 | `docs/FAZ-EZBERCI-ENTEGRASYONU-SPEC.md` | Revize K1–K7 + yeni K11–K15, UC-1/3/4 revizyonu, SC-5, T-18–T-25 | Aşama 1–2 |
| 22 | `apps/games/src/ezberci/model/fog.ts#lockedTiles` | YENİ saf fonksiyon — bütçe bitince kapalı ∧ indeks > m yuvalar (K16) | K16/FR-1.10 |
| 23 | `apps/games/src/ezberci/model/fog.test.ts` | +`lockedTiles` 3 test (bütçe var / bitti / 0..m muaf) | AK-1.10 |
| 24 | `apps/games/src/ezberci/model/api-types.ts#EzberSnapshot` | +`locked: number[]` | K16 |
| 25 | `apps/games/src/ezberci/index.ts#getSnapshot` | `locked` — Fırtına/sweeping/faz dışı → [] | K16 |
| 26 | `apps/games/src/ezberci/ui/EzberciStage.tsx#EzberciStage` | Kilitli yuva: padlock (`GameIcon name="lock"`) + soluk stil + `data-ezberci-locked`; tükenen bütçe chip'i kırmızı | K16/FR-1.10 |
| 27 | `apps/games/e2e/ezberci.e2e.test.ts` | +`#görsel netlik...` (Zor, bütçe bitişi, kilit sayısı + SVG) | AK-1.10 |
| 28 | `README.md` | R2.1 görsel netlik changelog cümlesi (Sürüm 0.17 içinde) | AGENTS convention |
| 29 | `apps/games/src/ezberci/model/api-types.ts#EzberSnapshot` | +`showAvailable: boolean` (D4) | K1/K11 |
| 30 | `apps/games/src/ezberci/index.ts#showAvailable` · `#show` | Göster kuralı tek kaynak getter; `show()` ve snapshot aynı kaynaktan | D4 |
| 31 | `apps/games/src/ezberci/index.ts#requestHint` | Onay öncesi `wordIndex` yakalanır; `wordIndex`/faz/`sweeping` değiştiyse ipucu uygulanmaz (`shortcut:` refund notu) | D7 |
| 32 | `apps/games/src/ezberci/ui/EzberciStage.tsx#EzberciStage` | `canShow` yerel kuralı kaldırıldı → `snapshot.showAvailable` | D4 |
| 33 | `apps/games/tsconfig.json#include` + `apps/games/e2e/desen-carki.e2e.test.ts#Snap` | `e2e` typecheck kapsamına alındı; `Snap.shapes` eksikliği giderildi (3 tip hatası) | D10/G9 |
| 34 | `apps/games/e2e/ezberci.e2e.test.ts` | +`showAvailable` assertion'ları (süpürme/Fırtına), +`clearSlot` assertion'ı (G11), `Snap.showAvailable` | D4/G11 |

### A.2 Test Kanıtları

| Kapsam | Komut | Sonuç |
| :------- | :------ | :------ |
| Ezberci model (unit) | `bun test apps/games/src/ezberci` | **41/41** (5 dosya: words · fog · scoring · hints · word-list) |
| Hub ilerleme (unit) | `bun test apps/app/src/pages/ezberci-hub` | **5/5** |
| Kapı (gate) | `bun run check` | **7/7 nx task başarılı** — contracts 7/7 + "temiz", lint (purity 94 dosya), typecheck, test |
| E2E (gerçek UI + bridge) | `bun run dev` + `DD_E2E=1 bun test e2e/ezberci.e2e.test.ts` (`apps/games`) | **22/22** (213 assertion; R2.1+R2.2 dahil) — 9 kombinasyon, supap+−20, bütçe, görsel kilit, süpürme+girdi kilidi, karışık seç, eksik cevap, sürükle-bırak+geri alma, `showAvailable`, EN, 3 ipucu, Fırtına, 360×640 |
| Kapsam (coverage) | — | koşularak alınmadı (kapıda coverage hedefi yok) → §B.2 G10 |

### A.3 Kabul Kriteri Kanıtları

| Kod | Kriter (SPEC özeti) | Kanıt (test/dosya) | Durum |
| :---- | :-------------------- | :------------------- | :------ |
| AK-1.1 | 5 kelime + 4 aday kuralları + determinizm | `words.test.ts#Ezberci kelime üretimi — AK-1.1` · `#aday üretimi — AK-1.1 / K7 / K14` (3 kademe × 100 seed, fallback, hata) | 🟢 |
| AK-1.2 | FIFO m penceresi | `fog.test.ts#openTile — FIFO pencere` | 🟢 |
| AK-1.3 | Yerleştir/geri al | e2e `#sürükle-bırak...` (`answer[0]=letter` → yuvaya dokun → `null`; G11 kapandı) · `#eksik cevap kilitlemez`; kanıt sütunu `e2e` (D6) | 🟢 |
| AK-1.4 | Yanlış kilit → supap + −20 | `scoring.test.ts#wordGain — yanlış kilit cezası` + e2e `#yanlış kilit: ilk kapalı kutu açılır...` (`opens=0`, `open∋0`, `lastGain=110`) | 🟢 |
| AK-1.5 | Zafer + skor + coin | e2e 9 kombinasyon (`coins before+1`) + `progress.test.ts` | 🟢 |
| AK-1.6 | Fırtına pencere + süre | e2e `#fırtına: süre azalır, pencere otomatik kayar` — **süre 0 / gameover + coinsiz yol test edilmedi** (G1) | 🟡 |
| AK-1.7 | Süpürme + girdi kilidi | e2e `#süpürme: Göster → pencere kayar, sis çöker, girdi kilitli` (`sweeping`, `open=[]`, `sweepsUsed=1`, 2. Göster reddi); kanıt sütunu `e2e` (D6) | 🟢 |
| AK-1.8 | Bütçe tavanı + supap muafiyeti | `words.test.ts#açma bütçesi — K6/K12` (`openBudget < L`) + e2e `#bütçe: tavan dolunca açma reddedilir` | 🟢 |
| AK-1.9 | Karışık seç akışı | `words.test.ts#aday üretimi...` + e2e `#karışık seç: yanlış aday supap, doğru aday ilerler` (slot/tepsi yokluğu dahil) | 🟢 |
| AK-1.10 | Kilitli yuva görsel durumu (K16) | `fog.test.ts#lockedTiles — K16` (3 test) + e2e `#görsel netlik: bütçe bitince supabın ulaşamadığı kapalı yuvalar kilitli görünür (K16)` (`locked` listesi, `[data-ezberci-locked]` sayısı, SVG varlığı) | 🟢 |
| AK-2.1 / AK-2.2 | Kilit zinciri + checkpoint | `apps/app/src/pages/ezberci-hub/lib/progress.test.ts` (5/5) | 🟢 |
| AK-3.1 – 3.5 | E2E matrisi | `apps/games/e2e/ezberci.e2e.test.ts` 22/22 | 🟢 |
| AK-4.1 – 4.3 | İpucu ekonomisi (R2 semantiği) | e2e `#ipucu/gözetle...` · `#ipucu/sis: sis-kaldir = ikinci süpürme...` (coin 10→8, `sweepsUsed=2`, süpürmede ret) · `#ipucu/süre...` + `hints.test.ts#hintAvailable...` (`sweeping` satırı) | 🟢 |
| SC-1 / SC-3 / SC-4 | Üretim · kapı · e2e | A.2 satırları | 🟢 |
| SC-2 | 360×640 kullanılabilirlik | e2e yalnız **Sıralı** kombinasyonu; Karışık aday paneli dar ekranda test edilmedi | 🟡 |
| SC-5 | Kopyalama kapalı (`openCap < L` + girdi kilidi) | `words.test.ts#açma bütçesi` + e2e 9 kombinasyon (`start.openCap < wordLength`) + süpürme testi | 🟢 |

### A.4 Sapmalar

> Hiçbiri koda uygulanmadı. "SPEC Revizyon Önerisi" = plan tab'ında karar bekliyor.

| # | Sapma (kod → açıklama) | Etki | Karar önerisi |
| :-- | :---------------------- | :--- | :------------- |
| D1 | `model/words.ts` → SPEC §3.1 `EZBER_TIERS` diyordu; koda bu export hiç yok (tek kaynak `TIER_RULES`). R1'den kalan belge hatası. | Düşük — doküman kirliliği | **UYGULANDI (SPEC, 2026-12-22):** §3.1'den `EZBER_TIERS` silindi (kod doğruydu). KAPANDI. |
| D2 | `index.ts#show` → Fırtına'da sessiz no-op + UI'da buton yok; SPEC'te GWT (AK-1.7 "Sıralı/Karışık") mod koşulunu taşıyordu ama K1/FR-1.7 taşımıyordu → belge içi tutarsızlık. | Düşük — davranış mantıklı, sözleşme metni eksik | **UYGULANDI (SPEC, 2026-12-22):** K1 ve FR-1.7'ye "yalnız Sıralı/Karışık; Fırtına'da Göster yok" koşulu eklendi. KAPANDI. |
| D3 | `index.ts#openTile` → açma bütçesi **Fırtına'da da** geçerli (ortak yol). Planda "Fırtına değişmez" denmişti; SPEC FR-1.8 mod-agnostik olduğu için kod SPEC'e uygun. | Orta — Fırtına'da manuel kontrol L−2 ile sınırlı (otomatik pencere bunu telafi ediyor) | Playtest'e bırak (A5) ya SPEC'e "Fırtına'da bütçe otomatik pencereyi de kapsar" notu. |
| D4 | `ui/EzberciStage.tsx#EzberciStage` → `canShow`, `sweepsUsed < 1` kuralını UI'da yeniden kuruyordu (§4.3 "UI kuralı tekrar etmez" ilkesinin gri alanı). | Düşük — bugün tutarlı, ileride iki kaynak riski | **UYGULANDI (2026-12-22):** `EzberSnapshot.showAvailable` eklendi; kural tek yerde (`index.ts#showAvailable`), `show()` ve UI aynı alanı okur. e2e `showAvailable` assertion'ları (süpürme/Fırtına). KAPANDI. |
| D5 | SPEC §5.1 edge "Havuzda yeterli kelime yok → `LEVEL_DATA_EMPTY` (test kapsar)" diyordu → test yalnız **aday** tarafında var (`words.test.ts#havuz yetersizse...`); `pickLevelWords` boş havuz yolu test edilmedi. | Düşük — üretime TR/EN/RU'da havuz yeterli | **UYGULANDI (SPEC, 2026-12-22):** edge satırı "aday havuzu unit testte; kelime havuzu test kapsamı dışı → G2" olarak düzeltildi. Test boşluğu G2'de açık. |
| D6 | AK-1.3/1.7 kanıt sütunu "unit" istiyordu; repoda **modül-level unit harness yok** (desen: akış e2e'de — T-13 notu). | Düşük — davranış e2e ile kanıtlı | **UYGULANDI (SPEC, 2026-12-22):** AK-1.3 ve AK-1.7 kanıt sütunu `e2e` yapıldı. Düzeltme sırasında çıkan `clearSlot` boşluğu (G11) 2026-12-22'de kapatıldı → AK-1.3 🟢. |
| D7 | `index.ts#requestHint` → coin onayı `await` edilirken kelime değişirse `sis-kaldir` **yeni** kelimeyi süpürür, `harf-goster` armed'ı yeni kelimeye taşınırdı. | Düşük — yarış penceresi dar, coin zaten düşmüş | **UYGULANDI (2026-12-22):** onay öncesi `wordIndex` yakalanır; `wordIndex`/faz/`sweeping` değiştiyse ipucu uygulanmaz. Bilinen sınır: gecikmeli host'ta coin iadesi yok (`shortcut:` kodu içinde). Test: yarış penceresi e2e'de tetiklenemiyor (senkron host) — kabul (G5). |
| D8 | `index.ts#startSweep` → `peekArmed` süpürmede sıfırlanmıyor: satın alınan gözetleme süpürme sonrası hâlâ hedef bekliyor (SPEC edge tablosunda tanımsızdı). | Çok düşük — kayıp yok, davranış açıklanmamış | **UYGULANDI (SPEC, 2026-12-22):** edge satırı eklendi ("Gözetle armed iken süpürme başlarsa…"). Testi hâlâ yok (G8). |
| D9 | **DÜZELTME (2026-12-22, ikinci geçiş):** İlk "Kolay'da yanlış kilitle her harfi görme kârlı" iddiası **hatalıydı**. Gerçek davranış: `index.ts#failWrong` → "ilk kapalı kutu" = `closedTiles(open, L)[0]`, `0..m` içinde en fazla `m` yuva açık olabildiğinden `firstClosed ≤ m` **her zaman**. Supap yalnız `0..m` indekslerini döndürür; `L > m+1` kelimelerde yüksek yuvalar yanlış kilitle **asla** açılmaz (kolay L=5 → 4; orta L=5 → 3,4 · L=6 → 3,4,5; zor L=6 → 2..5 · L=8 → 2..7). | **Kabul edildi (developer kararı, 2026-12-22) — tasarım gereği:** Bütçeyi yanlış yerde harcamak / harfi hatırlayamamak oyuncu hatasıdır; sert kilit yoktur (yanlış kilit serbest, Yeniden her zaman var, coin varsa ipucu var) — TetroVizyon'daki "sığmayan boşluk" emsalinin aynısı: takılan oyuncu çıkıp yeniden başlar. | **KAPANDI.** SPEC netliği eklendi: K16/FR-1.10/AK-1.10 + edge "Supap erişim sınırı" + görsel kilit (padlock) uygulandı (R2.1). |
| D10 | `apps/games/tsconfig.json#include` → `e2e` dizini typecheck dışındaydı; `Snap`/`Bridge` alanları elle güncelleniyor, tip kayması kapıya takılmıyordu. | Düşük — tip kayması sessiz kalabilir | **UYGULANDI (2026-12-22):** `include`'a `e2e` eklendi; `desen-carki.e2e.test.ts#Snap`'te eksik `shapes` alanı giderildi (3 tip hatası); `tsc --noEmit` temiz. KAPANDI (G9). |
| K16/FR-1.10 | **UYGULANDI (R2.1, 2026-12-22):** Netlik görsel olarak eklendi — bütçe bitince supabın ulaşamadığı kapalı yuvalar padlock ikonu + soluk stil (`data-ezberci-locked`), bütçe chip'i tükenince kırmızı; ek metin yok. `fog.test.ts#lockedTiles` (3 test) + e2e `#görsel netlik...`. | Düşük — görsel | **KAPANDI.** Ayrıntı: `fog.ts#lockedTiles`, `api-types.ts#EzberSnapshot.locked`, `EzberciStage.tsx#EzberciStage`. |

### A.5 Gözle Kontrol Maddeleri

- [x] `model/` purity: `check-purity` 94 dosya temiz; `model/` → yalnız relative + `@bulmacanya/shared`.
- [x] Rastgelelik: `model/*` içinde `Math.random` yok; yalnız `index.ts#EzberciModule` constructor seed varsayılanı.
- [x] Eski `flash`/`clearFlash` izi `apps/**/src` ve `packages/shared/src`de kalmadı (`snap` alanı ve UI dalı silindi).
- [x] UI kuralı modülden okuyor: `openCap`/`opens`/`sweeping`/`candidates`/`hintAvailable` snapshot'tan (tek istisna D4).
- [x] Aday üretimi anagram-sınıfı-1 havuzundan (`pickCandidates` → aynı kaynak) → kilit adil.
- [x] 3 dil metinler eksiksiz: `show`/`budgetFull`/`pickWord`/`wrongLock` TR-EN-RU; hub mod açıklamaları 3 dil.
- [x] `bun run check` 7/7 — review öncesinde gate temiz (kapı koşulu).
- [ ] **GÖZLE (developer, cihaz/tarayıcı):** süpürme temposu (1.2/1.0/0.8 sn — özellikle m=1 Zor'da okunabilirlik), Zor kademe L=8'de board'un 360 px'e sığması, Karışık aday panelinin dar ekranda taşması (SC-2/G4), "Açma 3/4" göstergesinin anlamlılığı, `budgetFull` uyarısının oyuncuya ne yapacağını söylediği, ipucu popover "Sis Kalktı" metninin ikinci süpürmeyi anlattığı.
- [ ] **OYUN HİSSİ (en kritik):** R2'nin asıl iddiası — "yazmadan/seçmeden önce hatırlama zorunlu" — yalnız e2e ile doğrulanabilir; mekanik eğlencesi playtest gerektirir (A5).

### A.6 Genel Durum Özeti

Revizyon 2 (süpürme + açma bütçesi + emniyet supabı + Karışık'ta seç) SPEC'e uygun biçimde build edilmiş ve kanıtlı: kapı 7/7, ezberci unit **41/41**, hub 5/5, e2e **22/22** — 9 mod×kademe zaferi, süpürme akışı, girdi kilidi, bütçe reddi, yanlış kilit/seçim supabı ve −20 kazancı, ikinci süpürme olarak sis ipucu, 360×640 düzeni ve **R2.1 görsel kilit (K16: bütçe bitince supabın ulaşamadığı kapalı yuvalar padlock ikonuyla)** gerçek UI üzerinden doğrulandı. Kopyalama döngüsü kapandı: her kademede `openCap < L` (SC-5) ve süpürme sırasında girdi kilitli. Kalan iş **kod hatası değil, kanıt/tasarım/tuning boşluğu**: 10 sapma (D1–D10) bildirildi. **D1/D2/D4/D5/D6/D7/D8/D10 için SPEC/kod düzeltmeleri uygulandı (2026-12-22)** — `EZBER_TIERS` hayaleti silindi, K1/FR-1.7 mod koşulu, `LEVEL_DATA_EMPTY` edge netleşti, AK-1.3/1.7 kanıt sütunu `e2e`, `peekArmed` edge satırı, `showAvailable` snapshot alanı (UI kuralı tek kaynakta), `requestHint` `wordIndex` guard'ı, `e2e` typecheck kapsamı; **D9 developer kararıyla kabul edildi + K16/FR-1.10 görsel netlik uygulandı**; **D3** playtest kararı bekliyor. §B.2'de 11 boşluktan G9 (e2e typecheck) ve G11 (`clearSlot` testi) kapatıldı; açık: G1 (Fırtına gameover yolu), G2 (kelime havuzu EMPTY testi), G3 (pause/süpürme), G4 (Karışık 360×640), G5 (hint race testi), G6 (EN/RU aday), G7 (supap rotasyonu testi + tuning), G8 (peekArmed+sweep testi), G10 (coverage). **Statü: 🟢 Doğrulanmış** (koşullu — §A.4/§B.2 developer kararına bağlı). **review_date: 2026-12-22**

## B. TEST KAPSAMI (§B)

### B.1 Kapsam Matrisi (durum → koşul → beklenen → test ref)

| Durum | Koşul | Beklenen (THEN) | Test ref'i |
| :------ | :------ | :---------------- | :----------- |
| Idle → Initialized | `init` + bölüm üretimi | 5 farklı kelime, L kademede, anagram sınıfı 1, board deterministik | `words.test.ts#Ezberci kelime üretimi — AK-1.1`; e2e `#...5 kelime → zafer + coin` |
| Initialized (Karışık) | aday üretimi | 4 aday, hedef dahil, aynı uzunluk, ≥1 ortak harf, deterministik | `words.test.ts#aday üretimi — AK-1.1 / K7 / K14`; e2e `#karışık seç...` |
| Running — Süpürme | `show()` ilk çağrı | `sweeping=true`, pencere adım adım kayar, bitişte `open=[]`, `sweepsUsed=1` | e2e `#süpürme: Göster → pencere kayar, sis çöker, girdi kilitli` |
| Running — Süpürme kilidi | süpürme sırasında `placeLetter`/`openTile`/`lock`/`selectWord`/`peekTile` | tümü yok sayılır; sayaçlar değişmez | e2e `#süpürme...` (yazma+açma reddi); `index.ts#show` (2. Göster reddi) |
| Running — İkinci süpürme | `sis-kaldir` (2 coin) | `sweepsUsed=2`, coin düşer, kelime başına 1 limit | e2e `#ipucu/sis: sis-kaldir = ikinci süpürme...` |
| Running — Açma | `openTile` kapalı yuva | FIFO m, `opens+1`, bütçe düşer | `fog.test.ts#openTile — FIFO pencere` |
| Running — Bütçe bitti | `opens == openCap` iken `openTile` | red + `budgetFull` uyarısı, `opens` sabit | e2e `#bütçe: tavan dolunca açma reddedilir (K12)`; `words.test.ts#açma bütçesi` |
| Running — Açık yuva | zaten açık `openTile` | no-op, bütçe yakmaz | `index.ts#openTile` (K12 dalı — e2e'de dolaylı) |
| Running — Görsel kilit (K16) | bütçe bitti, kapalı ∧ indeks > m | `locked` listesi; padlock SVG + `data-ezberci-locked`; bütçe var / sweeping / Fırtına → `[]` | `fog.test.ts#lockedTiles — K16`; e2e `#görsel netlik: bütçe bitince...` |
| Kelime — doğru kilit | cevap = hedef | `wordGain` eklenir, sonraki kelime, `open=[]` | e2e 9 kombinasyon; `scoring.test.ts#wordScore` |
| Kelime — yanlış kilit | cevap ≠ hedef | ilk kapalı kutu açılır (test edilen: indeks 0; D9: supap yalnız 0..m'e ulaşır), `opens`/bütçe artmaz, `wrongLocks+1`, kazanç −20 | e2e `#yanlış kilit: ilk kapalı kutu açılır...` (`lastGain=110`) |
| Kelime — yanlış seçim | aday ≠ hedef | aynı supap; kelime geçmez, tekrar seçilebilir | e2e `#karışık seç...` |
| Kelime — eksik cevap | `lock()` boşlukla | uyarı, ceza yok, buton devre dışı | e2e `#eksik cevap kilitlemez` |
| Kelime — yuvadan geri alma | `clearSlot` | yuva boşalır | e2e `#sürükle-bırak...` (yuvaya dokun → `answer[0]=null`) |
| Kelime — giriş deseni | Sıralı/Fırtına yuva+tepsi, Karışık aday | Karışık'ta slot/tepsi DOM'da yok | e2e `#sürükle-bırak...` · `#karışık seç...` |
| Yeni kelime | `nextWord` | bütçe/`sweepsUsed`/`wordWrong`/peek/sis bayrakları sıfır | `index.ts#nextWord` (e2e 9 kombinasyonda dolaylı) |
| Victory | 5. doğru kilit | `phase=victory`, skor > 0, `saveRequested` coin 1 | e2e 9 kombinasyon + `progress.test.ts` |
| Fırtına — pencere/süre | 2.5 sn adım + tick | `open` değişir, `timeLeft` azalır | e2e `#fırtına: süre azalır, pencere otomatik kayar` |
| Fırtına — süre 0 | `timeLeft=0` | `phase=gameover`, skor korunur, **coin yok** | **KAPSANMIYOR** (G1) |
| Pause/Resume | süpürme ortasında `pause()` | süpürme iptal, `sweeping=false`, sis kapanır | **KAPSANMIYOR** (G3) |
| İpucu — gözetle | coin var / yok | armed → `peekIndex`, `opens` değişmez; yetersiz coin → false + durum dokunulmaz | e2e `#ipucu/gözetle...`; `hints.test.ts` |
| İpucu — süre ekle | yalnız Fırtına + playing | `timeLeft +15` | e2e `#ipucu/süre: Fırtına'da +15 sn` |
| İpucu — kullanılabilirlik | `sweeping` / sisUsed / faz / mod | matris: 3 ipucu × bağlam | `hints.test.ts#hintAvailable: playing + kapalı yuva + sis limiti + yalnız Fırtına süre` (yeni `sweeping` satırı) |
| Hub — kilit/checkpoint | ilerleme yok / checkpoint | yalnız Kolay açık; devam noktası doğru | `progress.test.ts` (5/5) |
| Layout — 360×640 | Sıralı/Zor | board + yuva + tepsi görünür, tepsi yuvanın altında | e2e `#360×640: board + yuvalar + tepsi görünür` |
| Layout — 360×640 | **Karışık** (aday paneli) / Göster+bütçe satırı | — | **KAPSANMIYOR** (G4) |
| Üretim — boş havuz | kelime < 5 | `LEVEL_DATA_EMPTY` | **KISMEN** — yalnız aday tarafı testli (G2/D5) |
| Dil | EN/RU içerik | EN kelimeler A-Z, zafer + coin | e2e `#EN içerik...`; `words.test.ts#dil parametresi` (RU üretim; RU/EN aday üretimi test edilmedi — G6) |

### B.2 KAPSANMAYAN Boşluklar

| # | Boşluk | Risk | İleri iş |
| :-- | :------- | :----- | :--------- |
| G1 | Fırtına süre 0 → `gameover` + coin YOK yolu (test 90 sn bekletir) | **Orta** — para/coin sözleşmesinin tek kanıtsız kolu | Süreyi enjekte edilebilir yap (`FIRTINA_TOTAL_SECONDS` opsiyonel) → kısa e2e/unit; veya `timeLeft`'a doğrudan yazan test hook'u |
| G2 | `pickLevelWords` boş havuz → `LEVEL_DATA_EMPTY` testi yok (yalnız aday yolu testli) | Düşük | `words.test.ts`'e sahte dil/havuz senaryosu (D5 ile birlikte) |
| G3 | `pause()`/`resume()` — yarım süpürme iptali ve Fırtına zamanlayıcı devri | Düşük | Hub/uyku akışında e2e ya `index.ts#stopTimers` için unit harness (D6 ile bağlantılı) |
| G4 | 360×640'ta Karışık aday paneli + Göster/bütçe satırı düzeni (SC-2 yarım) | **Orta** — R2'nin yeni UI yüzü dar ekranda denenmedi | e2e'ye `Karışık/Zor` layout testi (aday butonları viewport içinde) |
| G5 | `requestHint` onay yarışması: `wordIndex` guard'ı eklendi (D7, 2026-12-22) ama yarış penceresi gerçek UI'da tetiklenemiyor (senkron `coinHintHost`) → otomatik testi yok; gecikmeli host'ta coin iadesi yok | Düşük | Async/gecikmeli host gelince refund + test |
| G6 | EN/RU için `pickCandidates` doğrulanmadı (TR 3 kademe testli) | Düşük | `words.test.ts#dil parametresi`ne aday satırı ekle |
| G7 | (a) Supap erişimi sınırı (`firstClosed ≤ m`, D9) **bilinçli tasarım olarak kabul edildi** — R2.1'de görsel kilit (K16) eklendi ve `lockedTiles` 3 unit + 1 e2e ile test edildi; supap rotasyonunun kendisi (yanlış kilit sonrası `open` kayması) ayrıca test edilmedi; (b) tempo/tuning: süpürme adımları, `openSlack`, −20 cezası playtest görmedi (D3/A5) | Düşük (a — kabul edilmiş tasarım) / **Orta** (b — oyun hissi iddiası) | (a) İstenirse tek assertion'lık rotation testi; (b) Playtest + README "başlangıç değeri" kuralıyla tuning |
| G8 | `peekArmed` + süpürme davranışı SPEC edge'ye yazıldı (D8, 2026-12-22) ama test yok | Çok düşük | Tek assertion (gözetle → süpür → süpürmede peekTile ret → sonra peek çalışır) |
| G9 | `apps/games/e2e` typecheck kapsamı dışında — **KAPANDI (D10, 2026-12-22):** `tsconfig include`'a `e2e` eklendi, `desen-carki` `Snap.shapes` düzeltildi, `tsc --noEmit` temiz | — | KAPANDI |
| G10 | Coverage ölçümü alınmadı (dal bazlı: bütçe/`failWrong` dallarının gerçek yüzdesi bilinmiyor) | Düşük | Kapanışta `bun test --coverage` koş |
| G11 | `clearSlot` (cevaptan harf geri alma) hiçbir testte çağrılmıyordu — **KAPANDI (2026-12-22):** e2e `#sürükle-bırak...` içine "yuvaya dokun → boşalır" assertion'ı eklendi; AK-1.3 🟢 | — | KAPANDI |

**review_date:** 2026-12-22
