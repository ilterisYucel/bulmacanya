---
status: active
space: games
tags: [oyun, denklem-kurdu, hesaplama, kelime, gunluk, orta-profil, spec]
review_date: 2026-12-24
---

# DENKLEM-KURDU — SPEC

> **İş akışı aşaması:** 1/5 — SPEC (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** ✅ Approved (2026-12-24) + **Revizyon K14** + **Revizyon K15** + **Revizyon K16 (Günlük Kolay desen takvimi: 8 sol · 8 sağ · 8 ikisi birden — ardışık aynı desen yok; kırık aralığı 1–2 / 2–3 / 3–4; çözüm kombinasyonları dengeli + benzersiz çözüm — 2026-12-24 onaylı — yürürlükteki tasarım)** — geliştirme sürüyor.
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [DESIGN-LANGUAGE](DESIGN-LANGUAGE.md), [SKILL-SISTEMI-SPEC](SKILL-SISTEMI-SPEC.md), [TAS-USTASI-SPEC](TAS-USTASI-SPEC.md), [DENKILIT-SPEC](DENKILIT-SPEC.md), [README §2 / §4 / §7](../README.md), [AGENTS-GAMES.md](../AGENTS-GAMES.md)
> **Karar tarihi:** 2026-12-24 (plan görüşmesi: 3 mod — Kelime Avı / İşlem Serisi / Günlük Denklem; Kelime Avı 3 yanlış = kayıp + ipucu doğru seçeneği vurgular; Günlük = Shapetris K36 saatlik seri deseni + aynı hub seçim arayüzü; kurt ikonu onaylandı).

## 0.1 REVİZYON K14 — MATEMATİK ÖNCELİĞİ + ÇARPMA/BÖLME + PARANTEZ (2026-12-24)

> DenklemKurdu **orta/üst profil** kimliğine yükselir: işaret seti kademeyle genişler, ifadeler **matematik önceliğiyle** değerlendirilir, Günlük Zor'da sabit parantez şekli gelir. **Modulus (%) hariçtir** (kafa karıştırıcı, edge case'leri çok). Skills değişmez (hesaplama 1.0 + zeka 0.6 + kelime 0.3).

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K14.1 | **Kademeli işaret havuzu:** Kelime Avı — Kolay `+ −` · Orta `+ − ×` · Zor `+ − × ÷` (2 işaret, ≥1 `×/÷`). İşlem Serisi — Kolay `+ −` · Orta `+ − ×` (≥1 `×`) · Zor `+ − × ÷` (≥1 `÷`). Günlük — Kolay 1 işaret `+ −` · Orta 2 işaret `+ − ×` (≥1 `×`) · Zor 3 işaret `+ − × ÷` (≥1 `×/÷`) + **sabit parantez şekli** (`(a ± b) × c ± d`, tohumla ~%50) | `KELIME_RULES/SERISI_RULES/GUNLUK_RULES.opPool`, `parenChance` |
| K14.2 | **Değerlendirme — matematik önceliği:** `× ÷` önce, `+ −` sonra; aynı öncelikte soldan sağa. Parantez anlamlıdır (ilk iki terim tek parça). İşlem Serisi merdiveninde her satır tek işaret olduğundan öncelik etkisizdir (yapı zaten parantezli) | `model/expr.ts#evalExpr`, `evalParen` |
| K14.3 | **Bölme — tam bölme şartı:** `÷` yalnız tam bölünüyorsa seçilebilir. İşaret çevrimi kademe havuzunda ilerler (`+ → − → × → ÷ → +`; Kolay'da `+ ↔ −`); geçersiz `÷` **otomatik atlanır** (yine 1 tık, `skippedDiv` bilgisi). Önceki bir işaret değişince sonraki `÷` geçersiz kalabilir → sonuç `?` (kırmızı kesikli) gösterilir; oyun canlıdır, oyuncu düzeltebilir | `tapOp`, `applyOp` (null), `.is-invalid` |
| K14.4 | **Par/BFS:** durum uzayı 4^k (k ≤ 5 → ≤ 1024); `par` = BFS ile kesin en az dokunuş (yönlü çevrim + atlama kuralıyla birebir); bütçe `par + pay` (4/2/1); ipucu = en kısa yoldaki ilk dokunulacak işaret; çıkmaz = kalan tıkla BFS çözümü yok | `bfsSolve`, `serisiHintOp`, `deadEnd` |
| K14.5 | **Üretim:** Kelime Avı tek işaret tersine adaylar (×, ÷ dahil) / iki işaret `a (×|÷|±) b ± c`; Serisi tersine merdiven (× için bölünebilirlik, ÷ için çarpma); Günlük öncelikli ifade (son işaret ±) + parantez ailesi; tüm modlarda çözüm zinciri temiz bölmeli | `makeEquation`, `tryLadder`, `tryGunluk` |

**K14 GWT:**

1. **AK-14.1 — GIVEN** her kademe **WHEN** üretim yapılır **THEN** işaretler kademe havuzundan; Orta'da `×`, Zor'da `×/÷` görülür; Kolay'da `×/÷` yok.
2. **AK-14.2 — GIVEN** `2 + 3 × 4` **WHEN** değerlendirilir **THEN** 14; `12 ÷ 3 + 2` → 6; `7 ÷ 3` → geçersiz (null); `(5 + 2) × 3 − 4` → 17.
3. **AK-14.3 — GIVEN** `5 ▢ 3` (hedef 99) **WHEN** işarete üst üste dokunulur **THEN** `+ → − → × → +` (geçersiz `÷` atlanır, `skippedDiv=true`, 3 tık); `6 ▢ 3`te `÷` seçilebilir (2).
4. **AK-14.4 — GIVEN** 3 kademe × 20 tohum + 200×3 fuzz **WHEN** ipucu çevrimi izlenir **THEN** `par` tıkta zafer (3★); çıkmaz doğru raporlanır.
5. **AK-14.5 — GIVEN** Günlük Zor 24 saat **WHEN** üretilir **THEN** hem parantezli hem düz ifade gelir; parantezli DOM'da iki parantez görünür.

## 0.2 REVİZYON K15 — GÜNLÜK DENKLEM KADEME MERDİVENİ (2026-12-24)

> Günlük Kolay 1 işaretli (`a ± b`) olduğu için karar verme yoktu (tek `+ ↔ −` çevrimi). Kademe merdiveni bir basamak yukarı çekilir: **Kolay 2 işaret** (gerçek karar), Orta ve Zor ona göre genişler. Değerler başlangıç (A1).

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K15.1 | **Günlük `GUNLUK_RULES`:** Kolay **2 işaret** `+ −` (max 9, hedef 2–16, broken 2, minPar 2, pay 3) · Orta **3 işaret** `+ − ×` (max 12, hedef 2–24, broken 3, minPar 2, pay 2, `parenChance 0.5`) · Zor **4 işaret** `+ − × ÷` (max 15, hedef 3–30, broken 4, minPar 3, pay 1, `parenChance 0.5`). Kolay'da parantez yok | `model/tiers.ts#GUNLUK_RULES` |
| K15.2 | **Parantez şekli genelleşir (`k ≥ 3`):** `(t0 o0 t1) o1 t2 o2 t3 [o3 t4 …] = hedef` — `o0 ∈ {+,−}`, `o1 ∈ {×,÷}`, aradaki işaretler havuzdan, son işaret `+/−` (son terim tersine çözülür). DOM gösterimi mevcut parantez render'ıyla uyumlu (4 işarette de çalışır) | `model/serisi.ts#tryGunluk`, `DenklemKurduStage` |
| K15.3 | **Mobil sıkılaştırma:** `≤767px` ifade satırı gap/pad ve sayı/op butonları küçülür — Kolay (3 terim) 360px'te tek satıra sığar; Orta/Zor parantezli ifade iki satıra sarar | `denklem-kurdu.css` |

**K15 GWT:**

1. **AK-15.1 — GIVEN** Günlük Kolay 24 saat **WHEN** üretilir **THEN** 2 işaret `+ −`, `par ≥ 2`, `clickLimit = par + 3`, parantez yok (karar: 4 kombinasyon).
2. **AK-15.2 — GIVEN** Günlük Orta/Zor 24 saat **WHEN** üretilir **THEN** sırasıyla 3 ve 4 işaret; hem parantezli hem düz ifade gelir; ipucu çevrimi zaferle biter.
3. **AK-15.3 — GIVEN** 360px/390px mobil **WHEN** Kolay günlük açılır **THEN** ifade tek satır, taşma yok.

## 0.3 REVİZYON K16 — GÜNLÜK DENKLEM: DENGELİ DESEN TAKVİMİ + KIRIK ARALIĞI (2026-12-24)

> K15 Kolay'ında `broken = 2` + 2 sembollü havuz → başlangıç her zaman çözümün tam tersiydi; kör "ikisini de çevir" %100 kazanıyordu (300/300 ölçüldü), çözüm desenleri de çarpıktı (`++` %35, `−−` %4). K16 bunu bitirir: Kolay'da kırık deseni **günlük takvimden** dengeli gelir, kırık sayısı kademe aralığında değişir, çözüm desenleri eşitlenir ve Günlük'te çözüm benzersizliği şart koşulur. Havuzlar K15'teki gibi kalır (Kolay `+ −`; × ÷ eklenmedi — kullanıcı kararı).

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K16.1 | **Günlük Kolay desen takvimi:** 24 saat = **8 paket × (sol · sağ · ikisi birden)**; paket içi sıra karışık; ardışık iki yuva aynı desen olamaz ("ikisi birden" üst üste gelmez). Tarih tohumlu deterministik (`denklem-kurdu.kolay-pattern.<tarih>`), herkes aynı | `dailyKolayPatterns(date)`, `createGunluk` |
| K16.2 | **Kırık aralığı (kademe başına):** `minBroken..broken` rastgele — Kolay **1–2** · Orta **2–3** · Zor **3–4** (İşlem Serisi kampanyasında sabit aynen) | `SerisiRule.minBroken`, `buildSerisi` |
| K16.3 | **Çözüm kombinasyonu dengeleme:** `tryGunluk` işaret desenini havuzdan **eşit** seçer ve sabit tutar; yalnız hedef (karışık sırada tüm aralık) ve terimler yeniden örneklenir → 4 kombinasyon ≈ %25 (test bandı %15–35). **Günlük'te benzersiz çözüm şartı** (`solvedCount === 1`) | `tryGunluk`, `standardPatterns`, `parenPatterns`, `solvedCount` |
| K16.4 | **Sonuç:** Kolay'da `par` = desen boyu (sol/sağ → **1**, ikisi birden → **2**); 24 yuvada 16 tek-kırık + 8 çift-kırık; kör "ikisini de çevir" yalnız `both` yuvalarında (%33) tutar → gerçek karar. Bütçe `par+3` (Kolay 4–5 tık) | `buildSerisi` (`kolayPattern`), `par` |

**K16 GWT:**

1. **AK-16.1 — GIVEN** bir tarih **WHEN** `dailyKolayPatterns` çağrılır **THEN** 24 desen; 8 sol · 8 sağ · 8 ikisi birden; her 3'lü pakette birer tane; ardışık iki desen farklı; tarih değişince sıra değişir.
2. **AK-16.2 — GIVEN** 24 yuva **WHEN** Kolay bulmacaları üretilir **THEN** her yuvanın başlangıç↔çözüm farkı takvimdeki desene eşit; çözüm benzersiz; `par` = desen boyu (1 veya 2).
3. **AK-16.3 — GIVEN** 240 örnek **WHEN** çözüm kombinasyonları sayılır **THEN** `++`/`+−`/`−+`/`−−` her biri %15–35 bandında (≈ %25).
4. **AK-16.4 — GIVEN** Orta/Zor günlük **WHEN** üretilir **THEN** kırık sayısı sırasıyla 2–3 / 3–4 aralığından; `par ≥ minPar`; ipucu çevrimi zaferle biter.

## 1. Amaç ve Bağlam

**DenklemKurdu** (modül ID: `denklem-kurdu`) — **orta profil hesaplama oyunu**. Kurt maskotu denklemleri çözer: harflerin gizli olduğu kelimeyi denklemlerle açar (Kelime Avı), sonuç merdivenini `+/−` çevirerek hedefe ulaştırır (İşlem Serisi) ve saatlik günlük denklem serisini çözer (Günlük Denklem). Denkilit'ten ayrıdır (kadran/kilit yok), Denktaş'tan ayrıdır (matris/tablet yok). Amaç: tek cümlelik kural, süre baskısı olmadan `hesaplama` (ağırlıklı) + `zeka` + `kelime` becerilerini besleyen kısa oturumlar.

- **Tür:** Sıra tabanlı bulmaca / denklem çözme + gizli kelime
- **Hedef kitle:** 7–70 yaş; okuma bilen çocuktan yetişkine
- **Oturum:** 1–3 dk mod başına; Kelime Avı 1 kelime, İşlem Serisi 1 merdiven, Günlük 1 denklem
- **Kontroller:** Yalnız **dokunma** — seçenek butonu / işaret butonu; süre baskısı YOK
- **Ton:** Sıcak kâğıt-mürekkep atölyesi; kurt maskotu denklem tahtası başında
- **Skill bağlantısı:** katalogda `skills: [{ hesaplama: 1.0 }, { zeka: 0.6 }, { kelime: 0.3 }]` — `SKILL_REWARDS` dokunulmaz (ödül oyunu DEĞİL)
- **Denkilit ilişkisi:** ayrı oyun; mekanik çakışması yok (Denkilit kadran kilit, bu denklem/metin)

### 1.1 Kapsam

| Katman | Dahil | Hariç |
| :----- | :---- | :---- |
| Oyun modülü | 3 mod (`kelime-avi`, `islem-serisi`, `gunluk`) × 3 kademe, tersine deterministik üretim, BFS/min-flip çözücü, skor + yıldız, 3 yanlış hakkı (Kelime Avı), tıklama bütçesi + geri alma + çıkmaz uyarısı (Serisi/Günlük), ipucu (1 tür), moda özel mini ders | Çarpma/bölme, süreli mod, iki oyunculu, ses motoru, geri alma (Kelime Avı), leaderboard |
| UI | `GameScreen` kabuğu + DOM tahta (Kelime Avı / merdiven), `HintSheet`, `LevelEndModal`, `TutorialModal` | Pixi canvas, yeni PNG asset seti |
| Entegrasyon | `IGameModule` (`saveRequested`), lazy kayıt, Home kartı + hub (`denklem-kurdu-hub` — Shapetris K36 saatlik günlük seçim arayüzü), checkpoint/progress/tutorial, günlük ilerleme (`dailyProgress` + `bc.dev.dailyHour`), coin (`levelCoinReward` / `DAILY_COIN_REWARD`), `skillGains("denklem-kurdu", tier)` | Backend/sync, yeni ödül oyunu eşlemesi |
| Katalog/i18n | `GAME_CATALOG` girdisi + skills, yeni `wolf` ikonu, hub/mod/kademe metinleri TR/EN/RU | Oyun içi sahne metinleri yalnız TR (repo deseni) |

### 1.2 Nasıl Oynanır — Oynanış Rehberi

- **Kelime Avı (`kelime-avi`):** Gizli kelimenin her harfi bir denklemle kilitlidir. Üstte gizli kelime (açılan harfler görünür), altta denklem (`12 − 5 = ?`) ve sayı seçenekleri vardır. Doğru sayıyı seçince harf açılır (o harfin kodu = denklem sonucu: TR `A=1 … Z=29`). Yanlış seçim **hata hakkı**nı düşürür; **3 yanlışta kayıp**. Tüm harfler açılınca kelime tamamlanır.
- **İşlem Serisi (`islem-serisi`):** Sonuç merdiveni: `başlangıç ▢ adım = ara sonuç ▢ adım = … = HEDEF`. Eksik `+`/`−` işaretlerine dokunarak çevir (her çevirme 1 tık). İfade soldan sağa değerlendirilir; ara değerler negatif olabilir, hedef pozitiftir. Son sonuç HEDEF'e eşitlenince zafer. Tıklama bütçesi dolunca kayıp; geri alma 1 tık yakar; kalan tıkla çözüm yoksa **çıkmaz** uyarısı çıkar.
- **Günlük Denklem (`gunluk`):** TetroVizyon saatlik seri deseni — **günün her saati için 1 bölüm** (24 yuva), herkes aynı seriyi görür (tarih + saat + kademe tohumlu). O saate kadar olan yuvalar açıktır; zorluk kilidi: Orta için o gün 1 Kolay, Zor için 1 Orta çözülmüş olmalı. Tek denklem `a ▢ b [▢ c …] = HEDEF`; işaretleri çevirip hedefi tut. Coin + skill günde 1 kez (ilk çözümde) kredilenir.

İpucu: **İpucu** (1 coin) — Kelime Avı'nda doğru seçeneği vurgular (oyuncu yine kendi dokunur); Serisi/Günlük'te en kısa yoldaki ilk işareti vurgular. Adım başına 1 hak.

## 2. Kararlar (ZORUNLU — kullanıcı onaylı, tarihli)

| Kod | Karar | Sonuç |
| :--- | :---- | :---- |
| K1 | **Kimlik:** ad **DenklemKurdu**, modül ID `denklem-kurdu` (SözKilit `cilingir` / Denktaş `tas-ustasi` emsali); yeni el çizimi **`wolf`** ikonu (24×24); orta profil; ödül oyunu DEĞİL | `GAME_CATALOG`, `packages/ui/src/icons.ts` |
| K2 | **3 mod × 3 kademe:** `kelime-avi` (Kelime Avı) · `islem-serisi` (İşlem Serisi) · `gunluk` (Günlük Denklem); kademe kilidi Kolay→Orta→Zor (hub, `devLocksBypassed` bypass) | `KurduMode`, hub |
| K3 | **Kelime Avı:** gizli kelime (dil havuzu `wordsFor(lang)` — kademe havuzu), her harf için bir denklem; sonuç = harf kodu (`ALPHABETS[lang]` sırası, TR 29 / EN 26 / RU 33); çoktan seçmeli (3–4 sayı seçenek, biri doğru); doğru → harf açılır (+10), yanlış → hata hakkı −1 (`wrongs = 3`), 3 yanlış = kayıp; tüm harfler açılınca zafer (+20 kelime bonusu); yıldız: 0/1/2 yanlış = 3★/2★/1★; ipucu doğru seçeneği vurgular (`hintOption`) | `model/kelime.ts`, `KelimeBoard` |
| K4 | **İşlem Serisi:** sonuç merdiveni — `start` + `steps[]` (sabit değerler) + `ops[]` (`+`/`−`, çevrilebilir); stiller soldan sağa, ara değer negatif serbest, hedef pozitif; her çevirme 1 tık, geri alma 1 tık; `par` = en az çevirme (tüm 2^k maskeler üzerinden exact min Hamming); bütçe `par + pay` (4/2/1); çıkmaz = kalan tıkla çözüm yok (`deadEnd`); ipucu = en kısa yoldaki ilk işaret; yıldız par→3★, par+1→2★, par+2+→1★; zafer bonusu kalan tık × 5 | `model/serisi.ts` |
| K5 | **Günlük Denklem:** Shapetris K36 deseni — **24 saat yuvası (0..23)**, her yuva 1 bölüm; tohum = `dailySeed(tarih, saat, kademe)` (`seedFromString`), herkes aynı; yuva kilidi: `slot > readDailyHourLimit()` → kilitli (`bc.dev.dailyHour` override); günlük zorluk kilidi: Orta için o gün ≥1 Kolay, Zor için ≥1 Orta; **coin + skill günde 1 kez** (ilk çözümde, `DAILY_COIN_REWARD`); hub'da **aynı seçim arayüzü** (24'lü slot satırı ✓/kilit/saat, zorluk chipleri + sayaç, "Devam Et"/"Bugün tamam") | `model/gunluk.ts`, `checkpoint.ts`, `DenklemKurduHub` |
| K6 | **Kademe değerleri (başlangıç — A1):** `KELIME_RULES` (kolay 1 işaret/≤15/3 seçenek · orta 1 işaret/≤20/4 · zor 2 işaret/≤12/4; kelime havuz kademesi kolay/orta/zor) · `SERISI_RULES` (3/4/5 işaret; ≤9/12/15; hedef 2–12 / 2–24 / 3–30; broken 2/3/4; minPar 2/2/3; pay 4/2/1; orta+zor'da çözümde ≥1 `−`) · `GUNLUK_RULES` (1/2/3 işaret; ≤9/12/15; hedef 2–16 / 2–24 / 3–30; broken 1/2/3; minPar 1/2/2; pay 3/2/1; zor'da ≥1 `−`) | `model/tiers.ts` |
| K7 | **Üretim + determinizm:** Serisi/Günlük hedef ve çözüm işaretlerinden **tersine kurulum** (`start` 1..maxValue aralığına düşene dek yeniden dene), sonra `broken` işaret kırılır; `par` exact min; Kelime Avı kelimeyi havuzdan seçer, her harf için denklemi sonuçtan tersine kurar (`a` 1..maxValue), seçenekler karışık; tüm modlar tohumlu `mulberry32` ile deterministik; günlük tohumu tarih+saat+kademe | `model/kelime.ts`, `model/serisi.ts`, `model/gunluk.ts`, `model/rng.ts` |
| K8 | **Skor:** Kelime Avı doğru +10, kelime bonusu +20; Serisi/Günlük her çevirme +10, zafer bonusu kalan tık × 5; yıldızlar K3/K4 | `model/scoring.ts` |
| K9 | **İpucu:** tek tür `ipucu` (1 coin) — Kelime Avı: doğru seçenek indeksi `hintOption` vurgulanır (cevap otomatik verilmez); Serisi/Günlük: en kısa yoldaki ilk işaret `hintOp` vurgulanır; adım başına 1 hak (`hintUsedThisStep`); çözüm yoksa `hintAvailable=false` | `model/hints.ts`, `model/kelime.ts`, `model/serisi.ts` |
| K10 | **Kayıt:** `denklem-kurdu.checkpoint` + `denklem-kurdu.progress` (mod+kademe `levelsDone`) + `denklem-kurdu.tutorial.<mode>` + `denklem-kurdu.dailyProgress` (`{ date, solved: { kolay[], orta[], zor[] } }`, tarih değişince sıfırlanır); günlük çözümleri checkpoint'e yazılmaz; bozuk payload sessiz | `denklem-kurdu-hub/lib/progress.ts` |
| K11 | **Entegrasyon:** katalog `denklem-kurdu` → skills **hesaplama 1.0 + zeka 0.6 + kelime 0.3** (`SKILL_REWARDS` boş); `denklem-kurdu-hub` (3 mod kartı + kademe butonları, kilit zinciri, günlük slot arayüzü); moda özel ders `denklem-kurdu.tutorial.<mode>`; hub i18n TR/EN/RU, sahne TR; `language` ayarı Kelime Avı havuzunu seçer (`loadSettings().lang`) | katalog, hub, i18n, App |
| K12 | **Yaşam döngüsü:** `ModuleLifecycle`; girdi yalnız `playing` + ders kapalıyken; zafer/kayıp sonrası girdi reddedilir; `restart`: Kelime Avı/Serisi = yeni bölüm (yeni tohum), Günlük = aynı bulmaca sıfırlanır; `nextLevel`: levelNo+1 (Günlük'te yuva+1, açık saat sınırını aşarsa no-op); bilinmeyen mod/kademe `WRONG_STATE`; `exit` DOM/dinleyici temizliği | `index.ts` |
| K13 | **Test:** model birim + çözülebilirlik (20 tohum × 3 mod × 3 kademe) + fuzz (200×3) + hub progress birim + e2e (9 mod/kademe + kilit + ders + ipucu/coin + Kelime Avı kayıp + Serisi kayıp/Yeniden + günlük slot kilidi ve günlük coin) | testler, e2e |

### K6 — `TIER_RULES` (başlangıç değerleri)

| Mod | Kolay | Orta | Zor |
| :-- | :---- | :--- | :-- |
| `kelime-avi` | havuz `kolay` (3–4 harf), 1 işaret `a ± b = harf`, sayı 1–15, 3 seçenek, 3 yanlış | havuz `orta` (4–5 harf), 1 işaret, sayı 1–20, 4 seçenek, 3 yanlış | havuz `zor` (6–8 harf), 2 işaret `a ± b ± c = harf`, sayı 1–12, 4 seçenek, 3 yanlış |
| `islem-serisi` | 3 adım, 1–9, hedef 2–12, 2 kırık, minPar 2, pay 4 | 4 adım, 1–12, hedef 2–24, 3 kırık, minPar 2, pay 2, ≥1 `−` | 5 adım, 1–15, hedef 3–30, 4 kırık, minPar 3, pay 1, ≥1 `−` |
| `gunluk` | 1 işaret, 1–9, hedef 2–16, 1 kırık, minPar 1, pay 3 | 2 işaret, 1–12, hedef 2–24, 2 kırık, minPar 2, pay 2 | 3 işaret, 1–15, hedef 3–30, 3 kırık, minPar 2, pay 1, ≥1 `−` |

- **Değerlendirme:** tüm ifadeler soldan sağa, işaretli (`a − b` normal çıkarma; ara değer negatif serbest, hedef pozitif).
- **Harf kodu:** `ALPHABETS[lang]` dizisindeki 0-tabanlı indeks + 1.
- **Günlük tohumu:** `seedFromString("denklem-kurdu." + date + "." + hour + "." + tier)`.

## 3. Mimari

### 3.1 Oyun modülü (`apps/games/src/denklem-kurdu/`)

```
denklem-kurdu/
  index.ts               # DenklemKurduModule (ModuleLifecycle, KurduApi, __denklemkurdu köprüsü)
  model/                 # SAF — yalnız relative + @bulmacanya/shared (purity)
    types.ts             # KurduMode, KurduTier, snapshot'lar, KurduApi, checkpoint payload
    tiers.ts             # KELIME_RULES, SERISI_RULES, GUNLUK_RULES, KURDU_MODES, KURDU_TIERS, DAILY_SLOTS
    rng.ts               # mulberry32, seedFromString, randInt, shuffle, pickIndex
    scoring.ts           # MERGE_GAIN, WORD_BONUS, starsForClicks, clickBonus, starsForWrongs
    hints.ts             # HINT_COSTS, KurduHintType
    kelime.ts            # createKelime, answerKelime, kelimeHintOption, apply/clearKelimeHint, toKelimeSnapshot
    serisi.ts            # evalSerisi, createSerisi, flipSerisi, undoSerisi, serisiCanFinish, serisiHintOp, toSerisiSnapshot
    gunluk.ts            # dailyDate, dailySeed, createGunluk (Serisi motoru + GUNLUK_RULES)
    kelime.test.ts, serisi.test.ts, gunluk.test.ts, playability.test.ts
  ui/
    DenklemKurduStage.tsx # GameScreen + moda göre tahta + HintSheet/LevelEndModal/TutorialModal
    strings.ts            # sahne TR metinleri + moda özel TUTORIAL
    denklem-kurdu.css     # token tabanlı stiller
```

### 3.2 App entegrasyonu (`apps/app/src/pages/denklem-kurdu-hub/`)

```
denklem-kurdu-hub/
  index.ts               # DenklemKurduHub export
  lib/progress.ts        # checkpoint/progress/tutorial/dailyProgress + coin/skill (K10/K11)
  lib/progress.test.ts
  ui/DenklemKurduHub.tsx # GameHero + 3 mod kartı + günlük slot arayüzü (ShapetrisHub K36 deseni)
```

- **Akış:** Home kartı → `denklem-kurdu-hub` → mod/kademe (veya günlük yuva) → `DenklemKurduModule` lazy import → `init`/`start` (shell overlay) → zaferde `saveRequested` → hub `writeCheckpoint` (coin + skill + progress / günlük ilerleme).
- **İpucu:** `coinHintHost(HINT_COSTS)` App.tsx'te enjekte edilir (`KurduHintHost`).
- **Dil:** hub `loadSettings().lang` değerini modüle `language` olarak geçirir (Kelime Avı havuzu).

## 4. Purity Kuralları (ZORUNLU)

1. `model/*` DOM/React/`window`/`localStorage` bilmez; yalnız relative import + `@bulmacanya/shared`.
2. Üretim tohumlu rng ile deterministiktir; aynı tohum aynı bulmacayı verir.
3. `domain`/`application` benzeri katmanlarda somut sınıf/3. parti tip constructor'a girmez (contract `I`-prefix + DIP denetimi) — bu modülde `model` saf fonksiyonlardan oluşur; sınıf yalnız `index.ts` (module lifecycle) ve UI'dir.
4. Girdi doğrulaması sınırda: geçersiz mod/kademe → `GameModuleError(WRONG_STATE)`; aralık dışı indeks → sessiz no-op (durum değişmez).
5. `index.ts` yan etkileri: `init` DOM overlay + React root ayırır; `exit` temizler (ZORUNLU).

## 5. Use Case'ler

### 5.1 UC-1 — Hub, kilit ve kayıt

**Status:** 🟡 Geliştirmede

**Kapsam:**
- dahil: `denklem-kurdu-hub` (3 mod kartı, kademe kilit zinciri, günlük slot arayüzü), checkpoint/progress/dailyProgress, moda özel ders bayrağı, coin/skill kredisi, i18n
- hariç: backend sync, liderlik tablosu

**Akış:**
1. Home kartı → hub; 3 mod kartı görünür; her modda Kolay açık, Orta/Zor kilitli (dev bypass hariç).
2. Mod × kademe başlatılır → `DenklemKurduModule` (mode, tier, levelNo, language, hintHost, tutorial).
3. Zafer → `saveRequested` → `writeCheckpoint`: coin (`levelCoinReward`), skill (`skillGains("denklem-kurdu", tier)`), progress + checkpoint.
4. Günlük: zorluk chip'i + 24 saat yuvası; saat > limit kilitli; çözülen ✓; ilk çözümde `DAILY_COIN_REWARD` + skill.

**Gereksinimler (FR-x):**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-1.1 | System MUST 3 mod kartı ve her mod için Kolay/Orta/Zor butonlarını göstermek; kilitli kademeler `disabled` + kilit ikonu | AK-1.1 |
| FR-1.2 | System MUST Kelime Avı/İşlem Serisi zaferinde coin + skill + progress yazmak (günlükte günde 1 kez, ilk çözümde) | AK-1.2 |
| FR-1.3 | System MUST moda özel ders bayrağını (`denklem-kurdu.tutorial.<mode>`) bağımsız saklamak ve "Nasıl Oynanır?" ile açmak | AK-1.3 |
| FR-1.4 | System MUST günlük kartta 24 saat yuvası göstermek; `slot > dailyHourLimit` kilitli, çözülen ✓; Orta/Zor o gün sırasıyla Kolay/Orta çözülmeden kilitli | AK-1.4 |

**Kabul Senaryoları (GWT):**

1. **AK-1.1 — GIVEN** kilitler zorlanmış (`bc.dev.forceLocks`) hub **WHEN** açılır **THEN** her mod için Kolay etkin, Orta/Zor disabled; katalog kartı "DenklemKurdu" ve skill tag'leri Hesaplama, Zeka, Kelime
2. **AK-1.2 — GIVEN** Kolay seviye zaferi **WHEN** `saveRequested` işlenir **THEN** profil coins artar, `hesaplama`/`zeka`/`kelime` artar, progress yazılır
3. **AK-1.3 — GIVEN** Kelime Avı dersi kapatıldı **WHEN** İşlem Serisi ilk kez açılır **THEN** kendi dersi açılır (bayraklar bağımsız)
4. **AK-1.4 — GIVEN** günlük `bc.dev.dailyHour=5` **WHEN** hub açılır **THEN** 0..5 yuvaları etkin, 6..23 kilitli; gün içinde 1 Kolay çözülünce Orta açılır

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-1.1 | Hub kartları + kilitler | e2e | ⬜ |
| AK-1.2 | Coin + skill + progress yazımı | unit (`progress.test.ts`) | ⬜ |
| AK-1.3 | Ders bayrakları bağımsız | unit + e2e | ⬜ |
| AK-1.4 | Günlük slot/zorluk kilitleri | unit + e2e | ⬜ |

**T Görev Listesi:**

- [ ] T-1.1: `denklem-kurdu-hub/lib/progress.ts` + `progress.test.ts`
- [ ] T-1.2: `DenklemKurduHub.tsx` (3 mod kartı + günlük slot arayüzü)
- [ ] T-1.3: katalog + i18n + `wolf` ikonu + `App.tsx` kaydı

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Bozuk/eksik payload | Sessiz; coin/skill/progress yazılmaz |
| Tarih değişimi | `dailyProgress` sıfırlanır (tarih eşleşmezse boş) |
| Günlük aynı yuva tekrar | çözülen listeye tekrar eklenmez, coin/skill tekrar yazılmaz |

**Involved Files:**
| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/app/src/pages/denklem-kurdu-hub/lib/progress.ts` | Kayıt katmanı |
| `apps/app/src/pages/denklem-kurdu-hub/ui/DenklemKurduHub.tsx` | Hub UI |
| `apps/app/src/entities/game/model/catalog.ts` | Katalog girdisi |
| `apps/app/src/shared/lib/i18n.ts` | TR/EN/RU anahtarları |
| `packages/ui/src/icons.ts` | `wolf` ikonu |

### 5.2 UC-2 — Kelime Avı (denklem → harf → kelime)

**Status:** 🟡 Geliştirmede

**Kapsam:**
- dahil: kelime seçimi (dil havuzu, kademe tier), harf başına denklem üretimi, çoktan seçmeli yanıt, 3 yanlış hakkı, ipucu vurgusu, skor/yıldız
- hariç: çarpma/bölme, geri alma

**Akış:**
1. `createKelime(tier, levelNo, lang, rng)` → havuzdan kelime, her harf için `makeEquation(kod)`.
2. Oyuncu seçeneğe dokunur → doğruysa harf açılır (+10), sıradaki harfe geçilir; yanlışsa `wrongsLeft − 1` (0 → `gameover`).
3. Tüm harfler açıldı → zafer, `+20` bonus, yıldız `wrongsLeft` (3/2/1 → 3★/2★/1★).

**Gereksinimler (FR-x):**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-2.1 | System MUST gizli kelimenin her harfi için sonucu o harfin kodu olan bir denklem üretmek ve seçeneklerde doğru sonucu tek kez bulundurmak | AK-2.1 |
| FR-2.2 | System MUST doğru seçimde harfi açmak, yanlış seçimde hata hakkını düşürmek; 0 hakkda `gameover` vermek | AK-2.2 |
| FR-2.3 | System MUST ipucunda doğru seçeneği vurgulamak (cevabı otomatik vermeden), adım başına 1 hak | AK-2.3 |

**Kabul Senaryoları (GWT):**

1. **AK-2.1 — GIVEN** 3 kademe × 20 tohum **WHEN** kelimeler ve denklemler üretilir **THEN** kelime uzunluğu = denklem sayısı; her denklemin değeri harf koduna eşit, seçeneklerde benzersiz ve doğru sonuç var; tüm harfler çözülünce kelime tamam
2. **AK-2.2 — GIVEN** oyun sırasında 2 yanlış seçim **WHEN** 3. yanlış yapılır **THEN** `phase=gameover`, `wrongsLeft=0`; 2 yanlışta zafer → `stars=1`
3. **AK-2.3 — GIVEN** oyun sırasında **WHEN** ipucu istenir **THEN** `hintOption` doğru seçeneğin indeksi; `hintAvailable=false`; seçim sonrası temizlenir

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-2.1 | Denklem üretimi + çözülebilirlik | unit (`kelime.test.ts`) | ⬜ |
| AK-2.2 | Yanlış hakkı + kayıp + yıldız | unit | ⬜ |
| AK-2.3 | İpucu vurgusu | unit + e2e | ⬜ |

**T Görev Listesi:**

- [ ] T-2.1: `model/kelime.ts` + `kelime.test.ts`
- [ ] T-2.2: UI tahtası (kelime yuvaları + denklem + seçenekler + hata hakları)

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Aralık dışı seçenek indeksi | Sessiz no-op |
| Kelime havuzunda kademe boş (dil) | Dilin tüm kelimelerine düş |
| Oyun bittikten sonra seçim | Reddedilir |

**Involved Files:**
| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/denklem-kurdu/model/kelime.ts` | Kelime Avı motoru |
| `apps/games/src/denklem-kurdu/ui/DenklemKurduStage.tsx` | Kelime tahtası |

### 5.3 UC-3 — İşlem Serisi (sonuç merdiveni)

**Status:** 🟡 Geliştirmede

**Kapsam:**
- dahil: tersine merdiven üretimi, kırık işaretler, `par` (exact min flips), tıklama bütçesi, geri alma, çıkmaz uyarısı, ipucu, skor/yıldız
- hariç: çarpma/bölme, süreli mod

**Akış:**
1. `createSerisi("islem-serisi", tier, levelNo, rng)` → `start, steps[], ops[], target, par, clickLimit`.
2. İşaret butonuna dokun → `+ ↔ −`, tık +1, ara sonuçlar yeniden hesaplanır (+10).
3. Son sonuç hedefe eşit → zafer (bonus kalan tık × 5, yıldız `par`); tık bütçesi biter → `gameover`; kalan tıkla çözüm yok → `deadEnd=true`.

**Gereksinimler (FR-x):**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-3.1 | System MUST `start` 1..maxValue, `steps` 1..maxValue ve `target` aralıkta olacak şekilde tersine kurulumla çözülebilir merdiven üretmek; `par` = en az çevirme | AK-3.1 |
| FR-3.2 | System MUST her çevirmede 1 tık yakmak, ara sonuçları güncel işaretlerden hesaplamak; çözümde `phase=victory` | AK-3.2 |
| FR-3.3 | System MUST geri almayı 1 tık ile son işareti geri almak; kalan tıkla çözüm yoksa `deadEnd` + Geri Al vurgusu yapmak | AK-3.3 |
| FR-3.4 | System MUST ipucunda en kısa yoldaki ilk işaretin indeksini vermek | AK-3.4 |

**Kabul Senaryoları (GWT):**

1. **AK-3.1 — GIVEN** 3 kademe × 20 tohum **WHEN** merdiven üretilir **THEN** `par ≥ minPar`, `par ≤ broken`, `clickLimit = par + pay`; ipucu çevrimi `par` tıkta hedefe ulaşır (3★)
2. **AK-3.2 — GIVEN** oyun sırasında **WHEN** işaret çevrilir **THEN** `clicks +1`, `results` yeniden hesaplanır; hedef tutunca `victory` + bonus
3. **AK-3.3 — GIVEN** oyun sırasında geri alma **WHEN** dokunulur **THEN** işaret geri döner, `clicks +1`; kalan tık < `dist` **THEN** `deadEnd=true`, `hintAvailable=false`
4. **AK-3.4 — GIVEN** oyun sırasında **WHEN** ipucu istenir **THEN** `hintOp` çevrildiğinde `dist` 1 azalır

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-3.1 | Üretim + par/çözülebilirlik | unit (`serisi.test.ts`, `playability.test.ts`) | ⬜ |
| AK-3.2 | Çevirme + zafer | unit | ⬜ |
| AK-3.3 | Geri alma + çıkmaz | unit | ⬜ |
| AK-3.4 | İpucu işareti | unit + e2e | ⬜ |

**T Görev Listesi:**

- [ ] T-3.1: `model/serisi.ts` + `serisi.test.ts`
- [ ] T-3.2: UI merdiveni (panel + satırlar + işaret butonları)

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Bütçe bitmişken çevirme/geri alma | Sessiz no-op |
| Boş geçmişte geri alma | Sessiz no-op |
| Ara sonuç negatif | Serbest; hedef pozitif |
| Çevirme sonrası çözüm | Zafer; faz sonrası girdi reddedilir |

**Involved Files:**
| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/denklem-kurdu/model/serisi.ts` | Merdiven motoru |
| `apps/games/src/denklem-kurdu/ui/DenklemKurduStage.tsx` | Merdiven UI |

### 5.4 UC-4 — Günlük Denklem (saatlik seri)

**Status:** 🟡 Geliştirmede

**Kapsam:**
- dahil: tarih+saat+kademe tohumlu tek denklem, 24 saat yuvası, yuva kilidi (`dailyHourLimit`), günlük zorluk kilidi (hub), günde 1 coin+skill, aynı bulmacada Yeniden
- hariç: günlük seri istatistikleri, liderlik tablosu

**Akış:**
1. Hub günlük kartı → zorluk chip'i + 24 saat yuvası (kilitli/çözülen/oynanabilir).
2. Yuva seçilir → `DenklemKurduModule({ mode: "gunluk", tier, levelNo: slot, dailyHour: slot, dailyHourLimit })`.
3. `createGunluk(tier, slot, date)` → tohum `dailySeed(date, slot, tier)`; aynı gün aynı slot herkeste aynı denklem.
4. Zafer → `saveRequested` (`dailyHour`, `dailyDate`) → günlük ilerleme + (ilk çözümde) `DAILY_COIN_REWARD` + skill.

**Gereksinimler (FR-x):**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-4.1 | System MUST günlük denklemi tarih + saat yuvası + kademeden türeyen sabit tohumla üretmek (iki cihaz aynı bulmaca) | AK-4.1 |
| FR-4.2 | System MUST `restart`ta aynı bulmacayı sıfırlamak (tohum değişmez), `nextLevel`da yalnız açık saat sınırı içindeki sonraki yuvaya geçmek | AK-4.2 |
| FR-4.3 | System MUST günlük çözümü `dailyProgress`e yazmak ve coin+skill'i günde yalnız ilk çözümde kredilemek | AK-4.3 |

**Kabul Senaryoları (GWT):**

1. **AK-4.1 — GIVEN** aynı tarih/slot/kademe **WHEN** iki kez üretilir **THEN** denklem birebir aynı; farklı slot → farklı bulmaca
2. **AK-4.2 — GIVEN** günlük oyun **WHEN** `restart` **THEN** aynı `start/steps/target/ops`; `nextLevel` açık sınırın ötesinde no-op
3. **AK-4.3 — GIVEN** günün ilk günlük çözümü **WHEN** `saveRequested` işlenir **THEN** coin + skill artar, slot çözüldü işaretlenir; aynı gün ikinci çözüm → coin/skill artmaz

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|------|
| AK-4.1 | Deterministik günlük tohum | unit (`gunluk.test.ts`) | ⬜ |
| AK-4.2 | Yeniden aynı bulmaca / nextLevel sınırı | unit | ⬜ |
| AK-4.3 | Günlük ilerleme + tek seferlik ödül | unit (`progress.test.ts`) + e2e | ⬜ |

**T Görev Listesi:**

- [ ] T-4.1: `model/gunluk.ts` + `gunluk.test.ts`
- [ ] T-4.2: hub günlük kartı (slot satırı + kilitler)

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Saat sınırı dışı yuva | Hub'da kilitli; modüle doğrudan verilirse yine deterministik bulmaca üretilir (kilit hub sorumluluğu) |
| Gece yarısı tarih değişimi | Yeni gün: boş `dailyProgress` |

**Involved Files:**
| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/denklem-kurdu/model/gunluk.ts` | Günlük tohum + üretim |
| `apps/app/src/pages/denklem-kurdu-hub/lib/progress.ts` | Günlük ilerleme/ödül |
| `apps/app/src/pages/denklem-kurdu-hub/ui/DenklemKurduHub.tsx` | Günlük slot arayüzü |

### 5.5 UC-5 — Modül yaşam döngüsü, ipucu ve ekonomi

**Status:** 🟡 Geliştirmede

**Kapsam:**
- dahil: `DenklemKurduModule` (IGameModule), `KurduApi`, ipucu host onayı, skor yayını, `saveRequested`, `restart`/`nextLevel`/`exit`, ders
- hariç: çoklu modül örneği

**Akış:**
1. Hub `new DenklemKurduModule(options)` → `init` (overlay + React root) → `start`.
2. İpucu isteği → `hintHost.grant` onayı → model ipucu uygulanır → `notify`.
3. Zafer → `score` + `levelCompleted` + tek `saveRequested` (saved bayrağı).
4. `exit` → root unmount + container kaldırma + köprü silme.

**Gereksinimler (FR-x):**
| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-5.1 | System MUST geçersiz mod/kademede `GameModuleError(WRONG_STATE)` fırlatmak; girdileri yalnız `playing` + ders kapalıyken kabul etmek | AK-5.1 |
| FR-5.2 | System MUST ipucu host onayı olmadan ipucu uygulamamak; adım başına 1 hak | AK-5.2 |
| FR-5.3 | System MUST zaferde tek `saveRequested` yaymak; `nextLevel` bölümü ilerletmek; `exit` kaynakları temizlemek | AK-5.3 |

**Kabul Senaryoları (GWT):**

1. **AK-5.1 — GIVEN** geçersiz mod **WHEN** modül kurulur **THEN** `WRONG_STATE`
2. **AK-5.2 — GIVEN** bakiye yetersiz host **WHEN** ipucu istenir **THEN** `false`, durum değişmez
3. **AK-5.3 — GIVEN** zafer **WHEN** durum yayılır **THEN** tam bir `saveRequested` payload'ı gelir; ikinci kez gelmez

**Kabul Kriterleri:**
| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-5.1 | Geçersiz mod/kademe hatası | unit | ⬜ |
| AK-5.2 | İpucu host onayı | unit + e2e | ⬜ |
| AK-5.3 | saveRequested teklik | unit + e2e | ⬜ |

**T Görev Listesi:**

- [ ] T-5.1: `index.ts` modülü + `module.test.ts`
- [ ] T-5.2: e2e senaryoları (`denklem-kurdu.e2e.test.ts`)

**Edge Cases:**
| Durum | Davranış |
|:------|:---------|
| Ders açıkken girdi | Reddedilir |
| `restart` çözüm sonrası | Yeni bölüm (Kelime/Serisi) / aynı bulmaca (Günlük) |

**Involved Files:**
| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/denklem-kurdu/index.ts` | Modül + API |
| `apps/games/src/denklem-kurdu/ui/DenklemKurduStage.tsx` | Sahne + modallar |

## 6. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| `playing` | Girdi kabul edilir; skor birikir; ipucu geçerli |
| `victory` | Girdi reddedilir; `saveRequested` tek kez; "Sonraki"/"Çıkış" modalı |
| `gameover` | Girdi reddedilir; "Yeniden"/"Çıkış" modalı (Kelime Avı: 3 yanlış; Serisi/Günlük: tık bütçesi) |
| ders açık | Girdi reddedilir; ders kapatılınca `playing` sürer |
| geçersiz mod/kademe | `GameModuleError(WRONG_STATE)` |
| geçersiz öneri/indeks | Sessiz no-op |

## 7. Başarı Kriterleri (SC-x)

| Kod  | Kriter | Ölçüm |
| :--- | :----- | :---- |
| SC-1 | 3 mod × 3 kademe × 20 tohum %100 çözülebilir | `playability.test.ts` |
| SC-2 | 200 tohum × 3 kademe rastgele oyun fuzz'ı tutarlı (ipucu çözüme götürür / deadEnd doğru) | `playability.test.ts` |
| SC-3 | 360px'te tahtalar taşmasız ve ders/ipucu/oyun sonu modalı görünür | e2e + gözle |
| SC-4 | `bun run check` temiz + `denklem-kurdu.e2e.test.ts` yeşil | komut çıktısı |
| SC-5 | Aynı tarih+saat+kademe her zaman aynı günlük denklemi verir | unit (`gunluk.test.ts`) |

## 8. Aşama Eşlemesi (iş akışı)

| Aşama      | Ürün                                            |
| :--------- | :---------------------------------------------- |
| 1. SPEC    | Bu doküman                                      |
| 2. JSDoc   | `model/*` sözleşmeleri (T-2.1, T-3.1, T-4.1)    |
| 3. TEST    | `*.test.ts` kırmızı (model + progress + e2e stub) |
| 4. IMPL    | Modül + UI + hub + katalog/i18n + ikon          |
| 5. KAPANIŞ | Bu dokümanın §A/§B güncellemesi (Doğrulama + Test Kapsamı) |

## 9. Açık Kararlar

| #   | Konu       | Durum                                 |
| :-- | :--------- | :------------------------------------ |
| A1  | Kademe değerleri (hedef aralıkları, seçenek sayıları) başlangıç değerleri | Playtest'te tune edilir |
| A2  | Çarpma/bölme ve süreli mod | İleri iş (bu pakette yok) |
| A3  | Günlük seri istatistikleri / liderlik | İleri iş |

## 10. İleri İş (bu pakette YAPILMAZ — referans)

1. Çarpma/bölme denklemleri ve işaret çeşitliliği (ayrı paket / A2)
2. Süreli Turbo modu, iki oyunculu mod
3. Günlük seri istatistikleri, achievement'lar, liderlik tablosu
4. Ses tasarımı

## 11. T Görev Özeti

1. T-1.1–T-1.3: hub + progress + katalog/i18n/ikon/App kaydı
2. T-2.1–T-2.2: Kelime Avı model + UI
3. T-3.1–T-3.2: İşlem Serisi model + UI
4. T-4.1–T-4.2: Günlük model + hub slot arayüzü
5. T-5.1–T-5.2: modül yaşam döngüsü + e2e
