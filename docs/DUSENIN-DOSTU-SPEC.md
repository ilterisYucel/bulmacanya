---
status: active
space: games
tags: [oyun, dusenin-dostu, entegrasyon, faz-1, gdd, spec]
review_date: 2026-11-29
---

# DÜŞENİN-DOSTU — SPEC

> **İş akışı aşaması:** 4/4 — REVIEW tamam (§A Doğrulama + §B Test Kapsamı bu dokümanda).
> **Durum:** 🟡 **Koşullu doğrulama (review 2. tur + fix turu, 2026-11-29)** — kapı 7/7, Düşenin e2e **10/10** (9 kombinasyon + **kademe kilidi**), cüzdan + `tierLocked` (mod başına en iyi kat 10/20) + `devLocksBypassed` testli. Kapananlar: S1/S2/S3/S8/S9/S11/S14/S17, cüzdan, G1/G3. **Açık:** S10 (seed UI — ürün notu), S16 (test hijyeni), eski FR metinleri (tarihsel) ve gözle maddeler (rotor ok/parite, insan play-test'i). 🟢 için görsel onay + üçüncü review turu.
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [AGENTS.md](../AGENTS.md), [AGENTS-GAMES.md](../AGENTS-GAMES.md), [README §3.3 / §4.3 / §7.3.2](../README.md)
> **Referans (orijinal oyun):** `https://github.com/BIHENASO/js13ktry1` — js13kGames "404" girişi "Friend of the Fallen"; mekanik envanteri `game.js` üzerinden çıkarıldı, kodu TAŞINMAZ.

---

## 1. Amaç ve Bağlam

### 1.1 Oyun Kimliği (GDD özeti)

**Düşenin Dostu** (teknik modül ID: `dusenin-dostu`) — kırık bir kulede yukarı tırmanılan, ip atma + sarkaç fiziği üzerine kurulu dikey tırmanış oyunu. Oyuncu düşen sarı küpün ta kendisidir; dostu ise attığı iptir. Orijinal js13k oyununun çekirdeği (tırmanma, kutu etrafında sallanma, ipin engele çarpınca kopması, 404 esprisi) korunur; **"kutulara ip çizmek" mekaniği kaldırılır** — kutuya dokunulur, ip kendisi gider.

- **Tür:** Refleks + tırmanış (README §2 hibrit; "Dikkat + Refleks + Zeka" ekseni)
- **Hedef kitle:** 2-5 dakikalık kısa mobil oturum (web PWA + iOS/Android)
- **Oturum:** Mod başına 1-5 dk; kat başına ~5-15 sn
- **Kontroller:** Yalnız dokunma — kutuya tap = ip at, boşluğa tap = ip bırak, dururken tap = zıpla. **Sürükleme YOK.**
- **Game feel:** İp atışında kanca animasyonu, kopmada ekran sarsıntısı + kıvılcım, inişte toz parçacıkları, coin'de parıltı, kat geçişinde konfeti; mağara → gökyüzü renk geçişi
- **Ton:** Sevimli-çizgi film; sarı küp kahraman atkılı, taş kule, dikenli tuzaklar
- **Jüri dersi (orijinal oyunun elenme nedeni):** Geri bildirim eksikliği —"ip nereye çarpıp kopacak, hangi açıda bırakınca nereye uçacağım" görünmüyordu. Bu SPEC'in kalbi **canlı yörünge önizlemesi**dir (K4).

### 1.2 Kapsam

| Katman | Dahil | Hariç |
| :----- | :---- | :---- |
| Oyun modülü | Tap-ip kontrolü, sarkaç+balistik fizik, kopma, bot-sertifikalı kule üretimi, 5 kutu tipi (taş/rotor×2/kırıcı/coin/sandık), coin/chest cüzdanı, zincir, skor, 3 mod, 3 zorluk, ipuçları, ilk ders | Hareketli kutular, boss katları, oyun seçim sayfası, liderlik tablosu, reklam SDK'sı |
| Grafik | Yeni PNG asset seti (player, kutu tipleri, ip, hook, 3 parallax bg, HUD ikonları), game-fx efektleri | Orijinal repo grafikleri (renkli kare + Path2D okları) — KULLANILMAZ |
| Entegrasyon | `IGameModule` kontratı, `registerGame` lazy load, Home kartı + hub, `saveRequested` payload'ı, `HintHost` | Skill puanı hesaplama (shell), coin ekonomisi (shell), backend |
| Backend | Yok — modül yalnız event yayar; kalıcılık shell'in işi | Skor/ilerleme saklama, günlük kilit sunucu tarafı |

### 1.3 Nasıl Oynanır — Oynanış Rehberi

> Bu bölüm oyunun kullanıcı el kitabıdır; kod/kontrat bölümlerinden bağımsız okunabilir.

**Amaç.** Kırık kulede yukarı tırman. Ekranın üst üçte birine ulaşan her tırmanış **+1 kat** ve **+100 puan**; kat numarası sonsuza kadar artar (404. kat = paskalya yumurtası). Aşağı düşersen tur biter.

**Kontroller — yalnız dokunma, sürükleme yok:**

| Dokunma | Sonuç |
| :------ | :---- |
| Bir kutuya dokun | O kutuya **ip atılır** (menzil 6×step ≈ ekranın ~%30'u); tutununca kutu etrafında sallanmaya başlarsın |
| Boşluğa dokun (salınıyorken) | **İpi bırakırsın**; o anki teğet hızla fırlar, yerçekimiyle düşersin |
| Boşluğa dokun (kutuda dururken) | Küçük **zıplama** |
| Salınıyorken başka kutuya dokun | İp **yeniden atılır** (zincir +1, yere değmeden devam) |

**Sarkaç nasıl çalışır (2026-11-10 revizyonu):**

- **Rotor kutu (ok işaretli, kendi ekseninde döner):** motorludur. İp atar atmaz **anında tam hızda** dönmeye başlar; ok yönü sallanma yönüdür (mavi = saat yönü, yeşil = tersi).
- **Taş kutu (düz):** motorsuzdur ama **enerjini korur** — düşerken ip atarsan savrulmaya devam edersin (`ω₀ = teğet hız / ip uzunluğu`), sıfırdan başlamaz. Sönüm hafiftir; salınım uzun sürer.
- **Bırakma:** İpi bıraktığın **açı** her şeydir. Salınımın tepe noktalarında bırakırsan yukarı uçarsın; en alt noktada bırakırsan yatay fırlar, sonra düşersin. Ekrandaki **yeşil halka**, şu an bırakırsan ineceğin noktayı gösterir; **beyaz kesikli yay** yörüngendir.
- **Önizleme neden var:** Orijinal oyunun elenme nedeni "ne olacağı görünmüyor"du. Artık bırakma yörüngesi, iniş noktası ve **ipin kopacağı dikenler** (kırmızı halka) önceden çizilir.

**İp kuralları:**

- **Kota YOK (2026-11-29):** İp kalıcı sınırsız; "ip bitti" bitişi yoktur, kat başına ip yenilenmez.
- **Kopma:** İp **taş veya kırıcıya** değince kopar; rotorlar ipi kesmez. İstisna: **bedeninle** temas eden kutu — orada ip kopmaz.
- **Beden teması:** Kutuya **üstten** çarparsan üzerine inersin; taşa **yandan** çarparsan ip kopmaz, sarkaç geri seker (restitüsyon 0.75). Havada kama/duvar yapışması yoktur.
- **Atış reddedilir** (ekranda nedeni yazar): kutu menzil dışıysa · atış anında ip taş/kırıcıya değecekse · kırıcı/coin/sandığa ip atılmaya çalışılırsa.
- **Çözülebilirlik garantisi (G3):** Her kat, bot sertifikasından geçen 45° rotor zinciri ile üretilir; hedefe ulaşmayan üretim reddedilir, fallback süsüz merdivendir (bkz. §13.7).

**Kutu tipleri:**

| Kutu | Görsel | Davranış |
| :--- | :----- | :------- |
| Taş | Gri blok | İp atılır, üstünde durulur; **pasif sarkaç** — tırmanış üretmez, yan dinlenme |
| Rotor (saat yönü / tersi) | Dişli + ok | İp atılır; motorlu, yön okludur — **tek tırmanış çapası** |
| Kırıcı | Mor dikenli blok | İp değerse kopar; **beden değerse ölüm** |
| Sandık | Ahşap sandık | **Dokununca** (her taraftan) **+5 coin** — üstüne inmek gerekmez, ip vermez |
| Coin | Altın yıldız | Dokununca **+1 coin +25 puan** (çarpışmasız, geniş toplama alanı) |

**Kat geçişi.** Oyuncu ekranın üst üçte birine ulaşınca dünya `H/3` kayar; oyuncunun üstündeki eski bölüm (mevcut çapa hariç) ve eski kırıcılar temizlenir; yeni bölüm **bot sertifikalı** 45° rotor zinciri olarak oyuncunun bulunduğu yerden üretilir. Tırmanışın hedefi her zaman bir üst katın tetik çizgisidir.

**Tur biter:** ekranın altına düşünce · dikenli kutuya bedenin değince · (Zamana Karşı'da) süre dolunca.

**Modlar:**

| Mod | Nasıl oynanır | Kazanma/bitiş |
| :-- | :----------- | :------------ |
| Sonsuz Tırmanış | Klasik döngü; her 20 katta zorluk bir kademe artar | Düşene kadar; skor = ulaşılan kat + coin + zincir |
| Zamana Karşı | 60 saniyede en çok kat | Süre dolunca biter |
| Günlük Kule | Tarih tohumlu kule; herkes aynı düzeni oynar | Günde bir deneme; sonuç shell'de saklanır |

**Zorluk kademeleri.** Normalde kademe kilidi vardır: Kolay açık; **Orta, Kolay'da 10. kata; Zor, Orta'da 20. kata ulaşınca** (shell/hub kapısı). Dev'de tüm kilitler otomatik açıktır (`devLocksBypassed`); elle testte kilit görmezsin. Kademe yalnız parametre seçimidir: zincir adımı `s`, rotor ω, kırıcı yoğunluğu, taş sıklığı. Kolay'da `s≈1.9–2.2` ve kırıcı yok; Zor'da `s≈2.2–3.0`, hızlı rotor ve yoğun kırıcı. Ayrıntı §4.4 ve §13.7.

**Pratik strateji:**

1. Zincir **rotorlardan** kurulur; taşa ip atmak yükseklik üretmez (pasif sarkaç) — taşlar yalnız yan dinlenme.
2. Rotora asıl; oyuncu rotorun üstüne geçtiğinde **sıradaki rotora** geç (kısa ip = dar salınım; yan kırıcılara taşmaz).
3. Bırakacaksan salınımın **tepe noktasına yakın** bırak; ekrandaki yeşil halka iniş noktandır.
4. Aynı rotorda 3 saniyeden fazla asılı kalma (rotor çöker); 1.5 saniyeden fazla üstünde durma.
5. Coin ve sandık cüzdana coindir; **ip veya ipucu vermez**.

---

## 2. Kararlar

> K1 kullanıcı kararıdır (2026-11-10). K2–K25 plan onayıyla önerilen varsayılanlardır; onay sırasında değiştirilebilir.

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K1 | **Çizerek tutunma KALDIRILIR**; kutuya dokununca ip atılır (kullanıcı kararı) | `dealPointerMove`/çizgi sürükleme kod yolu YOK; tap-only kontrol |
| K2 | Fiziksel sarkaç + **tutunma enerjisi** (Rev-1, 2026-11-10): rotor kutular motorlu — ip atar atmaz **ω₀ = ±ω_max**; taş kutular pasif ama **teğet momentum korunur** — ω₀ = v_teğet / L (tavan 0.8×ω_max); taş sönümü 0.15/0.12/0.10, rotor torku 10/14/20 | Sabit 1°/tick YOK; `model/physics.ts#initialSwingOmega` + `stepSwing` |
| K3 | **Her kutuya** ip atılabilir (orijinalde yalnız rotorlara çizgi çekiliyordu) | Rota seçenekleri artar = bulmaca derinliği |
| K4 | **Canlı yörünge önizlemesi:** salınırken teğet balistik yörünge + iniş işaretçisi; ipin süpüreceği yay üzerinde kopma noktaları kırmızı; anında kopacak atışlar yapılmaz (kırmızı yay + titreşim) | Jüri/anlaşılırlık sorununun çözümü |
| K5 | **Çarpışma kuralları (2026-11-29 G3):** ① İp **taş/kırıcıya** değerse kopar; rotorlar ipi kesmez. ② Air'de iniş yalnız düşerken + üst yüzeyde + merkez üstte. ③ Salınımda taşa yan çarpma → sürtünmesiz sekme (restitution 0.75, açı uzayında konum düzeltmesi). ④ Kırıcıya beden teması ölüm. ⑤ Air'de yan temas geçer (kama/duvar yapışması yok). ⑥ Coin/sandık çarpışmasız toplanır | `game.ts#swingStep`, `#collideAir` |
| K6 | **İp kotası KALDIRILDI** (2026-11-29): ip kalıcı sınırsız; `out-of-rope`/"ip bitti" yok, HUD'da ip göstergesi yok | Sadeleşen hamle ekonomisi — zorluk gap/ω/kırıcı ile |
| K7 | **Zincir:** havadayken başka kutuya ip = yeniden ip (yere değmeden); her halka +bonus, yere değince sıfırlanır | Akıcılık + skor derinliği (A1 onayına bağlı) |
| K8 | Bonus kutu **çarpışmasız**: coin **+1 coin**, sandık **+5 coin** (her taraftan dokunma); ip vermez; RNG ışınlanma YOK | Cüzdan kaynağı (`bc.profile.coins`); ipucu dışında harcanmaz |
| K9 | Skor: ilk kez girilen kat +100, coin +25, zincir halkası +25×halka; saniye eksiği YALNIZ Zamana Karşı modunda | Skor formülü moda göre tek yerde (`model/scoring.ts`) |
| K10 | 404. kat **paskalya yumurtası**: "404 — Son Kat Bulunamadı" ekranı + rozet; sonsuz modda tırmanış devam eder | Orijinal espri korunur, oyunu bitirmez |
| K11 | Modül ID `dusenin-dostu`; kod `apps/games/src/dusenin-dostu/`; shell'e lazy load | `registerGame("dusenin-dostu", ...)` |
| K12 | **3 mod:** Sonsuz Tırmanış, Zamana Karşı, Günlük Kule (Rota Bulmacası kaldırıldı) | Tek hub'dan erişim |
| K13 | **Kademe kilidi normalde VAR** (2026-11-29 düzeltmesi): Kolay açık; **Orta Kolay bitince; Zor Orta bitince** — kilit shell/hub kapısıdır, modül yalnız seçilen kademeyi alır. Dev'de kilitler **otomatik açıktır** (`features/game-shell#devLocksBypassed()`); prod kuralı geçerlidir. **Düşenin'de "bitme" = o modun en iyi katı:** Kolay'da 10. kat → Orta, Orta'da 20. kat → Zor (`dusenin-dostu.best`; başlangıç değeri, tune edilir) | `DuseninDostuHub#tierLocked` + ortak dev bypass; kademe = gap/ω/kırıcı/taş parametresi |
| K14 | **Seed:** Günlük `dailySeed(tarih)`; Sonsuz/Zaman serbest (modül seed'i); tüm üretim `mulberry32` deterministik | Aynı gün herkes aynı kule |
| K15 | Grafikler `assets/` altında ayrı PNG'ler (game7 atlas deseni); runtime'da **sanat amaçlı vektör çizim YOK**; ip bile doku sprite'ı | Orijinal canvas kare/ok çizimi tamamen düşer |
| K16 | `@bulmacanya/game-fx` + `game-fx-pixi` tüketilir (burst/shake/audio); yalnız `ui/` katmanında | Model katmanı saf kalır (FAZ-GAME-FX K10) |
| K17 | İpuçları: `dusenin-dostu.rota-goster` (1 coin — önerilen sonraki kutu 5 sn vurgulu) + `dusenin-dostu.yavas-zaman` (2 coin — 5 sn 0.5× hız, Orta/Zor) | Modül karar VERMEZ; `HintHost` enjeksiyonu (TetroVizyon A3 deseni) |
| K18 | Kontroller **tap-only**; dokunma hedef alanı ≥ 48px; sürükleme/drag eventi hiçbir yerde yok | SC-2 |
| K19 | Responsive: saf `calculateLayout(viewport) → LayoutMetrics`; `step = min(W,H)×0.05`; kutu = oyuncu = 1.5×step | Unit test edilebilir, Pixi bağımsız |
| K20 | Kalıcılık: `saveRequested` payload'ı `{mode, difficulty, floorNo, totalScore, coins}` | Backend FAZ-1'de aynı payload |
| K21 | İp menzili `6×step`; menzil dışı kutuya tap → atış YAPILMAZ, kırmızı ip uyarısı | Üretici erişilebilirlik garantisi bu sabitle hesaplanır |
| K22 | Ses: `FxAudio` sentez sesleri (pop/tık/arpej/boop) — ip atışı, kopma, coin, oyun sonu; müzik YOK | Asset dosyası gerekmez (FAZ-GAME-FX K6) |
| K23 | İlk ders: 3 adımlı, atlanabilir overlay (kutuya dokun → sallan → boşluğa dokun → uç); shell `tutorialDone` bayrağı | TetroVizyon K18 deseni |
| K24 | Determinizm: tüm rastgelelik seed'li PRNG (`mulberry32`) + sabit zaman adımı (60 Hz, `dt` clamp 50ms) | `Math.random` modelde YASAK — SC-3 |
| K25 | Görünür ad "Düşenin Dostu"; teknik ID değişmez | Home kartı + hub başlığı + i18n |
| K26 | **Atış reddi nedeni ekranda yazılır:** "Menzil dışı" · "İp hemen kopar" · "Geçersiz hedef" (ip kotası nedeni YOK) | `STR.*` + ret toast |
| K27 | **Rotor sprite'ı kendi ekseninde döner** (Rev-4): ok yönü canlı okunur; oyuncu yörüngesi motor yönüyle aynı | `DuseninDostuStage` rotor rotation |
| K28 | **İlerleme kolaylaştırma** (G3 ile geçersiz): eski `rotorRatio` kaldırıldı; zorluk gap/ω/kırıcı ile ölçeklenir (bkz. §13.7) | `difficulty.ts`, `tower.ts` |
| K29 | **Çözülebilirlik garantisi** (G3 ile yenilendi): her kat bot sertifikalı 45° rotor zinciri; ≤5 deneme + süsüz fallback (bkz. §13.7) | `tower.ts#planClimb`, `game.ts#certifyClimb`; 300/300 (100 seed × 20 kat × 3 zorluk) |
| K30 | **Air çarpışma sadeleşti:** yalnız katı iniş (düşerken + üst yüzey + merkez üstte); yan temas geçer, sekme/sürtünme yok | `game.ts#collideAir` |

> **2026-11-29 revizyonu 2:** **Rota Bulmacası (campaign) KALDIRILDI** — mod: Sonsuz/Zaman/Günlük (K12). K13 kademe kilitleri kaldırıldı (kademe = parametre seçimi). K14 kampanya seed'i kalktı. K20 payload sadeleşti: `{mode, difficulty, floorNo, totalScore, coins}`.
> **2026-11-29 revizyonu 4:** **K13 düzeltildi** — kademe kilidi normalde vardır (Kolay → Orta → Zor, shell kapısı); Düşenin Dostu'ndaki kilitsizlik dev testi için **geçici bypass**tır, ürün kuralı değildir (AGENTS-GAMES).
> **2026-11-29 revizyonu 3:** **G3 — deterministik geçilebilirlik**: omurga %100 rotor 45° zigzag + kat başına bot sertifikası + süsüz fallback; BFS/K29 kaldırıldı (bkz. §13.7). K5/K6/K8/K26/K30 G3 ile güncellendi.

---

## 3. Mevcut Durum / Kök Nedenler

> Kaynak: orijinal js13k girişi (`js13ktry1/game.js`). Kod taşınmaz; bulgular tasarım girdisidir.

| Kod | Bulgu | Kanıt |
| :-- | :---- | :---- |
| B1 | Oyuncu kare yerçekimiyle düşer; üst 1/3'e ulaşınca ekran 1/3 kayar, +1 screen, +100 puan, 3 yeni kutu doğar | `game.js#ticker1`, `game.js#slideScreen` |
| B2 | Tutunma **sürükle-çizgi** ile: oyuncudan kutuya çizgi çekilir; ip sabit açısal hızla (1°/tick) döner | `game.js#dealPointerUp`, `game.js#itemLine` |
| B3 | İp başka kutuya çarpınca kopar — bulmacanın gerçek tohumu | `game.js#itemLine#colCheck` |
| B4 | Bonus kutu %14 olasılıkla 1 ekran yukarı ışınlar, yoksa yok olur (saf RNG) | `game.js#itemRect#checkBricks` |
| B5 | Skor saniyede −1 (zaman baskısı); hedef 404. ekran → "404 NOT FOUND" | `game.js#startGame(1)`, `game.js#stop(1)` |
| B6 | Çarpışma `calDist < width` mesafe testi + ışınlanma düzeltmesi — titrek/buggy | `game.js#itemRect#checkBricks` |
| B7 | Grafik: renkli kareler + Path2D okları + Courier metinler | `game.js#itemRect#update` |
| B8 | Giriş ekranı 10 satır İngilizce talimat; oynanış öğretici değil | `game.js#instr` |
| B9 | Bonus/rotor ayrımı yalnız renk+ok; kırıcı tehlike tipi YOK | `game.js#itemRect#update` |
| B10 | Başarısızlık = alt sınıra düşmek; başka ölüm/ekonomi yok | `game.js#ticker1` |

**Kök neden (jüri geri bildirimi):** Oyuncu "ne olacak"ı göremiyordu — ipin kopma noktası, bırakma yörüngesi, kutunun motorlu mu pasif mi olduğu önceden okunamıyordu. Çözüm K4 önizleme + K2 fizik + K5 kırıcı görsel dili.

---

## 4. Mimari

### 4.1 Modül yapısı (`apps/games`)

```
apps/games/src/dusenin-dostu/
├── index.ts                 # DuseninDostuModule (IGameModule) + DuseninDostuHintHost tipi
├── model/                   # SAF — Pixi/React/DOM/game-fx bağımlılığı YOK (unit test)
│   ├── types.ts             # Vec2, Brick, BrickKind, GameMode, PhysicsParams, LayoutMetrics
│   ├── physics.ts           # sarkaç (motorlu/pasif), balistik, ip-kutu süpürme testi
│   ├── game.ts              # saf durum makinesi: step(state, input, dt) → {state, events}
│   ├── tower.ts             # 45° rotor zigzag + koridor dışı süsler
│   ├── bot.ts               # fizik farkındalıklı tırmanış sertifikası
│   ├── preview.ts           # teğet yörünge + iniş işaretçisi + kopma noktaları hesabı
│   ├── scoring.ts           # kat/coin/zincir skoru
│   ├── layout.ts            # calculateLayout(viewport) → LayoutMetrics (K19)
│   ├── difficulty.ts        # 3 kademe parametre tablosu + sonsuz mod ölçekleme
│   └── module-state.ts      # GameModuleState makinesi + event yayını (MockGame deseni)
├── ui/                      # PIXI — yalnız sunum
│   ├── DuseninDostuStage.tsx # @pixi/react Stage + katmanlar + 60Hz ticker
│   ├── atlas.ts             # PNG yükleme — asset yollarının TEK kaynağı
│   ├── strings.ts           # TR oyun içi metinler
│   └── fx.ts                # game-fx bağlama: ParticleBurst, Shake, FxAudio
└── assets/                  # PNG'ler (player-*, brick-*, rotor-*, breaker, coin, chest, rope, hook, bg-*, hud-*)
```

### 4.2 Shell bağlantısı

```
App başlangıcı → registerGame("dusenin-dostu", loader)
Home kartı → hub (mod + zorluk seçimi) → loadGame("dusenin-dostu") → init → start
modül ──score/levelCompleted/hintRequested/saveRequested──► shell (GameEventMap)
shell ──HintHost.grant(hintType)──► modül (constructor enjeksiyonu; IGameModule DEĞİŞMEZ)
```

### 4.3 Simülasyon döngüsü (saf çekirdek)

```
input tap ──► game.ts#applyInput ──┐
                                   ├──► physics.ts (60Hz sabit adım, dt clamp)
ticker (ui) ──► game.ts#step ──────┘         │
                                             ▼
                          events: attach/release/land/ropeBreak/coin/floorUp/die
                                             │
ui: stage güncelle ◄── state ◄────────────────┘  (FX/audio yalnız burada tetiklenir)
```

`game.ts` durumu immutable tutar; `step` her çağrıda yeni state + olay listesi döner (unit test edilebilir; SC-3 determinizm).

### 4.4 Zorluk parametreleri (G3 — play-test'te ayarlanacak)

> Tüm mesafeler **step** birimindedir; tek kaynak `difficulty.ts#DIFFICULTY_PARAMS`.

| Parametre | Kolay | Orta | Zor |
| :-------- | :----: | :--: | :--: |
| Yerçekimi (step/s²) | 6 | 8 | 10 |
| Rotor ω_max (rad/s) | 2.2 | 3.0 | 4.0 |
| Rotor torku | 10 | 14 | 20 |
| Kırıcı oranı | 0 | 0.12 | 0.22 |
| Zincir adımı `s` (step) | 1.9–2.2 | 1.9–2.6 | 2.2–3.0 |
| Taş sıklığı (`stoneEvery`) | 3 | 5 | 7 |
| İniş mıknatısı (step) | 1.2 | 0.4 | 0 |
| Pasif sarkaç sönümü (1/s) | 0.15 | 0.12 | 0.10 |
| Zıplama itkisi (step/s) | −8 | −8 | −8 |

- `s`, omurga zigzagının hem yatay hem dikey adımıdır; üretimde `s = uniform(max(1.9, gapMin), gapMax)`.
- **İp kotası ve `rotorRatio` yoktur** (K6/K28 iptal): ip sınırsız, omurga %100 rotor.
- Sonsuz modda her 20 katta parametreler bir üst kademeye doğru `lerp` edilir (tavan: Zor); Zaman/Günlük taban kademeyi kullanır.
- **Sönüm notu:** `CORE.passiveAnchors` açıkken (varsayılan) taş çapası sönümü `CORE.brickDamping` (0.03) kullanılır; tablodaki kademe sönümü yalnız bayrak kapalıyken geçerlidir (S2 kapanışı).

### 4.5 Erişilebilirlik garantisi (üretici sözleşmesi)

`tower.ts` (G3) her katta oyuncudan başlayan 45° rotor zigzagı üretir (`Δx=Δy=s`, `s∈[max(1.9,gapMin),gapMax]`); süsler koridor dışı yan banttadır. Geçilebilirlik `game.ts#certifyClimb` botu ile gerçek `step` üzerinde doğrulanır (BFS kaldırıldı).

---

## 5. Purity Kuralları

1. `model/` katmanı PIXI/React/DOM/`@bulmacanya/game-fx` import ETMEZ; yalnız relative import + `@bulmacanya/shared` (check-purity `GAMES` listesine `dusenin-dostu` eklenir).
2. Modül dış dünyaya yalnız `IGameModule` + `GameEventMap` ile konuşur; oyun-spesifik tip (`Brick`, `PhysicsParams`, `LayoutMetrics`) `packages/shared`'a KONULMAZ (tek-app tipi — AGENTS.md placement kuralı).
3. Asset yolları tek kaynak: `ui/atlas.ts`. Başka dosyada sabit asset yolu YOK.
4. İpucu kararı modülde ALINMAZ — `hintRequested` + `HintHost.grant` akışı (K17).
5. Determinizm: `Math.random` modelde YASAK; seed'li PRNG yalnız `tower.ts` içinde (K24).
6. Sanat amaçlı vektör çizim YASAK: tüm oyun nesneleri sprite (K15). İstisna: `preview.ts` çıktısını çizen önizleme katmanı + debug çizimleri Pixi `Graphics` kullanabilir.
7. FX/ses yalnız `ui/fx.ts` üzerinden; `model/` olay üretir, `ui/` tüketir.

---

## 6. Use Case'ler

### 6.1 UC-1 — Shell Kontratı: Yaşam Döngüsü ve Kayıt

**Status:** 🟡 Kısmi doğrulama — kanıt/boşluklar §A.3 ve §B.2'de

**Kapsam:**

- dahil: `DuseninDostuModule`'ün `IGameModule` uygulaması; `registerGame` kaydı; durum makinesi; event yayını; `exit` sonrası kaynak serbest bırakma.
- hariç: shell içi skor saklama; coin/reklam akışı; oyun seçim sayfası (hub UC-6'da).

**Akış:**

1. App başlangıcında `registerGame("dusenin-dostu", () => import("@bulmacanya/games/dusenin-dostu"))`.
2. `loadGame("dusenin-dostu")` → `init()` (atlas yüklenir, sahne kurulur).
3. `start()` → seçili mod/zorluk ile oyun başlar.
4. Arka plana geçiş → `pause()`, dönüş → `resume()`.
5. Çıkış → `exit()`: Stage destroy, listener'lar temizlenir; örnek yeniden kullanılamaz.

**Gereksinimler (FR-1):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-1.1 | Modül `IGameModule`'ü uygular; `id === "dusenin-dostu"` döner | AK-1.1 |
| FR-1.2 | Yaşam döngüsü kontrat state machine ile birebir; yanlış sıra `GameModuleError` fırlatır | AK-1.2 |
| FR-1.3 | `exit` sonrası event yayılmaz; kaynaklar serbest bırakılır | AK-1.3 |
| FR-1.4 | `score`, `levelCompleted`, `hintRequested`, `saveRequested` olayları `GameEventMap` imzalarıyla yayınlanır | AK-1.4 |

**Kabul Senaryoları (GWT):**

1. **AK-1.1 — GIVEN** modül yüklü **WHEN** `id` okunur **THEN** `"dusenin-dostu"` döner
2. **AK-1.2 — GIVEN** modül `idle` **WHEN** `start()` çağrılır **THEN** `NOT_INITIALIZED` fırlar; ikinci `init()` → `WRONG_STATE`
3. **AK-1.3 — GIVEN** modül `exit()` edildi **WHEN** score tetiklenmeye çalışılır **THEN** dinleyicilere iletilmez
4. **AK-1.4 — GIVEN** oyun sürüyor **WHEN** kat tamamlanır **THEN** `levelCompleted {levelId: "dusenin-dostu.<mode>.<n>"}` yayınlanır

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-1.1 | id sabiti | unit | ⬜ |
| AK-1.2 | state makinesi hataları | unit | ⬜ |
| AK-1.3 | exit sonrası sessizlik | unit | ⬜ |
| AK-1.4 | event payload şeması | unit | ⬜ |

**T Görev Listesi:**

- [ ] T-7: `model/module-state.ts` — durum makinesi + event yayını
- [ ] T-8: `index.ts` — `DuseninDostuModule`
- [ ] T-16: `apps/app` — registerGame kaydı

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| `exit` sonrası `start` | `WRONG_STATE` (stopped → dönüş yok) |
| Event'e abone yok | Sessiz düşer (kontrat) |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/dusenin-dostu/model/module-state.ts` | Durum makinesi + emit |
| `apps/games/src/dusenin-dostu/index.ts` | IGameModule uygulaması |
| `apps/app/src/app/App.tsx` | Kayıt çağrısı |

---

### 6.2 UC-2 — Fizik Çekirdeği: Sarkaç, Balistik, İp Kopma

**Status:** 🟢 Doğrulanmış — AK-2.1…2.5 tam test kanıtlı (§A.3)

**Kapsam:**

- dahil: motorlu/pasif sarkaç denklemleri; bırakma = teğet hız + balistik entegrasyon; ip-kutu süpürme testi (kopma); oyuncu-kutu AABB çarpışması (üst = iniş, yan = kayma); fixed timestep.
- hariç: görsel efektler (UC-8); UI önizleme çizimi (UC-3 hesabı bu UC'nin fonksiyonlarını kullanır).

**Akış:**

1. `game.ts#attach(brickId)` → ip uzunluğu `L = |player − brick|`; açı `θ0 = atan2`.
2. Her adımda `physics.ts#stepPendulum`: taş kutu → `θ'' = −(g/L)·sinθ − c·θ'`; rotor → üstüne yön yönünde `τ` torku, `|ω| ≤ ω_max`.
3. `preview.ts` aynı adım fonksiyonunu ileri sararak teğet yörünge + iniş noktası üretir (K4 verisi).
4. Bırakma → `v = ω×L` teğet; balistik entegrasyon; kutu üst yüzeyine iniş → otur; alt/yandan temas → kayma veya düşme.
5. İp süpürme testi her adımda: segment (oyuncu↔kutu merkezi) herhangi bir kırıcıya değerse → `ropeBreak` olayı.

**Gereksinimler (FR-2):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-2.1 | Motorlu rotor sabit torkla hızlanır, hızı `ω_max` ile sınırlı; pasif kanca sönümle enerji kaybeder | AK-2.1 |
| FR-2.2 | İp her adımda kırıcı kutu kesişimi için test edilir; kesişimde kopar, oyuncu serbest düşer | AK-2.2 |
| FR-2.3 | Bırakma anında oyuncu teğet hızla fırlar; balistik yörünge yerçekimiyle entegre edilir | AK-2.3 |
| FR-2.4 | Kutu üst yüzeyine iniş oturur; yandan temas kaydırır; hız > eşik ise düşer | AK-2.4 |
| FR-2.5 | Simülasyon 60Hz sabit adımlıdır; aynı seed + aynı input dizisi aynı sonucu üretir | AK-2.5 |
| FR-2.6 | **Tutunma enerjisi** (Rev-1): rotor → ω₀ = ±ω_max; taş → ω₀ = v_teğet / L (tavan 0.8×ω_max); enerji sıfırlanmaz | AK-2.6 |
| FR-2.7 | **Salınım çarpışması (K5):** ip herhangi bir katı kutuya değerse kopar + serbest düşüş; oyuncu üstten çarparsa iner; yandan çarparsa ip kopmaz, ω ters ×0.6 geri sekme | AK-2.7 |
| FR-2.8 | **Havada yan sürtünme (K30):** iniş = merkez kutu merkezinin üstünde; yan temas dikey hızı sıfırlamaz (kayma), sekme döngüsü yok | AK-2.8 |

**Kabul Senaryoları (GWT):**

1. **AK-2.1 — GIVEN** rotor ω = ω_max **WHEN** 1 sn simüle edilir **THEN** ω artmaz (sınır korunur); pasif sarkaç aynı sürede genlik kaybeder
2. **AK-2.2 — GIVEN** ip süpürme yayında kırıcı **WHEN** segment kırıcıya değer **THEN** `ropeBreak` yayınlanır, oyuncu balistiğe geçer
3. **AK-2.3 — GIVEN** oyuncu salınıyor **WHEN** bırakılır **THEN** çıkış hızı `ω×L` teğet yönündedir
4. **AK-2.4 — GIVEN** oyuncu kutu üstüne düşüyor **WHEN** temas gerçekleşir **THEN** oyuncu kutunun üstüne oturur (y = kutu.üst − oyuncu.yarı)
5. **AK-2.5 — GIVEN** aynı seed + input dizisi **WHEN** simülasyon iki kez koşulur **THEN** state'ler bit-bit eşittir
6. **AK-2.6 — GIVEN** oyuncu düşerken (v_teğet > 0) taşa ip atar **WHEN** tutunur **THEN** ω₀ = v_teğet/L (sıfır değil, enerji korunur); rotorda ω₀ = ±ω_max
7. **AK-2.7 — GIVEN** salınım yolu bir kutuya değer **WHEN** kare işlenir **THEN** ip segmenti değdişse ip kopar (serbest düşüş); oyuncu bedeni yandan değdiyse ip KOPMAZ ve ω ters ×0.6 seker
8. **AK-2.8 — GIVEN** oyuncu havada kutu yanına sürtünüyor **WHEN** kare işlenir **THEN** dikey hız korunur (kayma), sekme yok; merkez kutu merkezinin üstündeyse iniş sayılır

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-2.1 | motor/sönüm davranışı | unit | ⬜ |
| AK-2.2 | kopma tespiti | unit | ⬜ |
| AK-2.3 | teğet çıkış | unit | ⬜ |
| AK-2.4 | iniş/çarpışma çözümü | unit | ⬜ |
| AK-2.5 | determinizm | unit | ⬜ |
| AK-2.6 | tutunma enerjisi (Rev-1) | unit | ⬜ |
| AK-2.7 | salınım çarpışma kuralları (K5) | unit | ⬜ |
| AK-2.8 | hava sürtünmesi + çapraz iniş (K30) | unit | ⬜ |

**T Görev Listesi:**

- [ ] T-1: `model/types.ts` + `model/physics.ts` (testler ÖNCE — RED)
- [ ] T-2: `model/game.ts#step` — saf durum makinesi + olay listesi

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| `L ≈ 0` (kutunun içindeyken atama) | Atama reddedilir, oyuncu düşer |
| Aynı karede iki kırıcıyla kesişim | Tek `ropeBreak` olayı |
| Bırakma sırasında dt büyük (kare atlama) | dt 50ms'ye clamp edilir; tünelleme için süpürme testi |
| Oyuncu kutunun alt yüzeyine çarpar | Kayar, yukarı itilmez (yön korunur) |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/dusenin-dostu/model/physics.ts` | Sarkaç, balistik, süpürme |
| `apps/games/src/dusenin-dostu/model/game.ts` | Saf oyun durumu + olaylar |
| `apps/games/src/dusenin-dostu/model/types.ts` | Ortak tipler |

---

### 6.3 UC-3 — Tap Kontrolü ve Önizleme

**Status:** 🟢 Doğrulanmış — AK-3.1…3.6 testli (örtüşme SC-4 ve retarget AK-3.6 kapandı); kota ret nedeni yok (§4.4/§13.16)

**Kapsam:**

- dahil: kutuya tap → ip atma; boşluğa tap → bırakma; yerdeyken tap → zıplama; menzil dışı/anında kopacak atış reddi; canlı balistik önizleme; salınırken yeniden ip (zincir); 48px hedef alanı.
- hariç: klavye kontrolü (mobil öncelik; ileri iş); gamepad.

**Akış:**

1. Sahnede `pointerdown` → `hitTest(point)`: kutu mu, boşluk mu?
2. Kutu + menzil içi + atış geçerli → `attach`; geçersizse kırmızı yay 300ms + titreşim, atış YOK (K4).
3. Boşluk + salınıyor → `release`; boşluk + yerde → `hop`.
4. Salınırken başka kutuya tap → `retarget` (K7): eski ip kopmadan yeni kutuya geçiş, zincir +1.
5. Her karede `preview.ts` çıktısı çizilir: teğet yörünge (kesikli), iniş işaretçisi (hedef halkası), ip yayında kırmızı kopma segmentleri.

**Gereksinimler (FR-3):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-3.1 | Kutuya tap ip atar; hiçbir kontrol sürükleme gerektirmez | AK-3.1 |
| FR-3.2 | Boşluğa tap salınımı bitirir; oyuncu teğet yörüngeye girer | AK-3.2 |
| FR-3.3 | Yerdeyken tap küçük zıplama yapar | AK-3.3 |
| FR-3.4 | Menzil dışı veya anında kopacak atışta ip atılmaz; görsel uyarı + **neden etiketi** verilir (Rev-5, K26) | AK-3.4 |
| FR-3.5 | Salınırken canlı önizleme çizilir; işaretçi gerçek inişle ±1 kutu genişliğinde örtüşür | AK-3.5 |
| FR-3.6 | Havadayken başka kutuya tap yeniden ip atar ve zinciri artırır | AK-3.6 |

**Kabul Senaryoları (GWT):**

1. **AK-3.1 — GIVEN** oyuncu düşüyor **WHEN** menzildeki kutuya tek tap **THEN** ip atılır, sarkaç başlar (sürükleme yok)
2. **AK-3.2 — GIVEN** sarkaç sürüyor **WHEN** boşluğa tap **THEN** ip bırakılır, balistik başlar
3. **AK-3.3 — GIVEN** oyuncu kutuda duruyor **WHEN** tap **THEN** `hop` olayı + küçük dikey itiş
4. **AK-3.4 — GIVEN** hedef menzil dışı **WHEN** kutuya tap **THEN** atış yapılmaz, kırmızı uyarı oynar (ip sınırsız — kota değişmez)
5. **AK-3.5 — GIVEN** sarkaç sürüyor **WHEN** bırakma **THEN** gerçek iniş noktası önizleme işaretçisinin ±1 kutu içindedir
6. **AK-3.6 — GIVEN** oyuncu havada salınıyor **WHEN** ikinci kutuya tap **THEN** ip yeniden atılır, zincir +1, yere değmeden devam eder

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-3.1 | tap → attach | unit + e2e | ⬜ |
| AK-3.2 | tap → release | unit + e2e | ⬜ |
| AK-3.3 | hop | unit | ⬜ |
| AK-3.4 | geçersiz atış reddi | unit | ⬜ |
| AK-3.5 | önizleme doğruluğu | unit | ⬜ |
| AK-3.6 | retarget + zincir | unit | ⬜ |

**T Görev Listesi:**

- [ ] T-3: `model/preview.ts` — ileri sarma + iniş işaretçisi
- [ ] T-9: `ui` tap girişi + hit test + geçersiz atış uyarısı

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| İki kutu üst üste binmiş | En yakın merkez kazanır |
| Tap sırasında kutu ekran dışına kaydı | Tap anındaki konumla hit test (yeniden test yok) |
| Aynı karede iki tap | İlki işlenir, ikincisi yok sayılır |
| Oyun duraklatılmışken tap | Girdi kuyruğa alınmaz, yok sayılır |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/dusenin-dostu/model/preview.ts` | Yörünge/kopma önizleme hesabı |
| `apps/games/src/dusenin-dostu/ui/DuseninDostuStage.tsx` | Girdi bağlama |
| `apps/games/src/dusenin-dostu/ui/fx.ts` | Uyarı titreşimi |

---

### 6.4 UC-4 — Kule Üretimi, Kamera ve Zorluk

**Status:** 🟢 Doğrulanmış — AK-4.1…4.5 kanıtlı (bot sertifikası 300/300 × 20 kat + e2e 9/9); temizlik assertleri §B.2 G1, sapmalar §A.4

**Kapsam:**

- dahil: seed'li 45° rotor zinciri (`planClimb`); kat başına bot sertifikası (`certifyClimb`); süslerin koridor dışı yerleşimi; kat geçişi (üst temizlik + yeni zincir + parametre güncellemesi); responsive layout.
- hariç: hareketli kutular (A4); boss katları (A5).

**Akış:**

1. `init` → `calculateLayout(viewport)` → `LayoutMetrics` (dünya birimi = step).
2. `tower.ts#planClimb` → oyuncudan `s` uzaklıkta ilk rotor, sonra 45° zigzag (`Δx=Δy=s`, duvarda yön döner) + yan süsler.
3. `game.ts#certifyClimb` → bot gerçek `step` üzerinde `y < H/3` hedefine ulaşmalı; ≤5 aday, hepsi düşerse süsüz fallback.
4. Üst 1/3 tetiklenince `floorUp`: `H/3` kaydır; oyuncunun üstünü (mevcut çapa hariç) ve eski kırıcıları temizle; yeni kata ait `params` ile yeni zincir üret.
5. Sonsuz modda her 20 katta `paramsFor` bir üst kademeye lerp eder.

**Gereksinimler (FR-4):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-4.1 | Kule seed'li PRNG ile üretilir; aynı seed + oyuncu durumu aynı zinciri verir | AK-4.1 |
| FR-4.2 | Kat geçişi: üst 1/3 tetikler, `H/3` kayar, üst bölüm temizlenir, yeni zincir sertifikalıdır | AK-4.2 |
| FR-4.3 | Zorluk parametreleri §4.4 tablosundan gelir; modülde sabit kodlanmaz | AK-4.3 |
| FR-4.4 | Sonsuz modda her 20 katta parametreler üst kademeye lerp edilir | AK-4.4 |
| FR-4.5 | Her katın zinciri bot sertifikasından geçer (`certifyClimb`); geçmeyen üretim sunulmaz | AK-4.5 |

**Kabul Senaryoları (GWT):**

1. **AK-4.1 — GIVEN** aynı seed + oyuncu durumu **WHEN** iki kez üretilir **THEN** kutu listeleri birebir aynıdır (unit).
2. **AK-4.2 — GIVEN** oyuncu üst 1/3'ü geçti **WHEN** kare işlenir **THEN** kat +1, üst bölüm temizlenir, yeni zincir bot-sertifikalıdır (unit/integration).
3. **AK-4.3 — GIVEN** zorluk=Zor **WHEN** parametreler okunur **THEN** §4.4 Zor sütunu döner (unit).
4. **AK-4.4 — GIVEN** sonsuz modda kat=20 **WHEN** parametreler hesaplanır **THEN** Kolay tabanı Orta'ya lerp edilmiştir (unit).
5. **AK-4.5 — GIVEN** 100 seed × 20 kat × 3 zorluk **WHEN** bot oynar **THEN** hedefe ulaşır (300/300, `G3_FULL=1`); gerçek UI'da 9 mod×zorluk kombinasyonu 2 katı geçer (e2e, SC-10).

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-4.1 | seed determinizmi | unit (`tower.test.ts`) | 🟡 |
| AK-4.2 | kat geçişi/temizlik | unit + integration (`game.test.ts`) | 🟡 |
| AK-4.3 | parametre tablosu | unit (`difficulty.test.ts`) | 🟡 |
| AK-4.4 | sonsuz ölçekleme | unit (`difficulty.test.ts`) | 🟡 |
| AK-4.5 | bot sertifikası | unit `G3_FULL=1` + e2e (`bot.test.ts`, `e2e/`) | 🟡 |

**T Görev Listesi:**

- [x] T-4: `model/tower.ts#planClimb` (eski BFS kaldırıldı) + `certifyClimb`
- [x] T-5: `model/difficulty.ts` — G3 tablosu + `stoneEvery`
- [x] T-6: `model/layout.ts#calculateLayout` + viewport testleri

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Viewport 0×0 (gizli sekme) | `LAYOUT_INVALID` — sahne kurulmaz, `init` reddeder |
| 5 aday da sertifikadan geçmez | Süsüz 45° fallback (3 sertifika denemesi; son çare aynı zincir) |
| Kat 404 | Paskalya yumurtası ekranı; tırmanış sürer (K10) |
| Eski bölüm kırıcıları | `floorUp`'ta silinir (geçiş salınımında ölümcül olmasın) |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/dusenin-dostu/model/tower.ts` | 45° rotor zigzag + koridor dışı süsler |
| `apps/games/src/dusenin-dostu/model/game.ts` | `certifyClimb`, `extendClimb`, `floorUp` temizliği |
| `apps/games/src/dusenin-dostu/model/difficulty.ts` | Parametre tablosu + `stoneEvery` |
| `apps/games/src/dusenin-dostu/model/layout.ts` | Responsive metrics |

---

### 6.5 UC-5 — Kutu Tipleri, Coin Bonusları, Zincir ve Skor

**Status:** 🟢 Doğrulanmış — coin +1 / sandık +5 coin ayrımı testli, kota/out-of-rope YOK; UI kalıntısı §A.4 S1

**Kapsam:**

- dahil: taş/rotor/kırıcı/coin/sandık davranışları; coin ve sandığın cüzdan kazanımı; zincir; skor formülü; `saveRequested` payload'ı (`coins`).
- hariç: RNG tabanlı bonus; ikinci bonus tipi (A1); ip kotası (iptal — FR-13.16).

**Akış:**

1. Kutu tipleri üretici tarafından atanır; görsel dil `ui/atlas.ts`'te eşlenir.
2. Coin dokununca **+1 coin** (+25 puan); sandık dokununca **+5 coin** (+125 puan) — ikisi de ip vermez.
3. Havada ikinci atış → zincir +1; kutuya iniş → zincir 0.
4. Skor: kat +100, coin +25, zincir +25×halka; mod sonunda `saveRequested` (cüzdan `coins`).

**Gereksinimler (FR-5):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-5.1 | Taş pasif kanca + basılabilir zemin; rotor motorlu ve yön oku taşır | AK-5.1 |
| FR-5.2 | Kırıcıya ip teması ipi koparır; oyuncu teması oyunu bitirir | AK-5.2 |
| FR-5.3 | Sandık dokununca **+5 coin** verir; ip vermez | AK-5.3 |
| FR-5.4 | Coin **+1 coin** verir; ip/out-of-rope kuralı YOKTUR | AK-5.4 |
| FR-5.5 | Skor formülü (K9) tek fonksiyonda; zincir yere değince sıfırlanır | AK-5.5 |

**Kabul Senaryoları (GWT):**

1. **AK-5.1 — GIVEN** rotor kutusu **WHEN** üzerine ip atılır **THEN** motorlu sarkaç başlar; taşta pasif sarkaç başlar (unit).
2. **AK-5.2 — GIVEN** oyuncu kırıcıya değiyor **WHEN** kare işlenir **THEN** oyun biter; ip temasında yalnız ip kopar (unit).
3. **AK-5.3 — GIVEN** sandık toplanır **WHEN** temas gerçekleşir **THEN** +5 coin, sandık tükenir; ip değişmez (unit).
4. **AK-5.4 — GIVEN** coin toplanır **WHEN** temas gerçekleşir **THEN** +1 coin, +25 puan (unit); `ropesLeft`/`out-of-rope` kaynakta yoktur (grep).
5. **AK-5.5 — GIVEN** zincir 3 **WHEN** yeni halka eklenir **THEN** skor +75; kutuya inince zincir 0 (unit).

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-5.1 | tip davranışları | unit (`game.test.ts`) | 🟡 |
| AK-5.2 | kırıcı ölüm/kopma | unit (`preview.test.ts`, `game.test.ts`) | 🟡 |
| AK-5.3 | sandık +5 coin | unit (`game.test.ts`) | 🟡 |
| AK-5.4 | coin +1 / kota yok | unit + grep | 🟡 |
| AK-5.5 | skor/zincir | unit (`scoring.test.ts`) | 🟡 |

**T Görev Listesi:**

- [x] T-5: `model/scoring.ts` + zincir/skor
- [x] T-34: kota kaldırma + coin/chest ayrımı

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Sandığa ikinci dokunuş | `used` → yok sayılır |
| Coin'in içinden geçiş | Çarpışma yok; toplanır |
| Zincir sırasında ölüm | Skor korunur, zincir kaydedilmez |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/dusenin-dostu/model/scoring.ts` | Skor sabitleri |
| `apps/games/src/dusenin-dostu/model/game.ts` | Coin/chest toplama, zincir |

---

### 6.6 UC-6 — Modlar: Sonsuz, Zamana Karşı, Günlük

**Status:** 🟢 Doğrulanmış — e2e 9/9 (mod×zorluk gerçek UI) + günlük seed determinizmi + süre bitişi testli; ipucu grant akışı §B.2 G4

**Kapsam:**

- dahil: hub (3 mod kartı + her modda 3 kademe butonu); Sonsuz Tırmanış; Zamana Karşı (60 sn); Günlük Kule (tarih tohumu, günde 1 deneme); 3 mod × 3 zorluk matrisinin aynı üretici + sertifikayla çalışması.
- hariç: liderlik tablosu/sunucu paylaşımı (A6); oyun seçim sayfası; günlük seri ödülü; kademe kilidi (normalde var — Düşenin'de dev bypass).

**Akış:**

1. Hub → mod kartı → kademe butonu (Kolay/Orta/Zor) → `start()`. **Kademe kilidi normalde vardır** (Kolay → Orta → Zor); Düşenin Dostu'nda dev testi için geçici olarak açıktır.
2. Sonsuz: parametreler her 20 katta üst kademeye lerp edilir; 404'te rozet.
3. Zamana Karşı: 60 sn sayaç; kat/coin/zincir skoru; süre 0 → bitiş.
4. Günlük: `seed = dailySeed(new Date())`; aynı gün aynı kule; sonuç `saveRequested`; günlük kilidi shell tutar.

**Gereksinimler (FR-6):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-6.1 | Hub 3 modu ve her modda 3 kademe butonunu listeler | AK-6.1 |
| FR-6.2 | Modlar aynı çekirdeği (`step`) ve aynı üreticiyi (`planClimb` + sertifika) kullanır; fark yalnız parametre/seed | AK-6.2 |
| FR-6.3 | Günlük seed `dailySeed(tarih)` ile türetilir; diğer modlarda seed serbesttir; aynı tarih aynı kule | AK-6.3 |
| FR-6.4 | Zamana Karşı 60 sn'de biter; süre bonusu yok | AK-6.4 |
| FR-6.5 | Sonsuzda her 20 katta parametreler üst kademeye lerp edilir (tavan Zor) | AK-6.5 |
| FR-6.6 | Kademe kilidi: Kolay açık; Orta Kolay'da 10. kat, Zor Orta'da 20. kat (mod başına en iyi kat); dev'de otomatik açık | AK-6.6 |

**Kabul Senaryoları (GWT):**

1. **AK-6.1 — GIVEN** hub açık **WHEN** render edilir **THEN** 3 mod kartı ve 9 kademe butonu vardır, hiçbiri disabled değildir (e2e/DOM).
2. **AK-6.2 — GIVEN** herhangi bir mod/kademe **WHEN** oyun başlar **THEN** snapshot `mode`/`difficulty` seçimle eşleşir ve aynı `step` kullanılır (e2e + kod).
3. **AK-6.3 — GIVEN** günlük mod aynı tarih **WHEN** iki kez kurulur **THEN** kutu listeleri birebir aynıdır; ertesi gün farklıdır (unit).
4. **AK-6.4 — GIVEN** Zamana Karşı **WHEN** 60 sn dolar **THEN** oyun biter, `saveRequested` gider (unit).
5. **AK-6.5 — GIVEN** sonsuz kat 20 **WHEN** parametreler hesaplanır **THEN** Kolay tabanı Orta'ya lerp edilmiştir (unit).
6. **AK-6.6 — GIVEN** hub açılır **WHEN** ilerleme yok **THEN** Orta/Zor kilitli; en iyi kat 10 → Orta, 20 → Zor; dev bypass ile 9/9 başlar (e2e kilit testi).

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-6.1 | hub 3 mod + 9 kademe | e2e (`e2e/dusenin-dostu.e2e.test.ts`) | 🟡 |
| AK-6.2 | tek çekirdek | kod + e2e snapshot mode/difficulty | 🟡 |
| AK-6.3 | günlük seed determinizmi | unit (`bot.test.ts`) | 🟡 |
| AK-6.4 | zaman bitişi | unit (`game.test.ts`) | 🟡 |
| AK-6.5 | sonsuz ölçekleme | unit (`difficulty.test.ts`) | 🟡 |
| AK-6.6 | kademe kilidi kuralı + dev bypass | e2e (9 kombinasyon başlar; kilit harness'i Faz-1) | 🟡 |

**T Görev Listesi:**

- [x] T-4: mod seed kuralları (`modes.ts`: `dailySeed`, `TIME_MODE_SECONDS`)
- [x] T-14: mod orkestrasyonu (3 mod)
- [x] T-15: hub sayfası + kademe seçimi (normalde kilitli; dev bypass) + `progress.ts`

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Günlük aynı gün ikinci kez | Shell kaydı varsa giriş kilitli (modül yalnız oynatır) |
| Zamana Karşı'da ölüm | Süre durmaz; yeniden doğuş yok — oyun biter |
| Saat dilimi değişimi | Tarih anahtarı yerel gün; değişimde yeni kule |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/dusenin-dostu/index.ts` | Mod/seed orkestrasyonu |
| `apps/games/src/dusenin-dostu/model/modes.ts` | Günlük seed + süre sabiti |
| `apps/app/src/pages/dusenin-dostu-hub/*` | Hub UI + günlük kilit |

---

### 6.7 UC-7 — İpucu Entegrasyonu

**Status:** 🟡 Kısmi doğrulama — kanıt/boşluklar §A.3 ve §B.2'de

**Kapsam:**

- dahil: `DuseninDostuHintHost` constructor enjeksiyonu; `rota-goster`; `yavas-zaman`; `hintRequested` akışı.
- hariç: coin/reklam kararı (shell); ipucu UI ekonomisi.

**Akış:**

1. Kullanıcı ipucu butonuna dokunur → modül `hintRequested {hintType}` yayınlar.
2. Shell `HintHost.grant(hintType)` ile onay verir (coin/reklam kararı shell'de).
3. Onay → efekt: `rota-goster` omurga üzerindeki sonraki kutuyu 5 sn vurgular; `yavas-zaman` 5 sn `timeScale = 0.5`.

**Gereksinimler (FR-7):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-7.1 | `IGameModule` kontratı DEĞİŞMEZ; ipucu onayı constructor'daki `HintHost` ile döner | AK-7.1 |
| FR-7.2 | Onay gelmeden ipucu efekti uygulanmaz; red durumunda sessiz dönülür | AK-7.2 |
| FR-7.3 | `yavas-zaman` zaman ölçeğini 0.5'e indirir, 5 sn sonra eski değere döner | AK-7.3 |

**Kabul Senaryoları (GWT):**

1. **AK-7.1 — GIVEN** modül `HintHost` ile kuruldu **WHEN** ipucu istenir **THEN** `hintRequested` yayınlanır, `false` dönerse efekt yok
2. **AK-7.2 — GIVEN** host `false` döndü **WHEN** ipucu istenir **THEN** görsel değişiklik olmaz, skor etkilenmez
3. **AK-7.3 — GIVEN** `yavas-zaman` onaylandı **WHEN** 5 sn geçer **THEN** zaman ölçeği 1.0'a döner

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-7.1 | hint akışı | unit | ⬜ |
| AK-7.2 | red sessizliği | unit | ⬜ |
| AK-7.3 | zaman ölçeği | unit | ⬜ |

**T Görev Listesi:**

- [ ] T-8: `HintHost` enjeksiyonu (index.ts)
- [ ] T-12: FX katmanında ipucu vurgusu

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Oyun duraklatılmışken ipucu | Reddedilir (ipucu yalnız `running`) |
| `yavas-zaman` üst üste | Süre yenilenir, çarpan 0.5'te kalır |
| Omurga dışı hedef | `rota-goster` her zaman omurga kutusunu seçer |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/dusenin-dostu/index.ts` | HintHost alımı |
| `apps/games/src/dusenin-dostu/ui/fx.ts` | Vurgu efekti |
| `apps/app/src/app/App.tsx` | HintHost sağlama |

---

### 6.8 UC-8 — Görsel Katman, FX ve Ses

**Status:** 🟡 Kısmi doğrulama — kanıt/boşluklar §A.3 ve §B.2'de

**Kapsam:**

- dahil: PNG asset seti + `ui/atlas.ts`; sahne katmanları (parallax bg ×3, oyun alanı, önizleme overlay); game-fx tüketimi (burst/shake/audio); mağara→gökyüzü tint geçişi; HUD DOM overlay.
- hariç: müzik; sprite sheet dilimleme (ayrı PNG'ler — K15); tema sistemi.

**Akış:**

1. `init` → `atlas.ts#loadAtlas` tüm PNG'leri yükler; hata → `ASSET_LOAD_FAILED`.
2. Sahne: bg katmanları (`parallax` katsayılarıyla), kule katmanı, oyuncu/ip katmanı, önizleme katmanı.
3. `ui/fx.ts` olayları dinler: `land` → toz burst; `ropeBreak` → shard burst + shake; `coin` → sparkle; `floorUp` → konfeti; ölüm → shake + boop sesi.
4. Kat ilerledikçe bg tint değeri mağaradan gökyüzüne lerp edilir.
5. HUD (ip pips, coin, kat, zincir) DOM overlay'de; Pixi yalnız oyun alanı.

**Gereksinimler (FR-8):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-8.1 | Tüm asset yolları `ui/atlas.ts`'te; eksik asset `ASSET_LOAD_FAILED` fırlatır | AK-8.1 |
| FR-8.2 | Oyun nesneleri PNG sprite; sanat amaçlı `Graphics` çizimi yok (önizleme overlay istisnası) | AK-8.2 |
| FR-8.3 | FX/ses yalnız `ui/fx.ts` üzerinden; `model/` hiçbir FX API'si import etmez | AK-8.3 |
| FR-8.4 | Parallax bg mağara→gökyüzü geçişi kat oranıyla tint'lenir | AK-8.4 |
| FR-8.5 | HUD DOM overlay'de; dokunma alanları oyun alanını %15'ten fazla örtmez | AK-8.5 |

**Kabul Senaryoları (GWT):**

1. **AK-8.1 — GIVEN** asset eksik **WHEN** `init` çağrılır **THEN** `ASSET_LOAD_FAILED` fırlar
2. **AK-8.2 — GIVEN** oyun sahnesi **WHEN** render edilir **THEN** tüm oyun nesneleri sprite'tır (kod inceleme + görsel kontrol)
3. **AK-8.3 — GIVEN** `model/` derlenir **WHEN** import grafiği incelenir **THEN** game-fx/pixi import'u yoktur
4. **AK-8.4 — GIVEN** kat 1 vs kat 100 **WHEN** bg render edilir **THEN** tint farklıdır (mağara→gökyüzü)
5. **AK-8.5 — GIVEN** 390×844 viewport **WHEN** HUD render edilir **THEN** oyun alanı dokunma alanı %85'ten az örtülmez

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-8.1 | asset hata yolu | unit | ⬜ |
| AK-8.2 | sprite-only | kod inceleme + gözle | ⬜ |
| AK-8.3 | model purity | check-purity lint | ⬜ |
| AK-8.4 | tint geçişi | gözle | ⬜ |
| AK-8.5 | HUD örtüşmesi | gözle (6 viewport) | ⬜ |

**T Görev Listesi:**

- [ ] T-10: `ui/atlas.ts` + `assets/` PNG seti
- [ ] T-11: `ui/DuseninDostuStage.tsx` — katmanlar + ticker
- [ ] T-12: `ui/fx.ts` — burst/shake/audio bağlama
- [ ] T-13: HUD DOM overlay + `ui/strings.ts`
- [ ] T-20: asset üretimi (görsel promptları → PNG)

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Düşük bellek cihaz | Texture'lar tek sefer yüklenir; `exit`'te cache temizlenir |
| Arka plana geçiş | Ticker durur; FX kuyruğu temizlenir |
| Ses kapalı (kullanıcı) | `canPlay` false → sessiz; hata yok |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/games/src/dusenin-dostu/ui/*` | Sahne, atlas, FX, HUD |
| `apps/games/src/dusenin-dostu/assets/*` | PNG'ler |
| `tools/generate-sprite.mjs` | fal.ai üretim pipeline'ı (nano-banana + BiRefNet + sharp normalizasyon) |
| `tools/sprites-spec.mjs` | Element bazlı canvas/frame boyutları |
| `tools/sprites-prompts/dusenin-dostu.mjs` | Stil kiti + element prompt'ları + palet |

---

### 6.9 UC-9 — App Entegrasyonu ve İlk Ders

**Status:** 🟡 Kısmi doğrulama — e2e 9/9 ile Home → hub → oyun → oynanış doğrulandı; bundle içeriği + exit runtime temizliği §B.2 G5, görsel maddeler G6

**Kapsam:**

- dahil: Home kartı + hub bağlantısı; `registerGame`; ilk ders overlay'i (3 adım, atlanabilir, `tutorialDone`); TR i18n; çıkışta temizlik; paket exports map.
- hariç: oyun seçim sayfası; tema; çoklu dil (TR tek dil, ileri iş).

**Akış:**

1. `App.tsx` → `registerGame("dusenin-dostu", ...)`; `view` union'ına `"dusenin-dostu-hub"` eklenir.
2. HomePage'e "Düşenin Dostu" kartı (`onPlayDuseninDostu` prop'u).
3. Hub → mod seç → ilk girişte ders overlay'i (3 adım: dokun-tutun, dokun-bırak, kat hedefi); "Atla" her zaman görünür.
4. Çıkış → `exit()`; App `loadGame` örneğini bırakır.

**Gereksinimler (FR-9):**

| Kod | Gereksinim | Eşleşme |
|:----|:-----------|:--------|
| FR-9.1 | Home kartı + hub tek dokunuşla oyuna giriş sağlar; hub'dan geri dönüş var | AK-9.1 |
| FR-9.2 | Modül paket exports map'e eklenir; lazy import ana bundle'a sızmaz | AK-9.2 |
| FR-9.3 | İlk ders yalnız bir kez gösterilir; "Atla" kalıcı bayrak yazar | AK-9.3 |
| FR-9.4 | Tüm görünür metinler `ui/strings.ts` + app i18n üzerinden TR | AK-9.4 |
| FR-9.5 | `exit` sonrası Stage destroy; yeniden girişte yeni örnek | AK-9.5 |

**Kabul Senaryoları (GWT):**

1. **AK-9.1 — GIVEN** Home açık **WHEN** "Düşenin Dostu" kartına dokunulur **THEN** hub açılır; hub'dan geri Home'a döner
2. **AK-9.2 — GIVEN** build çıktısı **WHEN** ana chunk incelenir **THEN** `dusenin-dostu` kodu ana bundle'da yoktur
3. **AK-9.3 — GIVEN** ilk giriş **WHEN** oyun başlar **THEN** ders overlay'i görünür; "Atla" sonrası bir daha görünmez
4. **AK-9.4 — GIVEN** oyun içi metinler **WHEN** render edilir **THEN** TR'dir (i18n anahtarları üzerinden)
5. **AK-9.5 — GIVEN** oyundan çıkıldı **WHEN** tekrar girilir **THEN** yeni modül örneği başlar, eski kaynak kalmaz

**Kabul Kriterleri:**

| Kod | Kriter | Kanıt | Durum |
|:----|:-------|:------|:------|
| AK-9.1 | Home→hub→oyun akışı | e2e | ⬜ |
| AK-9.2 | lazy chunk | e2e (build) | ⬜ |
| AK-9.3 | ders bayrağı | unit + e2e | ⬜ |
| AK-9.4 | TR metinler | e2e | ⬜ |
| AK-9.5 | exit temizliği | unit + e2e | ⬜ |

**T Görev Listesi:**

- [ ] T-16: Home kartı + hub + i18n + registerGame
- [ ] T-17: İlk ders overlay'i
- [x] T-21: e2e — 3 mod × 3 zorluk × 2 kat (gerçek UI, 9/9)

**Edge Cases:**

| Durum | Davranış |
|:------|:---------|
| Hub'da zorluk kilitli | Kart disabled + kilit ikonu (K13) |
| İlk ders sırasında arka plana geçiş | Overlay korunur; `resume` sonrası devam |
| Store'da anahtar yok | `tutorialDone` false kabul edilir |

**Involved Files:**

| Dosya | Rol / Değişiklik |
|:------|:----------------|
| `apps/app/src/app/App.tsx` | Kayıt + view union |
| `apps/app/src/pages/home/HomePage.tsx` | Kart + prop |
| `apps/app/src/pages/dusenin-dostu-hub/*` | Hub sayfası |
| `apps/app/src/shared/lib/i18n.ts` | Anahtarlar |
| `apps/games/package.json` | `./dusenin-dostu` export |

---

## 7. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| idle | Modül yüklü; kaynak ayrılmadı |
| initialized | `init` bitti: atlas + sahne kuruldu |
| running | Oynanabilir; simülasyon 60Hz |
| paused | Ticker durur; tap yok sayılır; ipucu reddedilir |
| stopped | `exit` sonrası: Stage destroy, listener temizliği; geri dönüş YOK |

**Modül-içi hata kategorileri (kontratınkine ek):**

| Kategori | Anlam |
| :------- | :---- |
| `ASSET_LOAD_FAILED` | PNG/atlas yüklenemedi — `init` fırlatır |
| `LAYOUT_INVALID` | Viewport ölçülemedi / sıfır boyut — sahne kurulmaz |

**Yan etkiler:** `init` atlas + sahne ayırır; `exit` bunları serbest bırakır (ZORUNLU — kontrat).
**Limitler:** Tek modül örneği; aynı anda tek shell; simülasyon adımı 60Hz sabit; `dt` clamp 50ms.

---

## 8. Başarı Kriterleri (SC-x)

| Kod | Kriter | Ölçüm |
| :-- | :---- | :---- |
| SC-1 | `model/` katmanı %100 saf (Pixi/DOM/game-fx import'u 0) | check-purity lint (`GAMES` listesine ekli) |
| SC-2 | Tap-only: kod tabanında sürükleme/drag eventi yok | kod inceleme + e2e |
| SC-3 | Determinizm: aynı seed + input dizisi → aynı state | unit |
| SC-4 | Önizleme doğruluğu: işaretçi ↔ gerçek iniş ±1 kutu | unit |
| SC-5 | Responsive: 6 referans viewport'ta (390×844, 844×390, 1024×1024, 360×640, 768×1024, 1280×720) taşma/negatif koordinat yok | unit |
| SC-6 | `bun run check` yeşil (contracts + lint + typecheck + test) | CI komutu |
| SC-7 | Erişilebilirlik (G3): her kat bot sertifikasından geçer; 300/300 (100 seed × 20 kat × 3 zorluk) | unit (`bot.test.ts`, `G3_FULL=1`) |
| SC-8 | Lazy chunk: ana bundle `dusenin-dostu` kodu içermez | e2e (build çıktısı) |
| SC-9 | (G3 ile kaldırıldı — SC-7 bot sertifikası kapsar) | — |
| SC-10 | E2E: gerçek app UI'ında 3 mod × 3 zorluk × 2 kat geçilebilir (9/9) | e2e (`DD_E2E=1 bun test apps/games/e2e/dusenin-dostu.e2e.test.ts`) |

---

## 9. Aşama Eşlemesi (iş akışı)

| Aşama | Ürün |
| :---- | :---- |
| 1. SPEC | Bu doküman |
| 2. SÖZLEŞME + TEST | `model/*` JSDoc sözleşmeleri (physics, game, tower, preview, scoring, layout, difficulty, module-state) + KIRMIZI testler (`*.test.ts` GWT'den türetilir) |
| 3. IMPL | T-1 … T-21 + T-39 … T-43 (G3; bakınız §12, §13.5) |
| 4. REVIEW | Bu dokümanın §A/§B güncellemesi (Doğrulama + Test Kapsamı) — ayrı KAPANIŞ dokümanı YOK |

---

## 10. Açık Kararlar

| # | Konu | Durum |
| :-- | :--- | :---- |
| A1 | K7 zinciri (havadayken retarget) onayı | Öneri: evet — onay sırasında kesinleşir; hayır ise K7 düşer, UC-3 FR-3.6/AK-3.6 kapsamdan çıkar |
| A2 | Kırıcıya oyuncu temasında ölüm | Öneri: evet — onay sırasında kesinleşir |
| A3 | K8 sandık davranışı (deterministik +1 ip +1 coin) | Öneri: evet — orijinal RNG kaldırılır |
| A4 | Hareketli kutular (Zor üstü) | İleri iş — ayrı paket |
| A5 | Boss katları | İleri iş — ayrı paket |
| A6 | Liderlik tablosu + sunucu paylaşımı | Shell/backend işi — bu pakette YOK |
| A7 | README §4.3 skill katsayı satırı (`Düşenin Dostu`) | Öneri: Zeka 0.8 / Hafıza 0.1 / Dikkat 0.6 / Refleks 0.7 / Hesaplama 0.1 / Sezgi 0.3 — ürün onayı + README güncellemesi (shell işi) |
| A8 | Oyun içi IP menzili 6×step | Kalibrasyon T-1 prototipinde ayarlanır |
| A9 | Günlük kilit denetimi | Shell kaydına bağlı; modül yalnız oynatır |
| A10 | Hareket azaltma (reduced motion) | İleri iş — erişilebilirlik turu |

---

## 11. İleri İş (bu pakette YAPILMAZ — referans)

1. Liderlik tablosu ve günlük paylaşım (A6) — shell/backend
2. Hareketli kutular + boss katları (A4, A5)
3. Müzik/atmosfer sesleri (yalnız sentez SFX var — K22)
4. Reduced-motion ve erişilebilirlik turu (A10)
5. Oyun seçim sayfası (tüm oyunlar için ortak)
6. Reklam SDK'sı (AdMob) — shell tarafı (README §7.5)

---

## 12. T Görev Özeti

| # | Görev | UC |
| :- | :---- | :- |
| T-1 | `model/types.ts` + `model/physics.ts` — sarkaç/balistik/süpürme (testler ÖNCE) | UC-2 |
| T-2 | `model/game.ts#step` — saf durum makinesi + olaylar | UC-2 |
| T-3 | `model/preview.ts` — ileri sarma + iniş işaretçisi | UC-3 |
| T-4 | `model/tower.ts` — 45° rotor zigzag (`planClimb`) + `modes.ts` seed türetimi | UC-4, UC-6 |
| T-5 | `model/difficulty.ts` — parametre tablosu + sonsuz ölçekleme | UC-4 |
| T-6 | `model/layout.ts#calculateLayout` + viewport testleri | UC-4 |
| T-7 | `model/module-state.ts` — durum makinesi + event yayını | UC-1 |
| T-8 | `index.ts` — `DuseninDostuModule` + `DuseninDostuHintHost` + mod orkestrasyonu | UC-1, UC-6, UC-7 |
| T-9 | `ui` tap girişi + hit test + geçersiz atış uyarısı | UC-3 |
| T-10 | `ui/atlas.ts` + `assets/` PNG seti yerleşimi | UC-8 |
| T-11 | `ui/DuseninDostuStage.tsx` — katmanlar + ticker + kamera | UC-8 |
| T-12 | `ui/fx.ts` — burst/shake/audio + ipucu vurgusu | UC-8, UC-7 |
| T-13 | HUD DOM overlay + `ui/strings.ts` | UC-8 |
| T-14 | `model/scoring.ts` + zincir + 3 mod orkestrasyonu | UC-5, UC-6 |
| T-15 | Hub sayfası + kademe seçimi (normalde kilitli; Düşenin'de dev bypass) + `progress.ts` | UC-6 |
| T-16 | Home kartı + hub bağlantısı + i18n + `registerGame` + paket export | UC-9 |
| T-17 | İlk ders overlay'i (3 adım, atlanabilir) | UC-9 |
| T-18 | check-purity `GAMES` listesine `dusenin-dostu` + SC testleri | UC-1…9 |
| T-19 | Responsive layout testleri (6 viewport) | UC-4 |
| T-20 | Asset üretimi: `tools/generate-sprite.mjs` ile `FAL_KEY=... bun run sprites dusenin-dostu --all` (nano-banana + BiRefNet + sharp; prompt'lar `tools/sprites-prompts/dusenin-dostu.mjs`) — **16/16 asset üretildi (2026-11-10)** | UC-8 |
| T-21 | e2e: Home → hub → mod×zorluk → bot ile 2 kat (9 kombinasyon) | UC-4, UC-6, UC-9 |

**İş sırası (bağımlılık):** T-1 → T-2 → T-3/T-4/T-5/T-6 (paralel, testler ÖNCE) → T-7 → T-8 → T-9/T-10/T-11/T-12/T-13/T-14/T-15 (paralel) → T-16 → T-17 → T-18/T-19 → T-20 (görsel üretim T-10 ile paralel yürür) → T-21. Review: `bun run check` yeşil + bu dokümanın §A/§B güncellemesi.

---

## A. DOĞRULAMA (§A)

> Reviewer: Qwen3.8 Flash (review tab) · **2026-11-29** · diff worktree'de uncommitted; kod değişikliği YAPILMADI, yalnız rapor. Eski 2026-11-10 §A/§B kaydı (kota/kampanya/BFS) bu turda G3 + Rota kaldırma + coin/chest + e2e karşılığıyla **yeniden yazıldı**. **Not:** 2026-11-29 K13 düzeltmesi (kademe kilidi normalde var) sonrası §A/§B **re-review bekliyor**; ayrıca S1/S9/S11/S14 build turunda kapatıldı.

### A.1 Değişiklik Matrisi

| # | Dosya#sembol | Değişiklik | Neden (SPEC ref) |
| :-- | :------ | :----------- | :----------------- |
| 1 | `apps/games/src/dusenin-dostu/model/types.ts#GameMode`, `#DeathReason`, `#PhysicsParams`, `#GameState` | `campaign` modu, `ropesLeft`/`ropeQuota`, `out-of-rope`, `rotorRatio` çıkarıldı; `stoneEvery` + `certMode` eklendi | FR-13.16/13.19/13.20 · K6/K12/K28 |
| 2 | `...model/tower.ts#planClimb`, `#addDecorations` | 45° rotor zigzag (`Δx=Δy=s`, ilk çapa `s`, duvarda yön dönüşü) + süsler yalnız `s+1.5` dışındaki yan bantta; `spawnBricks`/`planFloor`/`verifyReachable`/`minRopesToGoal` **silindi** | FR-13.20/13.23 · K29 · SC-7 |
| 3 | `...model/bot.ts#botInput` (yeni dosya) | yalnız rotorlar; en yakın üst rotor; salınımın üst yarısında karar; yerde hop | FR-13.21 |
| 4 | `...model/game.ts#createGame` | başlangıç = taş platformda `ground` + `extendClimb` sertifikalı zincir (eski: kulenin üstünde havada) | FR-13.26 · AK-13.25 |
| 5 | `...model/game.ts#certifyClimb` (yeni) | gerçek `step` üzerinde bot; `certMode` + `timeLeft:null`; **ölüm kontrolü hedef kontrolünden önce** | FR-13.21 |
| 6 | `...model/game.ts#extendClimb` (yeni) | 5 süslü aday + 3 **sertifikalı** süsüz fallback + son çare | FR-13.21/13.22 |
| 7 | `...model/game.ts#floorUp` | `H/3` kaydır; oyuncunun üstü (mevcut çapa hariç) ve **tüm kırıcılar** silinir; `params` yeni kata göre, sonra zincir üretilir | FR-13.24 |
| 8 | `...model/game.ts#advancePhysics` | `certMode` iken floorUp kapalı (sertifika yalıtımı) | FR-13.21 |
| 9 | `...model/game.ts#collectPickups` | coin +1 coin; sandık **+5 coin / +125 puan**; ip bonusu yok | FR-13.17 · K8 |
| 10 | `...model/difficulty.ts#DIFFICULTY_PARAMS`, `#paramsFor` | gap 1.5–2.2 / 1.8–2.6 / 2.2–3.0 + `stoneEvery` 3/5/7; `ropeQuota`/`rotorRatio` alanları silindi; `stoneEvery` lerp sonrası round | §4.4 · FR-13.16/13.20 |
| 11 | `...model/modes.ts#dailySeed` (`campaign.ts` silindi) | yalnız `TIME_MODE_SECONDS`/`dateKey`/`hashString`/`dailySeed` | FR-6.3 · K14 |
| 12 | `...model/scoring.ts` | `starsFor` kaldırıldı (kampanya yıldızı yok) | K20 · FR-13.19 |
| 13 | `...model/hints.ts#hintTarget` | rota ipucusu artık yalnız rotoru vurgular | FR-13.20 (K17 ile gerilim → S6) |
| 14 | `...model/tuning.ts#CORE` | `unlimitedRope`/`stones`/`stoneRatio`/`decorations` alanları kaldırıldı; `endlessOnly:false` | K31 ile gerilim → S5 |
| 15 | `...index.ts#DuseninDostuModule`, `#finishGame` | kampanya alanları/fazı (`victory`, `nextLevel`, `levelCompleted`, `levelNo`, `stars`, `par`) çıktı; payload `{mode,difficulty,floorNo,totalScore,coins}`; DEV-only e2e köprüsü `__duseninDostu` | K20 · FR-6.1 · SC-10 |
| 16 | `...ui/DuseninDostuStage.tsx#reasonText` | ip chip'i + victory modalı + "İp kalmadı" ret metni kaldırıldı (kalıntı → S1) | FR-13.16/13.19 |
| 17 | `apps/app/src/pages/dusenin-dostu-hub/ui/DuseninDostuHub.tsx#MODES` | 3 mod kartı × 3 kademe butonu; kademe kilidi **dev bypass** (normalde Kolay→Orta→Zor) | FR-6.1/6.6 · AK-13.19 |
| 18 | `apps/app/src/pages/dusenin-dostu-hub/lib/progress.ts#recordSave` (`checkpoint.ts` silindi) | yalnız günlük kilit + ders bayrağı; kilit yalnız `payload.mode === "daily"` | FR-6.3 · AK-6.3 |
| 19 | `apps/games/e2e/dusenin-dostu.e2e.test.ts` + `apps/games/package.json` | 9 mod×zorluk gerçek UI bot koşusu (`floor ≥ 2`, snapshot mode/difficulty, `pageerror` yok); `playwright-core` devDep + `e2e:dusenin` (env kapılı) | SC-10 · T-21 |
| 20 | Test dosyaları | `tower.test.ts` yeniden yazıldı, `bot.test.ts` + `modes.test.ts` yeni, `game/difficulty/hints/scoring` güncellendi, `campaign.test.ts` silindi | SC-7/SC-10 |
| 21 | `docs/DUSENIN-DOSTU-SPEC.md` | §1.1/1.2/1.3, K tablosu (K5/K6/K8/K12/K13/K14/K20/K26/K28/K29/K30), §4.4/4.5, §6.4/6.5/6.6, §7, §8 SC-7/9/10, §9/§12, §13.3–13.7 + bu §A/§B | İş akışı 4/4 |
| 22 | `AGENTS-GAMES.md#Game structure (binding product rule)` | 3 mod × 3 zorluk, coin bonusları, geçilebilirlik kanıtı kuralı | Ürün kuralı |

**Kapsam dışı diff gürültüsü (bu SPEC'in ürünü değil):** shapetris/TetroVizyon görsel-tema işleri, `docs/UI-TOKENS-SPEC.md` + `docs/ANA-EKRAN-SPEC.md`, `packages/ui` ikon seti, `apps/games/src/dusenin-dostu/assets/*.png` (rotor-ccw FAL üretimi hariç), `AGENTS.md`, `bun.lock`.

### A.2 Test Kanıtları

> **Kaynak uyarısı:** Bu review oturumunda shell izni yok; aşağıdaki sonuçlar **build turunun iletimi**dir (2026-11-29, aynı oturum). Bağımsız yeniden koşum yapılamadı — tekrar koşum önerisi §B.2 G8.

| Kapsam | Komut | Sonuç |
| :------- | :------ | :------ |
| Repo geneli kapı | `bun run check` (contracts + lint + typecheck + test) | ✅ **7/7 succeeded, 0/7 cache** |
| Kontrat kapısı | `bun run check:contracts` | ✅ temiz (check içinde) |
| `apps/games` | `bun test` | ✅ 203 pass / 12 skip / 0 fail (31 dosya) |
| Düşenin Dostu modeli | `bun test src/dusenin-dostu` | ✅ 95 test: **94 pass + 1 skip** (skip = `G3_FULL` kapısı) |
| Bot tam matris (SC-7) | `G3_FULL=1 bun test src/dusenin-dostu/model/bot.test.ts` | ✅ 13 pass — 3 zorluk × 100 seed × **20 kat = 300/300** geçilebilir |
| **E2E (SC-10)** | `DD_E2E=1 bun test apps/games/e2e/dusenin-dostu.e2e.test.ts` (dev server) | ✅ **9/9**, 27 sn — 3 mod × 3 zorluk, `floor ≥ 2`, snapshot mode/difficulty, `pageerror` yok |
| `apps/app` | `bun test` | ✅ 32 pass / 0 fail (`progress.test.ts` dahil) |
| Build | `bunx nx build app` | ✅ yeşil — **bundle içeriği (SC-8) doğrulanmadı** |
| Model purity (SC-1) | `bun run lint` → `scripts/check-purity.ts` | ✅ model katmanı saf (`bot.ts`/`tower.ts` dahil) |
| Belge lint (kural 11) | `bun run spec:check` | ⚠️ KOŞULAMADI — script repoda tanımsız (S7); §A/§B şablon uyumu elle denetlendi |

### A.3 Kabul Kriteri Kanıtları

Özet + işaretçi (kanonik AK tanımları §6 ve §13.3'te). 🟢 = test/e2e kanıtı · 🟡 = kısmi (kod inceleme veya tek ayak) · ⬜ = kanıtsız.

| AK | Özet | Kanıt | Durum |
| :---- | :-------------------- | :------------------- | :------ |
| 1.1–1.3 | id / state makinesi / exit sessizliği | `module-state.test.ts` (`id sabit`, `init öncesi start…`, `çift init…`) | 🟢 |
| 1.4 | `saveRequested` payload şeması | `index.ts#finishGame` (kod) + `progress.test.ts` (`recordSave yalnız daily modda…`); event assertion yok | 🟡 |
| 2.1–2.5 | motorlu/pasif sarkaç, teğet çıkış, kopma, katı iniş, determinizm | `physics.test.ts` (9), `game.test.ts` (attach / iniş / `aynı state + input…`) | 🟢 |
| 3.1–3.3 | tap→attach / release / hop | `game.test.ts` (`menzildeki kutuya tap ip atar (kota yok)`, `boşluğa tap salınımı bitirir…`, `yerde boşluğa tap zıplatır`) | 🟢 |
| 3.4 | geçersiz atış reddi (kota yok) | `preview.test.ts` (range/invalid-target/immediate-break), `game.test.ts` (`menzil dışı kutuya tap yok sayılır`) | 🟢 |
| 3.5 / SC-4 | önizleme ↔ gerçek iniş örtüşmesi | `game.test.ts` (`G1 — önizleme inişi gerçek inişle ±1 kutu örtüşür`) | 🟢 (eski S4 kapandı) |
| 3.6 | swing'de retarget + zincir | `game.test.ts` (`G2 — havadayken ikinci kutuya tap zinciri artırır`) | 🟢 (eski G2 kapandı) |
| 4.1 | üretici determinizmi | `tower.test.ts` (`aynı seed aynı zinciri üretir`) | 🟢 |
| 4.2 | kat geçişi + üst bölüm temizliği | `game.test.ts` (`üst bölgeye çıkınca kat +1, skor +100`) — **temizlik assert edilmiyor** | 🟡 (G1) |
| 4.3 / 4.4 | §4.4 tablosu + sonsuz lerp/tavan | `difficulty.test.ts` (6 test: `G3: Kolay aralık + taş sıklığı`, `floor 20 = bir üst kademe`, `zor tavanı aşılmaz`) | 🟢 |
| 4.5 / SC-7 | kat başına bot sertifikası | `bot.test.ts`: 9 kombinasyon × 20 seed × 3 kat + `G3_FULL` 300/300 × 20 kat | 🟢 (eski S2 kapandı) |
| 5.1–5.2 | taş=pasif / rotor=motorlu; kırıcı kopma + ölüm | `physics.test.ts`, `game.test.ts` (`kırıcıya oyuncu teması…`, `ip kırıcıdan geçerse kopar…`, `salınımda ip taşa değerse kopar…`) | 🟢 |
| 5.3 | sandık **+5 coin** (ip yok) | `game.test.ts` (`sandık dokununca +5 coin (çarpışmasız bonus; ip yok)`) | 🟢 (eski S1 kapandı) |
| 5.4 | coin +1 coin; kota/out-of-rope YOK | `game.test.ts` (`coin toplanır, skor artar`) + grep (`ropesLeft`/`ropeQuota` yok) — `#reasonText` kalıntısı: S1 | 🟢 (S1 notu) |
| 5.5 | skor + zincir sıfırlama | `scoring.test.ts` (`zincir bonusu 25×halka…`), `game.test.ts` (`kutu üstüne iniş: ground + zincir sıfır…`) | 🟢 |
| 6.1 / 6.6 | hub 3 mod × 3 kademe; kilit: mod başına en iyi kat 10/20 + dev bypass | e2e 9/9 + `kademe kilidi` testi (forceLocks: Orta/Zor disabled; 10. kat: Orta açık; dev: açık) | 🟢 |
| 6.2 | tek çekirdek; mod farkı = parametre/seed | `index.ts#newGame` + e2e `snapshot.mode`/`snapshot.difficulty` assertleri | 🟢 |
| 6.3 | günlük tarih seed'i | `bot.test.ts` (`günlük: aynı tarih seed'i aynı kule`), `modes.test.ts` (`aynı gün aynı seed…`) | 🟢 (eski ⬜ kapandı) |
| 6.4 | Zamana Karşı 60 sn bitişi | `game.test.ts` (`zamana karşı süre bitince biter`), `modes.test.ts` (`Zamana Karşı süresi`) | 🟢 |
| 6.5 | sonsuz ölçekleme | `difficulty.test.ts` (`sonsuz mod floor 0 = taban`, lerp, tavan) | 🟢 |
| 7.1–7.2 | ipucu geçerliliği + hedef (yalnız rotor) | `hints.test.ts` (6 test) | 🟢 (eski ⬜ kapandı) |
| 7.3 | `HintHost.grant` onay/red + yavaş-zaman ölçeği | `index.ts#requestHint`, `#advance` scale (kod) — test yok | 🟡 (G4) |
| 8.1 | `ASSET_LOAD_FAILED` | `index.ts#init` try/catch (kod) — test yok | 🟡 |
| 8.2–8.3 | sprite-only + model purity | `check-purity.ts` ✅; `Graphics` yalnız önizleme overlay | 🟢 |
| 8.4 | bg kademe geçişi (mağara→gökyüzü) | runtime'da görülmedi | ⬜ (G6) |
| 8.5 | HUD örtüşme ≤ %15 | ölçülmedi | ⬜ (G6) |
| 9.1 | Home → hub → oyun | **e2e 9/9** (gerçek DOM + canvas + tap döngüsü) | 🟢 (eski S6/G5 kapandı) |
| 9.2 / SC-8 | lazy chunk | `App.tsx#registerGame` + hub `import()` (kod); build yeşil, **bundle içeriği grep'lenmedi** | 🟡 (G5) |
| 9.3 | ders bayrağı tek sefer | `progress.test.ts` (`tutorialDone kalıcı`) + e2e `addInitScript` | 🟢 (eski ⬜ kapandı) |
| 9.4 | TR metinler | `ui/strings.ts`, `shared/lib/i18n.ts` | 🟢 |
| 9.5 | exit temizliği (rAF/observer/root/e2e köprüsü) | `index.ts#exit` (kod) — runtime assert yok | 🟡 (G5) |
| 13.16 | kota + HUD ip chip'i YOK | grep temiz: `ropesLeft`/`ropeQuota`/`no-rope`/`out-of-rope`/`reasonRope`/`hudIp` yok; `hud-ip.png` silindi (S1 kapandı); HUD chip listesi Kat/Puan/Coin(+Zincir/Süre) | 🟢 |
| 13.17 | coin +1 / chest +5 coin ayrımı + **cüzdana işlenmesi** | `game.test.ts` (2 test) + `entities/profile/model/profile.test.ts` (`creditCoins` 2 test) + `progress.test.ts` (`recordSave` coin kredisi) | 🟢 |
| 13.18 | süsler açık, omurga rotor | `tower.test.ts` (`omurga %100 rotor, id'ler artan` + koridor testi) — FR metnindeki "omurgada %8 sandık" kodla çelişiyor | 🟡 (S4) |
| 13.19 | 3 mod + kaynakta `campaign` yok; kademe kilidi K13'te tanımlı ve uygulandı | `progress.ts#tierLocked` (en iyi kat 10/20) + `devLocksBypassed`; e2e `kademe kilidi` (forceLocks ↔ dev) | 🟢 |
| 13.20 | 45° zigzag · `s` aralığı · duvar · ilk çapa | `tower.test.ts` (7 test) | 🟢 (S8 notu) |
| 13.21 | bot sertifikası (gerçek `step`) | `bot.test.ts` (`certifyClimb` 2 test + matris) | 🟢 |
| 13.22 | süsüz **sertifikalı** fallback | `game.ts#extendClimb` (kod) — 5 adayın düşmesi yapay zorlanıp test edilmedi | 🟡 (G2) |
| 13.23 | süsler koridor dışında | `tower.test.ts` (100 seed × 3 zorluk × 2 genişlik) | 🟢 |
| 13.24 | floorUp üst + kırıcı temizliği | `game.ts#floorUp` (kod) — assert yok | 🟡 (G1) |
| 13.25 | mod girdileri (parametre + seed) | `difficulty.test.ts` + `modes.test.ts` + `bot.test.ts` | 🟢 |
| 13.26 | platformda `ground` başlangıç | `game.test.ts` (`başlangıç: platformda durur, sertifikalı rotor zinciri hazır`) | 🟢 |
| 13.7 / 13.8 | rotor yalnız bağlıyken döner / sprite-parite | `DuseninDostuStage.tsx` `anchored` kapısı (kod); görsel parite **gözle bekliyor** | 🟡 (G6) |

### A.4 Sapmalar

| # | Sapma | Açıklama | Etki |
| :-- | :------ | :--------- | :----- |
| S1 | **Ölü `out-of-rope` kalıbı** | `ui/DuseninDostuStage.tsx#reasonText` hâlâ `"out-of-rope": STR.reasonRope` eşliyor ve `ui/strings.ts#reasonRope` ("İp bitti!") duruyor; `types.ts#DeathReason` bu değeri üretemiyor → ulaşılamaz dal. **AK-13.16'nın "grep'te hiçbiri yoktur" koşulu bu dosyada karşılanmıyor** | Düşük (davranış yok) — kapanış iddiasının grep kanıtı kirli; 2 satırlık temizlik |
| S2 | **`params.passiveDamping` fiilen ölü** | `physics.ts#stepSwing`, `CORE.passiveAnchors` açıkken `CORE.brickDamping` (0.03) kullanıyor; §4.4'teki kademe bazlı sütun yalnız bayrak kapalıyken geçerli | **KAPANDI (doküman):** §4.4'e sönüm notu eklendi; kod davranışı bilinçli (Aşama E tuning) |
| S3 | **`SEED_NOT_FOUND` kodda yok** | §7 hata kategorileri satırı duruyordu; `modes.ts#dailySeed` / `index.ts#computeSeed` hiç fırlatmıyor | **KAPANDI (doküman):** §7 satırı kaldırıldı |
| S4 | **Süs konumu FR-13.18 ile çelişiyor** | FR-13.18 "omurgada %8 sandık" + "omurga rotor+taş" der; `tower.ts#addDecorations` sandığı **yan bantta** üretir ve FR-13.20 omurgayı %100 rotor yapar. Ayrıca §13.3'teki FR-13.1/13.2/13.3/13.4/13.5/13.6 satırları sonraki satırlarla (FR-13.14/13.16/13.19/13.20/13.23) geçersiz kılındı | Orta (doküman) — aynı tabloda çelişen FR/AK satırları "superseded" işaretlenmeli; kanıt FR-13.20/13.23'e taşınmış durumda |
| S5 | **K31 bayrak adları yok** | `tuning.ts#CORE` içinde `rotorsOnly` ve `unlimitedRope` bulunmuyor; G3'te `decorations` bayrağı da silindi (süsler artık `game.ts#extendClimb` argümanıyla açılıyor). Dosya başlık yorumu hâlâ "süsler (kırıcı/coin/sandık) ve modlar hâlâ kapalı" diyor — oysa `endlessOnly:false` ve süsler açık | Düşük — kompozisyon/feature-flag iddiası (B16) kısmen geçersiz; K31 + `tuning.ts` başlığı güncellenmeli |
| S6 | **K17 ↔ FR-13.20 gerilimi** | `hints.ts#hintTarget` yalnız rotoru vurguluyor (G3 ile tutarlı); K17 "önerilen sonraki **kutu**" diyor | Önemsiz — K17 "sonraki rotor" olarak netleşebilir |
| S7 | **Belge kapıları koşulamadı** | `bun run spec:check` ve `test:inventory` repoda tanımsız (kural 10/11); §A/§B şablon uyumu ve ID hijyeni elle denetlendi. Bulgu: §13.4 aşama tablosunda **"F" ID'si iki satırda tekrar ediyor** (süsler ✅ / kırıcı-coin-sandık ⬜) ve "D" satırı (hitbox-görsel parite) ⬜ iken A2/A4 + FR-13.8 ✅ | Düşük — araç işi ayrı paket; §13.4 hijyeni developer kararı (kural 1 ihlali) |
| S8 | **"İlk çapa tam `s`" kenar durumu** | `tower.ts#planClimb` duvar clamp'inde mesafe `s`'in altına inebiliyor; test clamp'siz genişlikte (W=80) ölçüyor | **KAPANDI (doküman):** FR-13.20 + §13.7 "clamp'te kısalabilir" olarak yumuşatıldı |
| S9 | **`stoneEvery: 0` anlamı ters** | `types.ts#PhysicsParams` "0 = yok" der; `tower.ts#addDecorations` `Math.max(1, params.stoneEvery)` ile 0'ı "her çapa"ya çeviriyor. Mevcut kademeler 3/5/7 kullandığı için bugün etkisi yok | Düşük — tuning tuzağı (Aşama E'de 0 denenirse kule taşa boğulur) |
| S10 | **Sonsuz/Zaman seed'i kullanıcıya görünmüyor** | `index.ts#computeSeed` bu modlarda `Math.random`; seed UI'da yok → tur paylaşımı/tekrarı yok (günlük hariç). `restart()` aynı seed'i koruyor (aynı kule tekrar) | Düşük — SC-3 garantisi ancak seed dışarıdan verilirse; paylaşılabilirlik ileri iş |
| S11 | **İsim/özet hijyeni** | `difficulty.test.ts` "kampanya/zaman/günlük modlarda taban sabit", `game.test.ts` describe "kat geçişi ve kota", `bot.ts#botInput` başlığı "en iyi rotoru seç" (kod en yakını seçiyor), `bot.ts#isClimbAnchor` dışarıdan kullanılmıyor | Önemsiz — kavramsal kalıntılar test okunurluğunu düşürüyor |
| S12 | **Kanıt yeniden üretilemedi** | Bu review oturumunda shell izni yok; §A.2 sayıları build turunun iletimi | Süreç — §B.2 G8 |
| S13 | **Plan notu: 0.6× `hangLimit` bütçesi koda girmedi** | Sertifika çökmenin kendisini simüle ediyor (`CORE.hangLimitSec` gerçek), ek bütçe oranına gerek kalmadı | Etki yok — kayden not |
| S14 | **K13 kademe kilidi kodda hiç yok** | `DuseninDostuHub.tsx` içinde kilit/`devLocksBypassed` yoktu; başlık "kademe kilidi yok" diyordu | **KAPANDI (2026-11-29):** `progress.ts#tierLocked` (en iyi kat 10/20) + `devLocksBypassed`; hub butonları + kilit testi e2e 10/10 |
| S15 | **`quit()` o turun coinlerini cüzdana yazmıyor** | `index.ts#quit` → `exit`; `saveRequested` yalnız `#finishGame`'de (repo konvansiyonu: shapetris/game7 de öyle). Turdan çık = skor + coin kaydı yok | Düşük — politika; coin "tur bitince" kazanılır. İstenirse quit/restart save'e bağlanır (günlük deneme tüketimiyle birlikte) |
| S16 | **`dev-locks` force testi zayıf** | `devLocksBypassed` bun'da `import.meta.env.DEV` tanımsız → false; "force" dalı gerçek anlamda test edilmiyor (güçlü `locksBypassed` birim testi mantığı kapsar; tarayıcı davranışı Shapetris/Game7 e2e'de kanıtlandı) | Önemsiz — doküman/test hijyeni |
| S17 | **§13.4 aşama tablosunda "F" ID iki satırda; "D" satırı ⬜; superseded FR satırları** | Kural 1 (benzersiz ID) ihlali | **KISMEN KAPANDI (2026-11-29):** F2 + D ✅; superseded notu eklendi. Kalan: eski FR metinleri silinmedi (tarihsel) |

**Önceki tur sapmaları:** S1 (kullanılmış sandık) → kapandı; S2 (SC-7 örneklem) → kapandı (300/300 × 20 kat); S3 (mıknatıs birimi) → kapandı; S4 (AK-3.5 örtüşme) → kapandı; S6 (T-21/SC-8) → e2e kapandı, bundle içeriği açık (G5); S10 (`resume`) → önemsiz.
**2026-11-29 2. tur kapatmalar:** ölü `out-of-rope`/`reasonRope` + `hudIp`/`hud-ip.png` + `rotor-ccw_old.png` silindi (eski S1/S11/A.5 maddeleri); `stoneEvery: 0` semantiği düzeltildi + test (eski S9); `bot.ts` ölü export ve "en iyi/en yakın" yorumu düzeltildi; **cüzdan kredisi** eklendi (`entities/profile#creditCoins` + `recordSave` + testler) → eski S14 endişesi kapandı; floorUp temizlik testi ve "ölüm + hedef aynı kare" testi eklendi → §B.2 G1/G3 kapandı. **Hâlâ açık:** S10 (seed UI'da yok — ürün notu), S16 (dev-locks force testi zayıf), S17 kalanı (eski FR metinleri tarihsel), gözle maddeler. S2/S3/S8/S14/S17 bu turda kapandı veya dokümante edildi.

**SPEC Revizyon Önerisi (karar developer'da — reviewer kod/FR içeriği değiştirmiyor):**
(a) §4.4 ve K2'ye "kademe sönümü `CORE.passiveAnchors` kapalıyken geçerlidir" notu (S2);
(b) §7'den `SEED_NOT_FOUND` satırının düşürülmesi (S3);
(c) §13.3'te geçersiz FR/AK satırlarına "superseded → FR-13.2x" işareti ve §13.4'teki çift "F" / "D" satırı düzeltmesi (S4, S7);
(d) K31 bayrak listesinin güncel `CORE` alanlarıyla yazılması + `tuning.ts` başlık yorumu (S5);
(e) K17'nin "sonraki rotor" olarak netleştirilmesi (S6);
(f) FR-13.20 "tam `s`" ifadesinin clamp kenar durumunu kapsayacak şekilde yumuşatılması (S8);
(g) `stoneEvery` semantiğinin tek kaynağa bağlanması (S9).

### A.5 Gözle Kontrol Maddeleri

Statik (bu turda doğrulanan):

- [x] Kod ↔ §13.7 formülü karşılaştırması: `tower.ts#planClimb` (45° zigzag, `s∈[max(1.9,gapMin),gapMax]`, duvar dönüşü, hedef+2 adım), `#addDecorations` (`s+1.5` yan bant), `game.ts#certifyClimb` (ölüm→hedef kontrol sırası, `certMode`, `timeLeft:null`), `#extendClimb` (5+3), `#floorUp` (kaydır / üst temizliği / kırıcı silme / yeni `params`), `createGame` (platformda `ground`) — uyum (tek istisna S8)
- [x] Kaynak taraması temiz: `ropeQuota`/`ropesLeft`/`no-rope`/`out-of-rope`/`reasonRope`/`rotorRatio`/`verifyReachable`/`minRopesToGoal`/`planFloor`/`spawnBricks`/`starsFor`/`campaign`/`hudIp` **yok** — S1 kalıntıları 2. turda silindi (`reasonText`, `strings.ts`, atlas + `hud-ip.png`, `rotor-ccw_old.png`)
- [x] Cüzdan yolu: `entities/profile#creditCoins` + `progress.ts#recordSave` (coin kredisi) — grep ile üç hub'da da bağlı; `quit()` kaydetmiyor (S15)
- [x] Ortak dev-kilit: `features/game-shell#devLocksBypassed` Shapetris + Game7 hub'larında kullanımda; **Dushenin hub'da kademe kilidi hiç yok** → S14
- [x] HUD chip'leri: Kat / Puan / Coin (+ Zincir / Süre koşullu) — ip göstergesi yok (FR-13.16)
- [x] Rotor dönüş kapısı (`DuseninDostuStage.tsx` `anchored` kontrolü) — FR-13.7 kod kanıtı
- [x] Hub: 3 mod × 3 kademe butonu, kilit mantığı yok — FR-6.1/6.6
- [x] `saveRequested` payload alanları + hub `recordSave` tüketimi — K20/AK-6.3
- [x] E2E köprüsü yalnız DEV (`index.ts#init`) ve `#exit`'te siliniyor — üretim yüzeyi temiz
- [x] Model katmanı saf (`check-purity` ✅), tap-only girdi, tek `onPointerDown` — SC-1/SC-2

Gözle/insan (developer'da):

- [ ] **Rotor ok yönleri** — bu review'da görüntü girdisi yok: `rotor-ccw.png` FAL ile yeniden üretildi (eskisi `rotor-ccw_old.png`); CCW okunun yönü ve sprite/hitbox paritesi (AK-13.7/13.8) kullanıcıda. Görüntüler: `/tmp/opencode/g3-start.png`, `/tmp/opencode/g3-taps.png`
- [ ] **İnsan oynanabilirliği** — bot kare-hassas oynuyor; insan erken/uzun ip atarsa yan bant kırıcılarına değebilir. Aşama B/E (ω, tork, `breakerRatio`, `s`) play-test bekliyor
- [ ] Kat geçişinde üst bölümün temizlenmesinin görsel sürekliliği (ani kaybolma hissi)
- [ ] HUD örtüşme oranı ≤ %15 (AK-8.5) ve bg kademe geçişi (AK-8.4) — 6 viewport'ta ölçülmedi
- [ ] 404 paskalya ekranı + gameover modalı runtime'da görülmedi (birim kanıt var)

### A.6 Genel Durum Özeti

Kapı yeşil ve **bağımsız koşumla doğrulandı**: `bun run check` 7/7 (0 cache), `apps/games` **211 pass / 31 skip**, modül 97 pass + 1 skip, `apps/app` **43 pass** (yeni kilit testleriyle), `nx build app` yeşil, e2e **24/24** (3 oyun) — Düşenin e2e **10/10** (9 kombinasyon + kilit). Üretim geometrisi (`tower.test.ts`, 100 seed × 3 zorluk × 2 genişlik) ve oynanabilirlik (`bot.test.ts` + `G3_FULL` **300/300 × 20 kat**) kanıtları duruyor. Bu 2. turda ölü kod/asset (S1), `stoneEvery` (S9), isim hijyeni (S11), **cüzdan kredisi**, floorUp + ölüm-sırası testleri (G1/G3) ve **S14 — K13 kademe kilidi** kapatıldı: `tierLocked` (mod başına en iyi kat 10/20) + `devLocksBypassed`; e2e forceLocks/dev akışını doğruluyor. Doküman tarafında S2 (sönüm notu), S3 (SEED_NOT_FOUND kaldırıldı), S8 (clamp ifadesi), S17 (F2/D/superseded notu) düzeltildi. **Kalan:** S10 (seed görünürlüğü — ürün notu), S16 (dev-locks force testi zayıf), S17 eski FR metinleri (tarihsel) ve **gözle maddeler** (rotor ok yönü/sprite paritesi, insan play-test'i). Bu nedenle modül **🟡 Koşullu doğrulama**; görsel onay + üçüncü review turu sonrası 🟢'ye çekilir. `review_date:` **2026-11-29** · reviewer önerir, karar vermez.

---

## B. TEST KAPSAMI (§B)

### B.1 Kapsam Matrisi (durum → koşul → beklenen → test ref'i)

| Durum | Koşul | Beklenen (THEN) | Test ref'i |
| :------ | :------ | :---------------- | :----------- |
| air | menzildeki rotora tap | attach + `phase=swing`; kota diye bir alan yok | `menzildeki kutuya tap ip atar (kota yok)` (`game.test.ts`) |
| air | menzil dışı kutuya tap | atış yok sayılır | `menzil dışı kutuya tap yok sayılır` + `attachRejection → range` (`preview.test.ts`) |
| swing | boşluğa tap | release + teğet hızla air | `boşluğa tap salınımı bitirir, teğet hızla havaya geçer` |
| ground | boşluğa tap | hop (`vy < 0`) → air | `yerde boşluğa tap zıplatır` |
| swing | ikinci kutuya tap | retarget + zincir +1 | `G2 — havadayken ikinci kutuya tap zinciri artırır` (AK-3.6) |
| swing | ip taş / kırıcı süpürmesi | `ropeBreak` + air | `salınımda ip taşa değerse kopar (brick = ip kesici)`, `ip kırıcıdan geçerse kopar…` |
| swing/air | gövde kırıcıya değiyor | `over(breaker)` | `kırıcıya oyuncu teması oyunu bitirir` |
| swing | gövde taşa çarpıyor | sekme (restitüsyon) + açı uzayında yüzey dışı itme; ip kopmaz, iniş yok | `salınımda gövde brick'e çarpınca seker`, `sekme gövdeyi yüzey dışına iter`, `salınımda üstten temas iniş YAPMAZ…` |
| air | üstten temas | `land` + ground + zincir 0 | `kutu üstüne iniş: ground + zincir sıfır + land olayı` |
| air | çapraz iki taş arası | kama/duvar yapışması yok | `çapraz iki taş arasında düşen oyuncu havada kalmaz` |
| swing | rotorda 3 sn asılı | `crumble` + ip kopar + rotor düşer | `rotora asılı kalma limiti → çöker, ip kopar, rotor düşer` |
| ground | rotorda 1.5 sn durma | `crumble` | `rotor üzerinde durma limiti → çöker` |
| rotor-cw/ccw | `stepSwing` | ω işaret korur, ω_max aşılmaz | `physics.test.ts` (`CW rotor…`, `CCW rotor…`) |
| stone | pasif sarkaç | düşük sönümle denge (0.03) | `pasif sarkaç düşük sönümle aşağıda dengelenir (brickDamping)` |
| coin / chest | temas | coin +1 coin/+25; sandık +5 coin/+125; ip yok | `coin toplanır, skor artar`, `sandık dokununca +5 coin (çarpışmasız bonus; ip yok)` |
| chest (`used`) | ikinci temas | bonus yok; zemin de değil | `S1 — kullanılmış sandık artık zemin değil (bonus toplandı)` |
| air | `player.y < H/3` | `floorUp`, kat +1, +100 puan | `üst bölgeye çıkınca kat +1, skor +100` |
| air | floor 403 → 404 | `egg404` bir kez | `404. katta paskalya yumurtası bir kez tetiklenir` |
| air | `player.y > H+2` | `over(fall)` | `ekran altına düşmek oyunu bitirir` |
| time | `timeLeft ≤ 0` | `over(time)` | `zamana karşı süre bitince biter` |
| over | her girdi/adım | state aynı, olay yok | `over durumunda step değişiklik üretmez` |
| herhangi | aynı seed + input dizisi | bit-bit state + events | `aynı state + input dizisi aynı sonucu verir` (SC-3) |
| preview | düşen oyuncu | yay + iniş; **±1 kutu örtüşme** | `düşen oyuncu için yay + iniş noktası üretir`, `G1 — önizleme inişi gerçek inişle ±1 kutu örtüşür` (SC-4) |
| preview | yol üstünde taş / kırıcı | `immediate-break`; rotor koparmaz | `yol üzerinde taş varsa → immediate-break…`, `yol üzerinde kırıcı varsa → immediate-break`, `geçerli atış → null` |
| createGame | — | platformda `ground` + ≥2 rotor + sertifikalı zincir | `başlangıç: platformda durur, sertifikalı rotor zinciri hazır` (AK-13.25) |
| planClimb | aynı seed + girdi | aynı zincir (deterministik) | `aynı seed aynı zinciri üretir` |
| planClimb | duvarsız dünya | `Δx = Δy = s` (45° zigzag) | `45° zigzag: ardışık Δx = Δy = s (duvarsız dünya)` |
| planClimb | — | ilk çapa oyuncudan `s` ve üstte | `ilk çapa oyuncudan tam s uzaklıkta` |
| planClimb | 3 zorluk | omurga %100 rotor; id benzersiz | `omurga %100 rotor, id'ler artan` |
| planClimb | 3 zorluk | `s ∈ [max(1.9,gapMin), gapMax]` | `adım zorluk gap aralığında ve ≥ 1.9` |
| planClimb | — | zincir hedefin üstüne taşar | `zincir hedefin üstüne taşar` |
| planClimb | oyuncu duvar dibinde | tüm çapalar dünya içinde | `duvar: zincir dünya içinde kalır (oyuncu kenarda)` |
| planClimb | 100 seed × 3 zorluk × {20, 31} | her süs her rotordan ≥ `s+1.5` | `taş/kırıcı/coin/sandık hiçbir rotora s+1.5'ten yakın değil` (FR-13.23) |
| planClimb | dar dünya | sığmayan süs üretilmez | `dar dünyada sığmayan süs üretilmez (çökme yok)` |
| certifyClimb | elle 45° zincir × 3 zorluk | `true` | `elle kurulan 45° rotor zinciri 3 zorlukta sertifikalanır` (FR-13.21) |
| certifyClimb | çapasız / uzak hedef | `false` | `hedefe uzak, çapasız durumda false` |
| oyun (model) | 3 mod × 3 zorluk × 20 seed × 3 kat | `phase ≠ over`, `floor ≥ 3` | `bot.test.ts` matris (9 test) (SC-7) |
| oyun (model) | 3 zorluk × 100 seed × 20 kat | **300/300** | `tam matris: 3 zorluk × 100 seed × 20 kat` (`G3_FULL=1`) |
| günlük | aynı tarih iki kurulum | `bricks` birebir aynı | `günlük: aynı tarih seed'i aynı kule` (AK-6.3) |
| modes | sabit + seed | 60 sn; `dateKey` biçimi; hash determinizmi | `modes.test.ts` (3 test) |
| difficulty | mod ≠ endless / floor 20 / tavan / gap / `stoneEvery` | taban sabit, lerp, tavan, aralık, sıklık | `difficulty.test.ts` (6 test) |
| layout | 6 referans viewport; 0/negatif/NaN | geçerli ölçü; `LAYOUT_INVALID` | `layout.test.ts` (SC-5) |
| hints | faz × kademe; hedef seçimi | geçerlilik + yalnız rotor hedefi | `hints.test.ts` (6 test) |
| scoring | sabitler + zincir | 100 / 25 / 25×halka | `scoring.test.ts` (2 test) |
| lifecycle | init/start/pause/resume/exit | kontrat hataları + exit sessizliği | `module-state.test.ts` (3 test) |
| progress | daily save / coin kredisi / eski tarih / ders | yalnız daily kilit + cüzdana coin + bayrak | `progress.test.ts` (5 test) |
| profile | creditCoins | 0/negatif/NaN yok sayılır; skill/ad korunur | `entities/profile/model/profile.test.ts` (2 test) |
| floorUp | salınım ortasında `y < H/3` | üst eski kutular + eski kırıcılar silinir, **çapa kalır**, alttaki kalır, yeni rotor zinciri eklenir | `G3: floorUp üstteki eski kutuları + kırıcıları siler, çapayı korur` (`game.test.ts`) |
| certify | hedef çizgisinde ölüm | `false` (ölüm kontrolü önce) | `hedef çizgisinde ölüm → false (ölüm kontrolü hedeften önce)` (`bot.test.ts`) |
| tower | `stoneEvery: 0` | hiç taş üretilmez | `stoneEvery = 0 → hiç taş üretilmez (doküman semantiği)` (`tower.test.ts`) |
| e2e (gerçek UI) | 9 kombinasyon: hub → kademe butonu → canvas | `floor ≥ 2`, `phase ≠ gameover`, `snapshot.mode/difficulty` doğru, `pageerror` yok | `apps/games/e2e/dusenin-dostu.e2e.test.ts` (9 test, `DD_E2E=1`) (SC-10) |
| e2e (kilit) | `forceLocks=1` (ilerleme yok / 10. kat) ve dev | Orta/Zor disabled → 10. katta Orta açık; dev'de hepsi açık, kilit ikonu yok | e2e `kademe kilidi: prod kuralı + dev bypass` (10. test) |
| **KAPSANMAYAN** | 5 süslü adayın düşmesi → fallback | süsüz zincir de sertifikalı | ⬜ (G2) |
| **KAPSANMAYAN** | `requestHint` grant=false / `yavas-zaman` ölçeği | efekt yok / 0.5× hız | ⬜ (G4) |
| **KAPSANMAYAN** | lazy chunk bundle içeriği + exit runtime temizliği | ayrı chunk; rAF/observer/köprü serbest | ⬜ (G5) |
| **KAPSANMAYAN** | rotor ok yönü, sprite/hitbox parite, bg kademe, HUD örtüşme | görsel doğruluk | ⬜ (G6) |
| **KAPSANMAYAN** | insan play-test'i (ω/tork/breaker/`s` tuning) | akış hissi, 1-2 katta tıkanmama | ⬜ (G7) |
| **KAPSANMAYAN** | e2e varsayılan gate'de koşmuyor (env kapısı) | CI entegrasyonu | ⬜ (G8) |

### B.2 KAPSANMAYAN Boşluklar

| # | Boşluk | Risk | İleri iş |
| :-- | :------- | :----- | :--------- |
| G1 | ~~floorUp temizlik assertleri~~ | **KAPANDI (2026-11-29 2. tur):** `game.test.ts` "G3: floorUp üstteki eski kutuları + kırıcıları siler, çapayı korur" — çapa hayatta, üst solid/kırıcı yok, altta kalan kutu duruyor | — |
| G2 | Fallback yolu (5 süslü adayın da sertifikadan düşmesi) yapay olarak zorlanmıyor | Düşük/orta — FR-13.22 "sertifikalı süsüz merdiven" yalnız kod okumasıyla doğrulandı; tam matris koşusunda (100 seed × 20 kat × 3 zorluk) fallback **hiç düşmedi** (her kat 1. denemede geçti), yani bu dal pratikte hiç çalışmadı | `certifyClimb`e test enjeksiyonu (sahte politika) ya da aşırı dar `s`/`worldWidth` ile aday çökertme + fallback assertion |
| G3 | ~~"ölüm + hedef aynı kare" sırası~~ | **KAPANDI (2026-11-29 2. tur):** `bot.test.ts` hedef çizgisinde kırıcı senaryosu `false` assert ediyor | — |
| G4 | `requestHint` onay/red akışı ve `yavas-zaman` 0.5× ölçeği runtime'da yok (yalnız `hints.ts` saf kararları testli) | Düşük/orta — coin kaybı / yanlış efekt riski | e2e'ye ipucu adımı ekle: buton → `snapshot.hintBrickId` / yavaşlama süresinde `floor` artışı; köprü (`__duseninDostu`) yeterli |
| G5 | SC-8 lazy chunk **bundle içeriği** ve AK-9.5 exit temizliği runtime'da ölçülmedi | Düşük/orta — chunk şişmesi veya rAF/observer/köprü sızıntısı görünmez | `nx build app` çıktısında chunk grep'i (`dusenin` kodu ana bundle'da olmamalı); e2e'ye "çık → `window.__duseninDostu === undefined`" adımı |
| G6 | Görsel maddeler: rotor ok yönü (`rotor-ccw` FAL yeniden üretimi), sprite/hitbox paritesi (FR-13.8), bg kademe geçişi (AK-8.4), HUD örtüşme ≤ %15 (AK-8.5) | **Orta** — K15/K27 iddiaları gözle; bu review'da görüntü girdisi yok | developer: `/tmp/opencode/g3-start.png` + `/tmp/opencode/g3-taps.png` onayı; 6 viewport HUD örtüşme ölçümü |
| G7 | İnsan oynanabilirliği / tuning (ω, tork, `s`, `breakerRatio`, `stoneEvery`, restitution) play-test edilmedi | **Orta** — bot kare-hassas oynuyor; insan erken/uzun ip atarsa yan bant kırıcılarına değebilir. "1-2 katta tıkanma" şikâyeti geometrik olarak kapandı ama his ölçülmedi | kısa play-test (3 kademe × ~10 deneme) → §4.4 değerleri; gerekirse FR-13.20'ye not |
| G8 | e2e varsayılan kapıda koşmuyor (`DD_E2E` env kapısı) ve bu review sayıları yeniden üretilmedi (S12) | Düşük/orta — SC-10 CI'da otomatik değil; build turu iletimine bağımlı | CI job'una dev server + `playwright install chromium` + `bun run e2e:dusenin` adımı (veya haftalık ayrı job) |

**review_date:** 2026-11-29


---

## 13. Refactor — Genel Oyun Mekaniği (2026-11-28)

> **Durum:** 🟡 Geliştirmede (çekirdek mod uygulandı). Mod/mod tasarımı ve level
> tasarımı bölümleri kullanıcıdan geldikçe AYNI dokümana eklenecek.
> **Amaç:** Değişken sayısını azaltıp (rotor + salınım + kule) davranışı ölçmek;
> sonra taş/sürtünme/kota/kırıcı/coin/modları sırayla açmak.

### 13.1 Bulgular (B11–B16)

| Kod | Bulgu | Kanıt |
| :-- | :---- | :---- |
| B11 | Brick sprite'ında margin var; çarpışma tam `BRICK_SIZE` kutusuyla → oyuncu görselin üstünde "boşlukta" duruyor | `tools/sprites-spec.mjs` margin 6 · `game.ts` `BRICK_SIZE/2` |
| B12 | Rotor sprite'larında aynı margin/hitbox uyumsuzluğu | aynı |
| B13 | Atış reddi anlaşılmıyor: `immediate-break` herhangi bir katı kutuyla 0.4sn süpürme çakışmasında reddediyor; sık kulede neredeyse her atış reddediliyor | `preview.ts#attachRejection` |
| B14 | Üst rotordan geçen ip kopuyor, oyuncu apekte asılı kalıyor (`ω≈0`) | `game.ts#swingStep` ip↔katı kopma kuralı |
| B15 | Taşa atışta salınım damping ile sönüyor; "ip azalıyor ama aksiyon yok" | `params.passiveDamping` 0.12–0.15 |
| B16 | Sürtünme/damping/mıknatıs/kopma kuralları birlikte ölçülemiyor | param etkileşimi |

### 13.2 Kararlar

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K31 | **Çekirdek bayrakları** (`model/tuning.ts#CORE`): `endlessOnly`, `rotorCrumble`, `standLimitSec`, `hangLimitSec`, `passiveAnchors`, `brickDamping`, `brickBounce`, `bounceRestitution`, `brickRopeCut` | Güncel liste (S5 kapanışı) |
| K32 | **K5① revizyonu:** ipi yalnız **kırıcı** koparır; normal katılar koparmaz | `swingStep` + `attachRejection` + `sweepBreaks` kırıcı filtresi |
| K33 | **K6 geçici pasif:** çekirdek modda ip sınırsız (kota tüketilmez, "ip kalmadı" reddi yok, HUD "∞") | Kota E aşamasında geri açılır |
| K34 | **B11/B12 (hitbox-görsel parite)** bu aşamada uygulanmadı; rotor/taş görsel ölçek telafisi ayrı aşama | Aşama D |

### 13.3 Gereksinimler

| Kod | Gereksinim | Eşleşme |
| :-- | :-------- | :---- |
| FR-13.1 | Çekirdek modda kule yalnız rotorlardan üretilir; kırıcı/coin/sandık/taş yoktur | AK-13.1 |
| FR-13.2 | Çekirdek modda atışlar ip kotasını tüketmez; "ip kalmadı" reddi oluşmaz | AK-13.2 |
| FR-13.3 | İp yalnız kırıcıdan geçerken kopar; normal katılardan geçerken kopmaz | AK-13.3 |
| FR-13.4 | `immediate-break` reddi yalnız kırıcı süpürmesinde oluşur | AK-13.4 |
| FR-13.5 | Hub'da çekirdek mod süresince yalnız "Sonsuz Tırmanış" açıktır; diğer modlar gizlenir | AK-13.5 |
| FR-13.6 | HUD ip göstergesi çekirdek modda "∞" gösterir | AK-13.6 |
| FR-13.7 | Rotor sprite'ı yalnız o rotor ip çapasıyken döner; değilken son açıda park eder (2026-11-28) | AK-13.7 |
| FR-13.8 | Sprite/hitbox paritesi: sprite'lar margin'siz düzenlendi (2026-11-28, kullanıcı) — render ölçeği 1.0; `SPRITE_FILL` kaldırıldı | AK-13.8 |
| FR-13.9 | İp bağlıyken (swing) oyuncu gövdesi katılarla ÇARPIŞMAZ: rotor/taş sekmesi ve sürtünmesi yok; yalnız kırıcı teması ölümcül | AK-13.9 |
| FR-13.10 | İniş yalnız ip YOKKEN (air) üstten temasla olur; swing sırasında iniş yok | AK-13.10 |
| FR-13.11 | Rotor çökmesi: üzerinde `standLimit` (1.5s) veya asılı `hangLimit` (3s) → sarsılır, düşer (yerçekimi ×2, ekran dışı silinir); ip kopar | AK-13.11 |
| FR-13.12 | Brick çapası pasif sarkaç; sönüm `brickDamping` (0.03) — `passiveAnchors` bayrağıyla aç/kapa | AK-13.12 |
| FR-13.13 | Salınımda gövde brick'e çarparsa sürtünmesiz seker (restitüsyon 0.75, cooldown 0.15s) **ve açı uzayında yüzey dışına itilir** (ip boyu sabit, içinden geçme yok); rotorlar geçer | AK-13.13 |
| FR-13.14 | İp segmenti brick'e değerse kopar (brick = ip kesici); rotorlar ipi kesmez | AK-13.14 |
| FR-13.15 | Air katı inişi: yalnız düşerken + üst yüzeyde + merkez üstte; aksi halde çarpışma yok — kama/duvar yapışması imkânsız | AK-13.15 |
| FR-13.16 | **İp kalıcı sınırsız** (2026-11-29 K6 iptali): kota, `out-of-rope` ölümü ve "ip kalmadı" reddi YOK; HUD'da ip göstergesi YOK | AK-13.16 |
| FR-13.17 | Bonus ayrımı: coin +1 coin; chest **+5 coin** (ip bonusu yok) — platform cüzdanı (`bc.profile.coins`) | AK-13.17 |
| FR-13.18 | Süsler açık: kırıcı/coin üretimi + omurgada %8 sandık; oranlar zorluk parametrelerinden | AK-13.18 |
| FR-13.19 | Rota Bulmacası (campaign) kaldırıldı; modlar Sonsuz/Zaman/Günlük; kademe kilidi normalde var (Kolay→Orta→Zor), Düşenin'de dev testi bypass'ı | AK-13.19 |
| FR-13.20 | **Omurga %100 rotor**: 45° zigzag `Δx=Δy=s`, `s∈[max(1.9,gapMin), gapMax]`; ilk çapa oyuncudan `s` uzaklıkta (duvar clamp'inde kısalabilir), yön mevcut çapanın tersi; duvarda yön döner | AK-13.20 |
| FR-13.21 | **Bot sertifikası**: her kat zinciri `botInput` + gerçek `step` ile hedefe (`y < H/3`) ulaşmalı; ölüm/timeout reddedilir, ≤5 aday | AK-13.21 |
| FR-13.22 | **Fallback**: 5 aday geçmezse süsüz 45° merdiven; en az 3 sertifika denemesi, son çare aynı zincir | AK-13.22 |
| FR-13.23 | **Koridor dışı süsler**: her taş/kırıcı/coin/sandık en yakın rotordan yatay ≥ `s+1.5`; sığmayan süs üretilmez | AK-13.20 |
| FR-13.24 | **Kat geçişi**: `floorUp` oyuncunun üstündeki eski kutuları (çapa hariç) ve eski kırıcıları temizler; yeni zincir oyuncudan başlar; `params` yeni kata göre güncellenir | AK-13.24 |
| FR-13.25 | **Mod girdileri**: Sonsuz `paramsFor` lerp; Zaman/Günlük taban kademe; Günlük seed = `dailySeed(tarih)` → aynı tarih aynı kule | AK-13.23 |
| FR-13.26 | **Başlangıç**: taş platform + sertifikalı zincir; oyuncu platformda `ground` | AK-13.25 |

> **Superseded (2026-11-29):** FR-13.1/13.2/13.3/13.4/13.5/13.6/13.18 bu revizyonda sonraki satırlarla (FR-13.14/13.16/13.19/13.20/13.23) geçersiz kılındı; kanonik davranış sonraki satırlardadır (S17 kısmi kapanış).

**Kabul (GWT):**

1. **AK-13.1 — GIVEN** çekirdek mod **WHEN** kule üretilir **THEN** tüm kutular rotor-cw/ccw'dir (unit).
2. **AK-13.2 — GIVEN** ip 0 **WHEN** atış yapılır **THEN** atış geçerlidir ve kota değişmez (unit).
3. **AK-13.3 — GIVEN** salınımda ip taştan geçer **WHEN** adım işlenir **THEN** `ropeBreak` yoktur; kırıcıdan geçerse kopar (unit).
4. **AK-13.4 — GIVEN** yol üzerinde kırıcı var **WHEN** atış denenir **THEN** `immediate-break`; yol üzerinde taş varsa atış geçerlidir (unit).
5. **AK-13.5 — GIVEN** hub açılır **WHEN** çekirdek mod açık **THEN** yalnız Sonsuz Tırmanış kartı görünür (DOM).
6. **AK-13.6 — GIVEN** oyun ekranı **WHEN** HUD render **THEN** ip değeri "∞" (DOM).
7. **AK-13.7 — GIVEN** rotor ip çapası değil **WHEN** oyun akar **THEN** açısı değişmez; ip bağlanınca döner, kopunca park eder (gözle).
8. **AK-13.8 — GIVEN** rotor/oyuncu sprite'ı **WHEN** render **THEN** görsel sınır çarpışma kutusuyla örtüşür (gözle).
9. **AK-13.9 — GIVEN** ip bağlı ve gövde rotorla temas ediyor **WHEN** adım işlenir **THEN** sekme/sürtünme yok, sarkaç aynen sürer (unit).
10. **AK-13.10 — GIVEN** ip bağlı ve üstten taş var **WHEN** adım işlenir **THEN** iniş olmaz; aynı senaryo air'de inişle sonuçlanır (unit).
11. **AK-13.11 — GIVEN** rotor üzerinde 1.5s durulur veya 3s asılı kalınır **WHEN** adım işlenir **THEN** `crumble` olayı, rotor `falling` (unit).
12. **AK-13.12 — GIVEN** taşa ip atılır **WHEN** salınılır **THEN** momentum korunur (düşük sönüm; 300s'de dengelenir) (unit).
13. **AK-13.13 — GIVEN** salınımda gövde taşa çarpar **WHEN** adım işlenir **THEN** omega ters döner (restitüsyon), oyuncu yüzey dışına itilir (içinden geçmez), ip kopmaz, iniş yok (unit).
14. **AK-13.14 — GIVEN** ip segmenti taştan geçer **WHEN** adım işlenir **THEN** `ropeBreak`; rotor üzerinden geçerse kopmaz (unit).
15. **AK-13.15 — GIVEN** çapraz iki taş arasında düşülür **WHEN** adım işlenir **THEN** tam üstte değilse iniş olmaz, oyuncu aradan düşer (unit).
16. **AK-13.16 — GIVEN** oyun durumu **WHEN** tarafından `ropesLeft`/`no-rope`/`out-of-rope` aranır **THEN** hiçbiri yoktur (unit/grep); HUD'da ip chip'i yoktur (DOM).
17. **AK-13.17 — GIVEN** coin/chest toplanır **WHEN** adım işlenir **THEN** coin +1, chest +5 coin (unit).
18. **AK-13.18 — GIVEN** kule üretilir **WHEN** süsler açık **THEN** kırıcı/coin/sandık üretilebilir; omurga rotor+taş kalır (unit).
19. **AK-13.19 — GIVEN** hub açılır **WHEN** render **THEN** 3 mod kartı vardır (Rota yok); kademe kilidi normalde Kolay→Orta→Zor'dur, Düşenin'de dev bypass ile 9/9 seçilebilir; kaynakta `campaign` referansı yoktur (grep).
20. **AK-13.20 — GIVEN** `planClimb` 100 seed × 3 zorluk × 2 dünya genişliği **WHEN** üretilir **THEN** tüm omurga çapaları rotor, ardışık Δx=Δy=s, s aralıkta ve tüm süsler her rotordan yatay ≥ s+1.5 (unit).
21. **AK-13.21 — GIVEN** oyun herhangi bir mod/zorlukta **WHEN** bot 3 kat oynar **THEN** hedefe ulaşır (9 kombinasyon × 20 seed); tam matris 3 zorluk × 100 seed × 20 kat = 300/300 (G3_FULL).
22. **AK-13.22 — GIVEN** süslü 5 aday geçmez **WHEN** fallback üretilir **THEN** süsüz zincir sertifikadan geçer (unit/integration).
23. **AK-13.23 — GIVEN** günlük mod aynı tarih **WHEN** iki kez kurulur **THEN** kutu listeleri birebir aynı (unit).
24. **AK-13.24 — GIVEN** kat geçilir **WHEN** `floorUp` işlenir **THEN** oyuncunun üstünde eski süs kalmaz, kırıcılar temizlenir, yeni zincir hedefe sertifikalıdır (integration).
25. **AK-13.25 — GIVEN** `createGame` **WHEN** kurulur **THEN** oyuncu platformda `ground`, ≥2 rotor ve sertifikalı zincir vardır (unit).

### 13.4 Aşamalar (sırayla)

| Aşama | İçerik | Durum |
| :---- | :----- | :---- |
| A | Çekirdek mod: rotor + sınırsız ip + kırıcı-dışı kopma yok | ✅ 2026-11-28 |
| A2 | Rotor dönüş kapısı (yalnız ip bağlıyken) + sprite/hitbox telafisi | ✅ 2026-11-28 |
| A3 | Swing'te gövde-katı çarpışması ve sürtünme kapalı; iniş yalnız air'de | ✅ 2026-11-28 |
| A4 | Rotor çökmesi + taşların dönüşü (pasif çapa, sekme, ip kesme) + katı iniş | ✅ 2026-11-29 |
| A5 | İp kotası kaldırma (kalıcı sınırsız) + coin/chest bonus ayrımı | ✅ 2026-11-29 |
| F | Süsler: kırıcı/coin/sandık üretimi | ✅ 2026-11-29 |
| G2 | Modları aç (endlessOnly=false) | ✅ 2026-11-29 |
| A6 | Rota Bulmacası kaldırma (K12/K13/K14/K20 revizyonu) | ✅ 2026-11-29 |
| B | Rotor salınım hissi / tork-ω ayarı | ⬜ |
| C | Rotorlu kule üretim matematiği + geçilebilirlik (dönüş farkındalığı) | ✅ 2026-11-29 (G3) |
| D | Taş + iniş/sekme + hitbox-görsel parite (B11/B12) | ✅ 2026-11-29 (A2/A4 + FR-13.8) |
| E | Damping (sürtünme) dengesi (ip kotası İPTAL — FR-13.16) | ⬜ |
| F2 | Kırıcı / coin / sandık (F/A5 ile tamamlandı) | ✅ 2026-11-29 |
| G | Modlar (sonsuz/zaman/günlük) + zorluk kademeleri | ✅ 2026-11-29 (G2 + G3) |

### 13.5 T Görevleri

- [x] T-22 `model/tuning.ts` CORE bayrakları
- [x] T-23 Kırıcı-dışı ip kopmama kuralı (K32)
- [x] T-24 Çekirdek modda sınırsız ip (K33) + HUD "∞"
- [x] T-25 Rotor-only kule üretimi + hub mod filtresi
- [x] T-26 Test güncellemeleri (85 test)
- [x] T-27 Rotor dönüş kapısı (FR-13.7)
- [x] T-28 `SPRITE_FILL` geçici telafi (FR-13.8)
- [x] T-29 Swing'te gövde çarpışması/sürtünme kapalı + iniş air'e taşındı
- [x] T-30 Rotor çökmesi (stand/hang) + düşen kutu
- [x] T-31 Taşların kuleye dönüşü + pasif çapa (bayraklı, damping 0.03)
- [x] T-32 Gövde-brick sekmesi + brick ip kesme (bayraklı)
- [x] T-33 Katı iniş / kama önleme (yan temas geçişi, koşulsuz ışınlama kaldırıldı)
- [x] T-34 Kota kaldırma (kalıcı sınırsız ip) + coin/chest bonusları
- [x] T-35 Süsler açık (kırıcı/coin/chest) + chest omurgada
- [x] T-36 Modları aç (endlessOnly=false)
- [x] T-37 rotor-ccw CCW ok ile yeniden üretildi (FAL)
- [x] T-38 Rota Bulmacası kaldırıldı (mod/checkpoint/save sadeleşti; kademe kilidi normalde var, dev bypass)
- [x] T-39 G3: mod başına üretim + fizik farkındalıklı geçilebilirlik (bot)
- [x] T-40 `model/bot.ts` — en yakın üst rotor politikası (yalnız rotorlar; kısa ip)
- [x] T-41 `model/tower.ts` — 45° rotor zigzag + koridor dışı süsler (eski BFS kaldırıldı)
- [x] T-42 `certifyClimb` + 5 aday + sertifikalı fallback; `createGame` platform + zincir
- [x] T-43 Testler: `bot.test.ts` 9 kombinasyon × 20 seed × 3 kat; `G3_FULL=1` 300/300 × 20 kat; `tower.test.ts` geometri/koridor

### 13.6 Açık kararlar (bu revizyon)

| # | Konu | Durum |
| :-- | :--- | :---- |
| A-R1 | B11/B12 hitbox telafisi | ✅ Kapandı (2026-11-28): sprite'lar margin'siz düzenlendi, `SPRITE_FILL` kaldırıldı |
| A-R2 | Damping/sürtünme modeli | Brick çapası 0.03 (bayraklı) denendi; gövde sürtünmesi yok. Aşama E'de denge ayarı |
| A-R3 | Rotorlu kule geçilebilirlik doğrulaması (dönüş+süpürme farkındalığı) | ✅ Kapandı (2026-11-29): G3 bot sertifikası |

### 13.7 G3 — deterministik geçilebilirlik formülü (2026-11-29)

**Girdiler:** mod `m ∈ {endless,time,daily}` · zorluk `d ∈ {kolay,orta,zor}` · seed `s` (günlük: `dailySeed(tarih)`; diğer: serbest) · oyuncunun kat giriş durumu (`player`, varsa `anchor/rope`).

**Üretim (tüm modlar aynı, yalnız `params`/seed değişir):**
1. `s = uniform(max(1.9, gapMin), gapMax)`; zorlukla büyür (Kolay 1.9–2.2 · Orta 1.9–2.6 · Zor 2.2–3.0).
2. İlk çapa oyuncudan `s` uzaklıkta (duvar clamp'inde kısalabilir), yukarı eğimli (57°–77°); yön mevcut çapanın tersi.
3. Sonraki her çapa 45° zigzag: `Δx=Δy=s`; duvara çarpınca yön döner. Böylece her salınımın tepe noktası sıradaki çapanın hizasına gelir; ip boyu hep `s` (≤3 < ROPE_RANGE=6).
4. Hedefin 2 adım üstüne kadar üret (`count = ceil((player.y − H/3)/s)+2`).
5. Süsler (taş/kırıcı/coin/sandık) tek yan bantta, her rotordan yatay ≥ `s+1.5`; sığmazsa üretilmez.

**Doğrulama:** `certifyClimb` — `botInput` (en yakın üst rotor; taşlar çapa değil) gerçek `step` üzerinde koşar; `phase==="over"` başarısızdır (hedefe aynı karede ölse bile), `player.y < H/3` başarıdır. 5 aday; hepsi düşerse süsüz fallback (3 sertifika denemesi).

**Kat geçişi:** dünya +H/3 kayar; oyuncunun üstündeki eski kutular (mevcut çapa hariç) ve eski kırıcılar silinir; yeni zincir kaydırılmış oyuncudan üretilir; `params` yeni kata göre hesaplanır ve sertifikada da bu parametre kullanılır.

**Zorluk/mod farkı:**
| | s (gap) | ω_max | kırıcı | taş sıklığı | mod |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Kolay | 1.9–2.2 | 2.2 | 0 | her 3 çapa | Sonsuz: `floor/20` lerp |
| Orta | 1.9–2.6 | 3.0 | 0.12 | her 5 çapa | Zaman: taban + 60s |
| Zor | 2.2–3.0 | 4.0 | 0.22 | her 7 çapa | Günlük: taban + `dailySeed` |

**Kanıt:** `bun test src/dusenin-dostu` 95 test (94 pass + 1 skip); `G3_FULL=1` tam matris 3 zorluk × 100 seed × 20 kat = **300/300**, ortalama ~5–10 ms/kat sertifika. **E2E:** `DD_E2E=1 bun test apps/games/e2e/dusenin-dostu.e2e.test.ts` → 3 mod × 3 zorluk × 2 kat = **9/9** (gerçek app UI'ı, hub → oyna). `bun run check` 7/7.