---
status: active
space: games
tags: [oyun, dilliduduk, kelime, dil-ogrenme, ses, kasa-kilit, orta-profil, spec]
review_date: 2026-12-25
---

# DİLLİDÜDÜK — SPEC

> **İş akışı aşaması:** 1/5 — SPEC (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** ✅ Approved (2026-12-25) + **Revizyon K14 (UI/UX: sürükle-döndür çarklar, kasa çerçevesi + LCD + mandal, aksiyon satırı, saran çok-dil grid'i, WebAudio tik/akor — 2026-12-25 onaylı)** + **Revizyon K17 (sabit 3 slot + oyun içi dil seçimi + kasa içi durum şeridi — 2026-12-30 onaylı — yürürlükteki tasarım)** — geliştirme sürüyor.
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [DESIGN-LANGUAGE](DESIGN-LANGUAGE.md), [SKILL-SISTEMI-SPEC](SKILL-SISTEMI-SPEC.md), [DENKILIT-SPEC](DENKILIT-SPEC.md), [README §2 / §4 / §7](../README.md), [AGENTS-GAMES.md](../AGENTS-GAMES.md)
> **Karar tarihi:** 2026-12-25 (plan görüşmesi: kumar makinesi/bond çantası kilit çarkı; 3 dil çarkı; 3 mod — Kasa Kilidi / Düdük Dinle / Anlam Avı; telaffuz **MP3 bundle** (build-time edge-tts); kelime tablosu **Wikidata (CC0) otomatik** + dil-parametreli araçlar; yeni dil = config satırı + yeniden üretim).

## 0.1 REVİZYON K14 — UI/UX: SÜRÜKLE-DÖNDÜR ÇARKLAR + KASA TEMASI (2026-12-25)

> İlk sürümde ▲▼ okları yavan kalıyordu, megafon/`?` dar pencerede kelimeyle çakışıyordu ve 3+ dil tek satıra sığmıyordu. K14 oyun hissini ve ölçeklenebilirliği getirir (model değişmez; saf UI + ses).

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K14.1 | **Döndürme = dikey sürükle:** kelime yığını (5 satır: ±2 komşu, dairesel) parmağı izler; bırakınca `round(-dy / satırYüksekliği)` adım yuvarlanır ve yaylanarak oturur (240ms cubic-bezier); her adım 1 hamle. Üst/alt üçte bir **görünmez dokunma bölgeleri** (±1, klavye Enter/Space erişilebilir; `data-dd-spin-up/down`). `prefers-reduced-motion`'da animasyonsuz | `DilliDudukStage.tsx` (pointer capture + `dragRef`), CSS `.dd-drum__stack` |
| K14.2 | **Buton çakışması biter:** megafon ve `?` (anlam) pencere dışına, çark altı **aksiyon satırına** taşındı (40px, mobil 34px); kelime hiçbir şeyle çakışmaz | `.dd-reel__actions`, `.dd-act` |
| K14.3 | **Kasa teması:** kasa çerçevesi (`dd-case`), üstte **LCD ipucu paneli** (kelime/ses/anlam), sağda **mandal** (zaferde shackle açılır + gövde yeşil parlar); çarklar yivli/trampet gölgeli (üst/alt solukluk maskesi + orta bant); eşleşen çark yeşil, ipucu çarkı nabız | `.dd-case`, `.dd-latch`, `.dd-drum__mask/__center` |
| K14.4 | **WebAudio tik/akor:** çark adımında kısa tik, zaferde yükselen akor (asset yok, tam offline; ilk etkileşimden sonra; hata sessiz) | `ui/sfx.ts` |
| K14.5 | **3+ dil ölçekleme:** çarklar `repeat(auto-fit, minmax(150px, 1fr))` (mobil 92px) saran grid — 3 dil tek satır, 4–5 dil satırlara sarar; tüm diller hep görünür | `.dd-reels` |
| K14.6 | **Uzun kelime:** `--dd-scale` (≥10 harf 0.66 · ≥8 0.78 · ≥6 0.9) tek satırda kalır; mobilde `--dd-row: 36px`, `--dd-word-base: 14px` | `wordScale`, CSS değişkenleri |
| K14.7 | **Aktif kelime orta satır + kalın (payline):** yığın `-1 satır` kaydırılır; aktif kelime çarkın tam ortasında, `900` kalınlık, beyaz; komşular `600`/soluk; orta bant amber ışıma + yan çentik göstergeleri (kollu makine payline) | `.dd-drum__stack`, `.dd-drum__row.is-current`, `.dd-drum__center` |
| K14.8 | **Anlam paneli tam genişlik + dil etiketi:** `?` anlamı artık çark sütununda değil, kasa altında **tüm çarklar satırı genişliğinde** tek panelde açılır (`data-dd-meaning-panel`); solda vurgulu **dil etiketi** (`ENGLISH`/`TÜRKÇE`/`РУССКИЙ`, `lang` attr ile TR i→İ hatası önlendi), kelime beyaz kalın, anlam açık renk, sağda `×` kapat; aynı anda tek panel (başka çarka `?` → panel o dile geçer). Mobilde anlam alt satıra sarar | `DilliDudukStage.tsx` (`.dd-meaning`), CSS |

**K14 GWT:**

1. **AK-14.1 — GIVEN** Kasa Kilidi **WHEN** çark 1 satır yukarı sürüklenir **THEN** `index +1`, `moves +1`; 2 satır aşağı → `index −2`, `moves +2`; görünmez alt bölgeye dokunma → `+1`.
2. **AK-14.2 — GIVEN** 360×640 **WHEN** Kasa Kilidi açılır **THEN** megafon ve `?` butonları kelime kutusuyla kesişmez; yatay taşma yok.
3. **AK-14.3 — GIVEN** oyun **WHEN** çözülür **THEN** mandal `is-open` olur (açılma animasyonu + yeşil).
4. **AK-14.4 — GIVEN** 3 mod × 3 kademe **WHEN** e2e koşar **THEN** tüm akışlar (çözüm, ipucu, ses, anlam, ders) yeşil.
5. **AK-14.5 — GIVEN** oyun açık **WHEN** çarklar ölçülür **THEN** aktif kelime çark penceresinin tam ortasında (≤2px sapma), `font-weight ≥ 900`; 5 satır (aktif + 2 üst + 2 alt komşu) görünür.
6. **AK-14.6 — GIVEN** Kasa Kilidi **WHEN** `?` tıklanır **THEN** tek anlam paneli çarklar satırı kadar geniş açılır, vurgulu dil etiketi ilgili çarkın dilini gösterir; başka çarka `?` → hâlâ tek panel; `×` kapatır; 360px'te taşma yok.

## 0.2 REVİZYON K15 — DİL SEÇİMİ + SAYIYA GÖRE YERLEŞİM (2026-12-25)

> "Her zaman 3 dil birden öğrenmek istenmez"; oyuncu bildiği dile (oynanan dil) karşı çark olacak dilleri seçebilir; 2 dil seçilince oynanan dil çarkı temel mekanik olarak kilitli kalır. Çok dil (3+) yerleşimi sayıya göre kontrollüdür.
>
> **K17 notu (2026-12-30):** K15.1 (hub dil çipleri) → K17.2/K17.8 (seçim oyun içine taşındı, hub bölümü kaldırıldı; `dilliduduk.langs` → `dilliduduk.slots` migrasyonlu). K15.4 (sayıya göre yerleşim) → K17.1 (sabit 3 sütun). K15.2/K15.3 model kuralları (kilit + par/skor) K17'de slot semantiğiyle devam eder.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K15.1 | **Çark dili seçimi (hub):** `Çalışacağın diller` çipleri (`LANGUAGES`), en az 2 açık (2'de kalınca seçili çipler kapatılamaz/kilit simgesi); seçim `localStorage` `dilliduduk.langs` (kanonik sıra, bozuk/<2 → tüm diller). Varsayılan: tüm diller (TR/EN/RU) | `DilliDudukHub`, `lib/progress.ts` `readLangs/writeLangs/MIN_LANGS` |
| K15.2 | **Model:** `createDilli(..., languages?)` + `normalizeLangs`: çarklar = seçili diller (`LANGUAGES` sırası); kilit kuralı değişmez — `mode !== "anlam"` ve dilden biri oynanan dilse o çark hedefte kilitli; oynanan dil seçili değilse kilit yok, ipucu yine oynanan dilde (kelime/ses/anlam). Modül opsiyonu `languages` | `model/game.ts`, `index.ts` |
| K15.3 | **Skor/par:** mevcut formüller çark sayısına bağlı — 2 çarkta `par` serbest çark mesafesi, skor `words × 2 × 15 − moves × 5`; 3+ çarkta artar | `rotate`, `levelScore` |
| K15.4 | **Sayıya göre yerleşim:** `.dd-reels[data-dd-count]` flex-wrap + `--dd-cols`: 2 → 1×2, 3 → 1×3, 4 → 2×2, 5 → 3+2 (son satır ortada), 6+ → 3'lü satırlar; mobil aynı sütunlar (3 sütun ≈113px). Sahne `overflow-y:auto` + otomatik dikey ortalama: 3+ satırda üstten başlayıp kayar | `.dd-reels`, `.dd-reel`, `.dd-stage` |
| K15.5 | **Metinler:** hub açıklamaları "üç dilde" → "seçtiğin dillerde" (TR/EN/RU); hub'da dil seçimi başlık + oynanan dil + kural ipucu | `i18n.ts` |

**K15 GWT:**

1. **AK-15.1 — GIVEN** hub **WHEN** RU çipi kapatılır **THEN** 2 dil kalır (`tr,en`), TR/EN çipleri kilitlenir; kalıcı yazılır.
2. **AK-15.2 — GIVEN** `tr,en` seçili, oynanan dil TR **WHEN** Kasa Kilidi başlar **THEN** 2 çark (TR kilitli, EN serbest), `data-dd-count="2"`, tek satır; çözüm zafer.
3. **AK-15.3 — GIVEN** `en,ru` seçili, oynanan dil TR **WHEN** Kasa Kilidi başlar **THEN** 2 çarkın ikisi de serbest, ipucu Türkçe; çözüm zafer.
4. **AK-15.4 — GIVEN** model **WHEN** 2 çarklı seçimler 3 mod × 20 tohum **THEN** par hamlede çözülür (3★); kilit yalnız `mode !== anlam` ve oynanan dil seçiliyse.
5. **AK-15.5 — GIVEN** 4/5/6/7 çark **WHEN** sahne ölçülür **THEN** 4 → 2 satır (2×2), 5 → 2 satır (3+2 ortada), 6 → 2 satır (3×2), 7+ → 3'lü satırlar + dikey kaydırma; yatay taşma yok.

## 0.3 REVİZYON K16 — MANDAL = ONAY BUTONU (2026-12-25)

> Otomatik ilerleme öğrenme döngüsünü (çevir → anlama bak → dinle → onayla) atlıyordu ve mandal dekordu. Artık hizalama tek başına zafer değil: oyuncu mandala basarak onaylar.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K16.1 | **Mandal onay butonu:** kasa sağ üstündeki mandal `<button data-dd-confirm>` (`aria-label="Kilidi aç (onayla)"`, 52×62 dokunma hedefi, hover/active/focus, ders/kapanışta disabled); `rotate` artık zaferi tetiklemez — hizalıyken (`snapshot.solved=true`) `phase=playing` kalır | `DilliDudukStage.tsx`, `.dd-latch` |
| K16.2 | **Onay (`confirm`):** hizalıysa zafer + skor/yıldız + `saveRequested` + mandal açılır + açılış akoru + `LevelEndModal` (mevcut gecikmeli akış); değilse zafer yok, hamle/skor/kayıt yok, `wrongConfirms +1` | `model/game.ts` `confirm()`, modül `confirm()` |
| K16.3 | **Yanlış onay geri bildirimi:** mandal sarsılır (`is-wrong`, 0.35s shake) + gövde kırmızı + kısa alçak buzz (`playWrong`) + 1.2 sn `Tam eşleşme değil — çarkları kontrol et` pill'i (`data-dd-wrong`); ceza yok (`kayıp yok` kuralı) | `ui/sfx.ts`, CSS, stage effect |
| K16.4 | **İpucu/yönlendirme:** mod rehber metinleri ve moda özel ders adımları mandal onayını söyler ("… mandala bas"); kasa/dinle'de eşleşme rengi kalır (öğrenci iskelesi), anlam'da zafer öncesi renk yok → mandal gerçek sınav | `strings.ts`, `.dd-guide` |

**K16 GWT:**

1. **AK-16.1 — GIVEN** tüm çarklar hizalı **WHEN** mandala basılmazsa **THEN** `phase=playing`, mandal kapalı, modal/kayıt yok; **WHEN** mandala basılırsa **THEN** zafer + skor/yıldız + mandal `is-open` + modal.
2. **AK-16.2 — GIVEN** hizalanmamış tahta **WHEN** mandala basılır **THEN** `wrongConfirms+1`, hamle/skor değişmez, mandal `is-wrong` + mesaj görünür, zafer yok.
3. **AK-16.3 — GIVEN** zafer **WHEN** tekrar onay/döndürme denenir **THEN** yok sayılır, tek `saveRequested`.
4. **AK-16.4 — GIVEN** ipucu çevrimi **WHEN** par hamlede hizalanır + mandal **THEN** 3★, skor `levelScore(words, reels, moves)`.

## 0.4 REVİZYON K17 — SABİT 3 SLOT + OYUN İÇİ DİL SEÇİMİ (2026-12-30)

> K15'in hub'daki dil çipleri oyun içine taşınır: ekran **hep 3 slot** gibi görünür (her slot 1/3 genişlik, aktif sayısından bağımsız), dil seçimi slotların üstündeki seçicilerle **oyun içinde** yapılır ve her slot **boşaltılabilir**. Kasa Kilidi'nde kaynak dil yuvası kelimeyi tekrar göstermez (kelime zaten LCD'de); Düdük Dinle mevcut davranışını korur. Anlatım/meta mesajları düz ekrandan kilit grafiği içine taşınır.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K17.1 | **Sabit 3 slot:** `.dd-reels` daima `repeat(3, minmax(0,1fr))` grid; `data-dd-count` yerleşimi (K15.4) kalkar. Boş/az slot sütunu 1/3 genişliği korur | `dilliduduk.css` |
| K17.2 | **Oyun içi slot dili seçimi:** her slotun üstünde `select` (`Boş` + diğer slotlarda kullanılmayan diller); `playing` sırasında değiştirilebilir; seçim `dilliduduk.slots` (3 elemanlı `(Language\|null)[]`, kanonik sıra + tekilleştirme; eski `dilliduduk.langs` migrate) | `DilliDudukStage`, `progress.ts` |
| K17.3 | **Boş slot:** `reel = null`; dönmez, megafon/anlam/aksyon yok, par/skor/çözüm/ipucuya girmez; aynı boyutta kesikli placeholder. **Zafer koruması:** en az 1 **kaynak-dışı** aktif slot şart | `model/game.ts` `isSolved` |
| K17.4 | **Kaynak dil seçimi oyun içinde:** LCD ipucu panelinde `select` (`dilliduduk.sourceLang`, varsayılan ayar dili); değişince hedef kavram aynı kalır, ipucu kelime/ses/anlamı yeni dile göre yenilenir, kaynak kilit kuralı güncellenir; hamle/ipucu/yanlış-onay sıfırlanır, skor korunur | `DilliDudukStage`, `index.ts` `setPlayerLang` |
| K17.5 | **Mod davranışı:** `kasa` — kaynak dil yuvası kilitli placeholder (kilit ikonu + "Kaynak"; kelime tekrarlanmaz, LCD'de kalır). `dinle` — mevcut davranış aynen (kilitli, kelime gizli, megafon overlay). `anlam` — kilit yok, tüm seçili slotlar döner | `DilliDudukStage` |
| K17.6 | **Oyun içi dil değişimi:** `setSlotLang(slot, lang\|null)` / `setPlayerLang(lang)` — aynı hedef + çeldiricilerle slotlar yeniden kurulur (deterministik konfigürasyon tohumu), `moves/par/hint/wrongConfirms` sıfırlanır, faz `playing` kalır; zaferde yok sayılır; hub `onConfigChange` ile kalıcı yazar | `model/game.ts`, `index.ts` |
| K17.7 | **Kilit içi durum şeridi:** `.dd-guide` (mod anlatımı) + `.dd-wrong` ("Tam eşleşme değil") `.dd-case` içine, merkez eksende tek gravür plaka olarak taşınır; yanlış onayda plaka kırmızıya döner; düz canvas'ta kasa dışında metin/chip kalmaz | `DilliDudukStage`, CSS |
| K17.8 | **Hub sadeleşir:** "Çalışacağın diller" bölümü + `MIN_LANGS/readLangs/writeLangs` kaldırılır; hub yalnız `slots`/`sourceLang` okur, modüle geçirir, `onConfigChange` yazar | `DilliDudukHub`, `progress.ts`, `recipes.css`, i18n |

**K17 GWT:**

1. **AK-17.1 — GIVEN** oyun açık **WHEN** slotlar ölçülür **THEN** her zaman 3 eşit sütun (1/3 genişlik), 360px'te yatay taşma yok; aktif slot sayısı sütun genişliğini değiştirmez.
2. **AK-17.2 — GIVEN** slot seçici **WHEN** dil `Boş` yapılır **THEN** o sütun placeholder olur, `rotate` no-op, par/skor/çözüm etkilenmez; geri dil seçilince slot çalışır.
3. **AK-17.3 — GIVEN** `kasa` **WHEN** kaynak dil bir slotta **THEN** yuvada kelime görünmez (kilit + "Kaynak" placeholder), kelime yalnız LCD'de; **WHEN** `dinle` **THEN** yuva megafon overlay'i ile mevcut davranışta.
4. **AK-17.4 — GIVEN** LCD kaynak seçici **WHEN** dil değişir **THEN** ipucu yeni dilde (kelime/ses/anlam), `moves=0`, kilit kuralı yeni dile göre; `dilliduduk.sourceLang` yazılır.
5. **AK-17.5 — GIVEN** yalnız kaynak slot dolu (kaynak-dışı slot yok/boş) **WHEN** mandal onaylanır **THEN** zafer yok (`wrongConfirms+1`); kaynak-dışı slot hizalanınca zafer.
6. **AK-17.6 — GIVEN** oyun ortasında slot/playerLang değişimi **WHEN** rebuild **THEN** aynı hedef kavram, hamle 0, ipucu temiz, skor korunur; seçim `dilliduduk.slots`/`dilliduduk.sourceLang` olarak kalıcı.
7. **AK-17.7 — GIVEN** sahne **WHEN** incelenir **THEN** `.dd-stage > .dd-case` dışında içerik yok; guide/wrong `.dd-case` içinde ve yatayda merkezde.

## 1. Amaç ve Bağlam

**DilliDüdük** (modül ID: `dilliduduk`) — **dil kelimesi öğrenme oyunu** (orta profil). Bond çantası şifreli kilit çarkları gibi: her çark bir dil taşır; oynanan dildeki kelimenin diğer dillerdeki karşılığını çarkları döndürerek bulup hizaya getirirsin. Megafon her kelimenin **kendi dilindeki telaffuzunu** (bundle MP3 — internet gerekmez) çalar; eşleşmeyen kelimenin **anlamı** seçilen dilde görünür.

- **Tür:** Sıra tabanlı kelime/çeviri eşleme bulmacası (dil öğrenme)
- **Hedef kitle:** 7–70 yaş; üç dil (TR/EN/RU), yeni dil eklenebilir
- **Oturum:** 1–2 dk; tek kilit = 1 hedef kavram
- **Kontroller:** Yalnız dokunma — çark ileri/geri butonları; megafon; anlam butonu; süre baskısı YOK
- **Ton:** Sıcak kasa/kilit atölyesi; koyu tuval, krom çarklar, megafon rozeti
- **Skill bağlantısı:** `kelime 1.0 + hafiza 0.6 + zeka 0.3` — `SKILL_REWARDS` dokunulmaz (ödül oyunu DEĞİL)
- **İlişkili işler:** `packages/shared/src/content/dilliduduk-words.ts` (üç dilli tablo), `tools/dilliduduk/config.mjs` + iki build-time araç

### 1.1 Kapsam

| Katman | Dahil | Hariç |
| :----- | :---- | :---- |
| Veri | Wikidata CC0'dan üretilen **251 kavram** (tr/en/ru kelime + kısa anlam); dil-parametreli araçlar | Tanım sözlüğü (Wiktionary vb.), cümle çevirisi |
| Ses | Build-time **edge-tts** ile 753 MP3 (dil × kelime), lazy bundle; megafon her kelimede | Runtime TTS/Speech API, mikrofon |
| Oyun modülü | 3 mod (`kasa`, `dinle`, `anlam`) × 3 kademe (3/5/10 kelime çark), dairesel çark, ipucu (1 tür), skor + yıldız, hamle | Süreli mod, iki oyunculu, kayıp koşulu, gerçek anlam eşleştirme (aynı kavram) |
| UI | `GameScreen` + DOM çarklar, megafon, anlam balonu, `HintSheet`, `LevelEndModal`, `TutorialModal` | Pixi, yeni PNG seti |
| Entegrasyon | `IGameModule` (`saveRequested`), lazy kayıt, Home kartı + hub (`dilliduduk-hub`), checkpoint/progress/tutorial, coin, `skillGains("dilliduduk", tier)`, ayar dili = oynanan dil | Backend/sync, leaderboard |

### 1.2 Nasıl Oynanır

- **Kasa Kilidi (`kasa`):** Üstte oynanan dilde hedef kelime. Çarklardan biri (oynanan dil) kilitli ve hedefi gösterir; diğer dil çarklarını ileri/geri döndürüp **aynı kavramın** karşılığını hizala. Üçü hizalanınca kilit açılır.
- **Düdük Dinle (`dinle`):** Hedef kelime **yalnız sesle** verilir (oynanan dil çarkı kilitli, yazı gizli, büyük megafon). Duyduğun kelimeyi diğer dil çarklarında bul.
- **Anlam Avı (`anlam`):** Üstte hedefin **kısa anlamı** (oynanan dilde) yazar. Üç çark da döner; anlama uyan kavramın üç dildeki karşılığını hizala.
- **Megafon:** her çarkın o anki kelimesini o dilde okur (bundle MP3); **Anlam** butonu kelimenin anlamını oynanan dilde gösterir.
- Her çark döndürmesi 1 hamle; ipucu "Eşini Göster" (1 coin) uygun çarkı ve yönü işaretler.

## 2. Kararlar (ZORUNLU — kullanıcı onaylı, tarihli)

| Kod | Karar | Sonuç |
| :--- | :---- | :---- |
| K1 | **Kimlik:** ad **DilliDüdük**, ID `dilliduduk`; yeni `whistle` (düdük+kilit) ikonu; orta profil; ödül DEĞİL; skill **kelime 1.0 + hafiza 0.6 + zeka 0.3** | katalog, `icons.ts` |
| K2 | **Çarklar = diller:** çark sayısı desteklenen dil sayısı (`LANGUAGES`); çark 1..N o dilin kelimelerini döndürür. Yeni dil = shared `Language` + kelime tablosu sütunu + ses | `DilliReelState.lang` |
| K3 | **3 mod × 3 kademe:** `kasa` (Kasa Kilidi) · `dinle` (Düdük Dinle) · `anlam` (Anlam Avı); kademe = çark başına **3/5/10 kelime** + kelime havuz kademesi (`kolay`/`orta`/`zor`) | `tiers.ts` |
| K4 | **Puzzle:** hedef kavram havuzdan; her çarka hedef + `n−1` çeldirici (önce aynı kategori, sonra diğerleri) karışık yerleştirilir; `kasa`/`dinle`'de oynanan dil çarkı kilitli ve hedefte başlar, diğerleri hedef dışı rastgele konumda; `anlam`'da üç çark da rastgele (hedef dışı). Çarklar dairesel döner (±1); hedef konuma gelince o çark "eşleşti"; tüm çarklar eşleşince zafer | `createDilli`, `rotate` |
| K5 | **Anlam:** her kavramın üç dilde kısa anlamı (Wikidata `schema:description`) tabloda; "Anlam" butonu oynanan dildeki anlamı balonla gösterir; `anlam` modu ipucu bu anlamdır | `DilliWord.gloss` |
| K6 | **Ses — MP3 bundle:** build-time `edge-tts` (TR: Emel, EN: Aria, RU: Svetlana) ile `audio/{lang}/{id}.mp3`; `ui/audioManifest.ts` Vite URL haritası (`new URL(...)` statik); runtime **tam offline**; megafon -> `Audio` çalar; ses yoksa buton pasif | `tools/build-dilliduduk-audio.mjs` |
| K7 | **Veri — Wikidata CC0 otomatik:** `build-dilliduduk-words.mjs` EN kelime listesindeki anchor'lardan config'teki tüm diller için etiket + anlam çeker; **tüm dillerde** tek kelimelik etiket + anlam şartı; belirsizlik kategori eşleşmesi + sitelinks puanı; çıktı commit'lenir; **runtime internet yok** | `dilliduduk-words.ts` (251 kavram: 81/64/106), araçlar |
| K8 | **Dil-parametreli araçlar:** `tools/dilliduduk/config.mjs` (`lang`, `wikidata`, `ttsVoice`, `uppercaseLocale`); yeni dil = satır ekle + iki aracı çalıştır (kelime aracı sütun ekler/eksikleri raporlar, ses aracı artımlı yalnız yeni dilin MP3'lerini üretir) | `config.mjs` |
| K9 | **Skor/yıldız:** kayıp yok; `par` = kilitli olmayan çarkların dairesel en kısa mesafesi; yıldız: `moves ≤ par` 3★, `≤ par+2` 2★, değilse 1★; skor `max(100, words × reels × 15 − moves × 5)`; zaferde tek `saveRequested` | `scoring.ts` |
| K10 | **İpucu:** tek tür `ipucu` (1 coin) — ilk eşleşmemiş çark için en kısa yön (`hintReel`, `hintDir`); seviye başına 1 kez (`hintUsed`); çözülmüşse `hintAvailable=false` | `hints.ts`, `game.ts` |
| K11 | **Entegrasyon:** hub `dilliduduk-hub` (3 mod kartı × kademe, kilit zinciri, ders, `loadSettings().lang` modüle `language`), katalog `dilliduduk`, i18n TR/EN/RU, moda özel 2 adımlık ders, coin `levelCoinReward` | hub, katalog, App |
| K12 | **Yaşam döngüsü:** `ModuleLifecycle`; girdi yalnız `playing` + ders kapalıyken; `restart` = yeni tohum, `nextLevel` = levelNo+1; bilinmeyen mod/kademe `WRONG_STATE`; `exit` temizliği | `index.ts` |
| K13 | **Test:** model birim + çözülebilirlik (20 tohum × 3 mod × 3 kademe) + fuzz + hub progress + e2e (9 mod/kademe + kilit + ders + ipucu/coin + audio/gloss) | testler, e2e |

## 3. Mimari

```
apps/games/src/dilliduduk/
  index.ts                 # DilliDudukModule (ModuleLifecycle, DilliApi, __dilliduduk köprüsü)
  model/                   # SAF — relative + @bulmacanya/shared
    types.ts               # DilliMode, DilliTier, snapshot, API, payload
    tiers.ts               # DILLI_MODES, DILLI_TIERS, DILLI_TIER_RULES (3/5/10)
    rng.ts                 # mulberry32, pickIndex, randInt, shuffle
    scoring.ts             # starsForMoves, levelScore
    hints.ts               # HINT_COSTS, DilliHintType
    game.ts                # createDilli, rotate, isSolved, hintFor, apply/clearHint, toSnapshot
    game.test.ts, playability.test.ts
  ui/
    DilliDudukStage.tsx    # GameScreen + çarklar + megafon + anlam balonu + modallar
    audio.ts               # audioUrl + playAudio (cache'li Audio)
    audioManifest.ts       # OTOMATİK (araç) — 753 URL
    strings.ts             # sahne TR metinleri + moda özel TUTORIAL
    dilliduduk.css
    assets/audio/{lang}/{id}.mp3   # OTOMATİK (araç) — 753 dosya
apps/app/src/pages/dilliduduk-hub/
  index.ts · lib/progress.ts · lib/progress.test.ts · ui/DilliDudukHub.tsx
packages/shared/src/content/dilliduduk-words.ts   # OTOMATİK (araç) — 251 kavram
tools/dilliduduk/config.mjs · tools/build-dilliduduk-words.mjs · tools/build-dilliduduk-audio.mjs
```

## 4. Purity Kuralları (ZORUNLU)

1. `model/*` DOM/React/`window` bilmez; yalnız relative + `@bulmacanya/shared` (`DILLIDUDUK_WORDS`, `LANGUAGES`).
2. Üretim tohumlu rng ile deterministiktir.
3. Ses çalma yalnız `ui/audio.ts`'te; model ses dosyası bilmez (`audioKeys` yalnız anahtar metni).
4. `index.ts` `init`'te overlay + root ayırır, `exit` temizler.

## 5. Use Case'ler

### 5.1 UC-1 — Veri & ses üretimi (build-time)
**Status:** 🟡 Geliştirmede
- **FR-1.1:** araçlar `tools/dilliduduk/config.mjs`'teki tüm diller için çalışır; yeni dil = config + yeniden üretim.
- **AK-1.1:** çıktı tablosunda 251 kavram, her biri tüm dillerde kelime + anlam; 3/3/3 kademe ≥ 10 kelime.
- **AK-1.2:** her `(lang,id)` için MP3 mevcut ve > 0 bayt; `audioManifest.ts` tüm anahtarları içerir.
- **T:** T-1.1 config · T-1.2 words tool · T-1.3 audio tool · T-1.4 üretimleri çalıştır/commit

### 5.2 UC-2 — Oyun çekirdeği (3 mod)
**Status:** 🟡 Geliştirmede
- **FR-2.1:** `createDilli` her kademede `n=3/5/10` kelimelik çarklar üretir; kilitli çark kuralı (K4); `kasa` clue = oynanan dilde kelime, `dinle` = ses, `anlam` = anlam.
- **FR-2.2:** `rotate(reel, ±1)` dairesel döndürür (hamle +1), kilitli/aralık dışı yok sayılır; tüm çarklar eşleşince zafer + yıldız + skor.
- **AK-2.1:** 3 mod × 3 kademe × 20 tohum → ipucu + dönüşlerle daima zafer; `par = Σ dairesel mesafe`.
- **AK-2.2:** `anlam` modunda 3 çark da döner; `kasa`/`dinle`'de oynanan dil çarkı kilitli.
- **AK-2.3:** `hintFor` ilk eşleşmemiş çarkı en kısa yönle verir; bir dönüş sonra `moves` +1, ipucu temizlenir.
- **T:** T-2.1 model + testler

### 5.3 UC-3 — Sahne UI + ses
**Status:** 🟡 Geliştirmede
- **FR-3.1:** çarklar (ileri/geri butonları), megafon (o kelimenin MP3'ü), anlam butonu (oynanan dilde gloss), kasa/kilit hissi; `dinle`de kilitli çark yazısı gizli + büyük megafon.
- **FR-3.2:** eşleşen çark yeşil (kasa/dinle); `anlam`da zafer öncesi eşleşme rengi yok; ipucu çarkı + yön oku nabız atar.
- **AK-3.1:** Playwright görsel taşmasız (1440 + 390); megafon tıklanınca `audioUrl` çalar; anlam balonu açılır.
- **T:** T-3.1 Stage + strings + css + audio

### 5.4 UC-4 — Hub, katalog, i18n
**Status:** 🟡 Geliştirmede
- **FR-4.1:** `dilliduduk-hub` 3 mod kartı × 3 kademe, kilit zinciri, ders, devam; ayar dili modüle geçer.
- **AK-4.1:** Kolay açık, Orta bir Kolay, Zor bir Orta ister; zaferde coin + skill (kelime 1.0 · hafiza 0.6 · zeka 0.3).
- **T:** T-4.1 progress + hub + katalog/i18n/ikon/App

### 5.5 UC-5 — Modül yaşam döngüsü
**Status:** 🟡 Geliştirmede
- **FR-5.1:** geçersiz mod/kademe `WRONG_STATE`; ipucu host onayı; tek `saveRequested`; `restart` yeni tohum; `nextLevel`.
- **T:** T-5.1 `index.ts` + `module.test.ts`

**Kabul Kriterleri:** AK-1.1…AK-5.1 — kanıt: unit + e2e + gözle.

## 6. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| `playing` | Döndürme/ipucu geçerli; hamle sayılır |
| `victory` | Girdi reddedilir; tek `saveRequested`; "Sonraki"/"Çıkış" |
| ders açık | Girdi reddedilir |
| geçersiz mod/kademe | `GameModuleError(WRONG_STATE)` |
| aralık dışı çark/delta | Sessiz no-op |

## 7. Başarı Kriterleri (SC-x)

| Kod | Kriter | Ölçüm |
| :--- | :----- | :---- |
| SC-1 | 3 mod × 3 kademe × 20 tohum çözülebilir | `playability.test.ts` |
| SC-2 | 753 MP3 + 251 kavram eksiksiz; manifest tam | üretim script + test |
| SC-3 | 360/390px ve 1440px'te taşmasız | e2e + gözle |
| SC-4 | `bun run check` temiz + `dilliduduk.e2e.test.ts` yeşil | komut çıktısı |

## 8. Aşama Eşlemesi

| Aşama | Ürün |
| :---- | :---- |
| 1. SPEC | Bu doküman |
| 2. JSDoc | `model/*` sözleşmeleri |
| 3. TEST | `*.test.ts` kırmızı |
| 4. IMPL | veri/ses araçları + modül + UI + hub + katalog/i18n |
| 5. KAPANIŞ | §A/§B güncellemesi (reviewer) |

## 9. Açık Kararlar

| # | Konu | Durum |
| :- | :--- | :---- |
| A1 | Kademe değerleri (3/5/10 kelime, kelime havuz kademesi) başlangıç | playtest'te tune |
| A2 | Cümle/örnek cümle, dinleme sınavı, daha fazla dil (config satırı + üretim) | ileri iş |
| A3 | Wikidata etiketlerinde çoğul/az tekil tutarsızlıkları (ör. ru `АКУЛЫ`) | küratör/ileri iş |

## 10. İleri İş (bu pakette YAPILMAZ)

1. Örnek cümleler ve sözlük tanımları (Wiktionary)
2. Ek diller (ar/де/…) — config + yeniden üretim yeterli
3. Günlük seri / streak / achievement
4. Mikrofonla telaffuz kontrolü

## 11. T Görev Özeti

1. T-1.1–T-1.4: config + words tool + audio tool + üretim
2. T-2.1: model (game) + testler
3. T-3.1: Stage + strings + css + audio
4. T-4.1: progress + hub + katalog/i18n/ikon/App
5. T-5.1: index + module test + e2e
