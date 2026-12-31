# Bulmacanya — Komple Ürün, Teknik, Skill, İçerik Açılımı ve Monetizasyon Dokümanı

> Sürüm: 0.76
> Kapsam: Ürün vizyonu, oyun portföyü, teknik mimari, skill sistemi, profil seviyesi ve içerik açılımı, achievement sistemi, monetizasyon, 5 yıllık sadakat modeli, yol haritası, riskler
> Değişiklik notu: **RoboKod (Programlama) eklendi** (2026-12-31, SPEC: docs/ROBO-KOD-SPEC.md, onaylı): blok tabanlı komut programlama oyunu — 3 mod × 3 kademe (**Patika** (tek komut dizisi hedefe) · **Sensör** (komutlar + sensör koşullu döngü) · **Usta** (iç içe döngü + tekrar)), 5×5/6×6/7×7 tahtalar, bütçe par+4/+2/+1; simülasyon (ad-ad komut çalıştırma), çözücü (BFS par), 27 el yapımı seviye (≤budget 27/27 doğrulandı); yıldız ≤par 3★ · ≤par+2 2★ · üstü 1★; ipucu "Adım Göster" 2 coin (çözücü adımı); `SKILL_REWARDS.zeka = robo-kod` (zeka 100'de rozet — dikkat→tetro-slot eşlemesinin yanına ikinci ödül oyunu); katalog skills **zeka 1.0 + dikkat 0.3**; hub `robo-kod-hub` (tetro-slot-hub portu, `rewardBlocked` geçidi + triggerPulse); 8 sprite (fal.ai pipeline); i18n TR/EN/RU; model 67 test + app 20 + e2e 17/17. **RoboKod Çalıştır butonu + animeli yürütme** (2026-12-31): run aksiyonu UI'da hiç yoktu — program ekleniyor ama yürütmeye başlanamıyordu (e2e bridge üzerinden `run()` çağırdığı için görünmez kalmış); sahne içinde palet altında tam genişlik birincil **"Çalıştır"** butonu (`play` ikonu, 38. ikon; `editing` + dolu programda aktif). Buton **animeli** koşar: model `beginRun`/`tick` (simulator'ın mevcut `step()`i sürer, ~450ms/karo), robot grid üstünde absolute konumlu — hücreden hücreye **kayarak** ilerler + dönüşte döner (`transition`), pointer rozeti ve çip yokoluşu adım adım gelir, her adımda tıklama SFX. Bridge `run()` senkron kalır (testler), e2e AK-3.x butonla koşup zafer fazını bekler. **Denktaş AK-27.5 e2e flaky düzeltmesi** (2026-12-31): "Aç Taş tanık rota tam eşitlik" testindeki `stage===1 → hv=10` kontrolü her adımda çalışıyordu; stage=1'e geçiş **2 adımlık splitGap**'ta ikinci parçada olabiliyor (hv=10+a, model doğru — kanıt: birim 400 seed 0 fail, probe 12 koşuda yalnız s2'de hv=11..14 fail, ~%30). Düzeltme: kontrol `!sawStageOne` ile yalnız **ilk geçişte** — akış probe'ları silindi; 15/15 koşu yeşil + tam suite 218/218 (önceki 216/2). **TetroSlot tahta çizimi onarımı (K24 rev)** (2026-12-31, SPEC: docs/TETRO-SLOT-SPEC.md K24 rev — T-28): tahta **her modda kendi sabit kuralıyla** çizilir — `min(72vw, 340px)` + `aspect-ratio: 1/1` + inline `repeat(n, 1fr)`. K24'ün iki yan etkisi düzeldi: (1) **siluet/sıra**: ternary `undefined` bırakmıştı → inline `grid-template` kaybolmuş, 25 hücre tek sütuna düşüp **326×10 çubuk** oluyordu; (2) **sayım**: subgrid + wrap gap 8px çakışması köşe hücrelerini 9.5px küçültüyordu (ölçüm: 92.5/102 karışık). Sayım wrap'ı `auto` track + `gap: 3px`'e indi → chip↔hücre merkez ±0.8px; chip'ler **kutusuz** — sabit 34×34 alanda sadece kalın rakam (font-weight 800; boyut 360×760'da oyun box'ı üstü → tahta üstü mesafesi; dikey satır chip'leri aynı). Wrap tahtayı esnetmiyor (622px'e şiip stage'i 21px taşırıyordu → overflow 0; mobil 360px'te de taşma 0). E2E: boyut eşitliği (±0.5px) + overflow 0 + tahta 340px sabit assertion'ları her modda (çubuk regressiyonu `w0 > 30` kanıtıyla yakalanır) + görsel doğrulama (sayım reveal kareleri eşit, silüet 5×5 kare ızgara). **Zafer animasyonu tüm modlarda** — parçalar reel 0→3 tek tek yerleşir (stagger 140ms/parça + 0.35s), modal 1300ms'de çıkar (animasyon bitişi 770ms + ~0.5s nefes; oyuncu ürettiği şekli görür). Model/solver/generator dokunulmadı. **TetroSlot sayım reveal kareleri (K26)** (2026-12-31, SPEC: docs/TETRO-SLOT-SPEC.md K26, onaylı plan görüşmesi): **Sayım modunda hedefin 4 hücresi önceden görünür** — her makaranın **çözüm varyantının** tahtadaki yerleşim kutusundan 1 hücre (`solutionPaths[0]` adım-başına, K=4 sabit, tier bağımsız; deterministik → ek rng çağrısı yok, seed rng sırası korunur). Arama uzayı ~%75 daralır (ölçüm: kolay medyan 38→10, orta 70→15, zor 170→42); geri bildirim (N/4), ipucu, par, solver, Onayla-düz **dokunmaz** — yalnız bilgi katmanı. `TetroLevel.revealCells` + `TetroSnapshot.revealCells` (siluet/sira'da boş); UI `is-reveal` + `[data-ts-reveal]` (silüet yeşilinden ayırt gök mavisi); 2-yol uyumu K22 zincir-bant sırasıyla garantili (ölçüm: 3 tier × 20 tohumda 0/49 uyumsuzluk). Sayım dersi güncellendi (mavi kareler = parça↔kare eşleşmesi). Test: model RED→GREEN (3 tier × 30 tohum: target/kutu üyeliği + 2-yol uyumu + siluet/sira boş; snapshot geçişi) + e2e AK-4.4 (4 `[data-ts-reveal]` + target üyeliği + siluet'te yok) — 24/24 + check temiz. **TetroSlot Onayla-düz + satranç toplamları + col-major** (2026-12-31, SPEC: docs/TETRO-SLOT-SPEC.md K24/K25 + K22 rev, onaylı plan görüşmesi): **Sayım Onayla-düz'e geçti** — hücre tıklama + place + undo + mandal kapısı + sahne-içi undo butonu KALKTI; `confirm` siluet/sayim aynı dal (`tileWith` doğru → 4 parça tek geçişte yerleşir + zafer; yanlış → wrongConfirms+1 + **N/4 Mastermind ışığı**), `TetroApi.place`/`undo` sadeleşti (`TetroPlaceError` board iç geometri için kalır; `undo` ikonu ikon sözleşmesinde durur). **Toplamlar satranç düzeni** — satır toplamı sol başında, sütun toplamı üst başında (sol üst köşe Σ boş); tahtayla aynı 7px iç boşluk + 3px gap ile hücre merkezlerine hizalı (e2e ±2px kanıtı). **K25 col-major YERLEŞTİR** — aday kutular soldan sağa sütun, sütun içinde yukarıdan aşağıya taranır; ilk tamamlanabilir kutu (K20 feasibility aynen), yoksa bu sırayla ilk geometrik kutu + `doomed` (adım-0 sapma 0/2/1 → 0/0/0 kanıtı). K22 bant kuralı **zincir**e geçti (ardışık cx farkı > 1 → yeni bant; bant başları cx'ten monotom) — invariant testi güçlendirildi. 360px'te taşma yok; e2e sayim akışı spin→Onayla (place yok) + satranç geometri + sira col-major 0. sütun. **TetroSlot durum şeridi full-width** (2026-12-30, SPEC: docs/TETRO-SLOT-SPEC.md K23): "1/4 doğru" v.b. Mastermind ışığı şeridi artık makara satırının genişliğine değil, **tüm kasa genişliğine** yayılıyor (`.ts-status { align-self: stretch; width: 100% }`) — içerik (anlatım veya wrong mesajı) ortalanır. 1440px'te şerit 622px (kasa 656, makara satırı 480) + 390px'te taşma yok doğrulandı; unit 73 + e2e 22/22 + check temiz. **TetroSlot kasa içi durum şeridi** (2026-12-30, SPEC: docs/TETRO-SLOT-SPEC.md K23, DilliDüdük K17.7 portu): oyun açıklaması (`ts-guide`) ve durum belirteçleri oyun kutusunun (`.ts-case`) **içine** alındı — `.ts-status` gravür plakası case'in son çocuğu, merkez eksende (1440px'te cx 720=720 hizalı, stage'in tek çocuğu case); varsayılan içerik mod anlatımı, yanlış onayda (sarsıntı `wrong` veya siluet `wrongMatch` N/4 ışığı) plaka `is-wrong` kırmızısına döner ve `[data-ts-wrong]` mesajını gösterir. Düz ekranda çıplak metin/chip kalmaz; model/API değişmedi, e2e `[data-ts-wrong]` sözleşmesi korundu (22/22 yeşil); geometri 1440 + 390px'te taşma yok doğrulandı. **TetroSlot uzamsal slot sırası** (2026-12-30, SPEC: docs/TETRO-SLOT-SPEC.md K22): çözüm yolu parçaları artık gelecekleri kutuya göre **soldan sağa** diziliyor — yatay merkezleri yakın (cx farkı ≤ 1)se aynı bant, bant içinde **yukarıdan aşağıya**; `reel r` = sıradaki parça (siluet'te 0. slot en soldaki parça, sira'da YERLEŞTİR sırası soldan sağa akar). Solver/`tileWith`/`canCover`/`matchCount` dokunulmadı (K19/K20 runtime kararları zaten `solutionPaths`'e bakmıyor); generator `spatialOrder` ile yolları dizip **slot permütasyonu kopyası olan aynı tiling'i tekilleştiriyor** (K18 "1–2 yol" garantisi korunur — aynı tiling iki kez `solutionPaths`'te durmaz). K22 invariant testleri (3 kademe × 30 seed: bant kuralı + tekil yol) + modül doom senkronu 2. derinliğe taşındı; model 73 + e2e 22/22 + check temiz. **TetroSlot mekanik revizyonu** (2026-12-30, SPEC: docs/TETRO-SLOT-SPEC.md §13 T-14..T-18): 3 mod artık gerçekten ayrıştı — **Silüet** Onayla-düz geometrik tiling (5. slot ONAYLA; seçili 4 varyant `tileWith` ile exact-cover, solutionPaths'e bakılmaz; doğru → tek geçişte 4 parça yerleşir + zafer, stagger 0→3×140ms; yanlış → wrongConfirms+1 + **N/4 Mastermind ışığı** = `matchCount`), **Sıra** feasibility-aware **YERLEŞTİR** (5. slot; kol seçtirmeden sıradaki parçayı kalan havuzla tamamlanabilirliği (`canCover`) koruyan ilk kutuya otomatik yerleştirir; bozuluyorsa parça ilk geometrik kutuya + **doomed** şeridi "Çözülemez kaldı" + **Yeniden Başla** — aynı seviye, sayaçlar sıfır, `hintUsed` korunur, çarklar kilitli, boş hedef hücreler pulse; 4. parça otomatik zafer), **Sayım** eski mekanik (hücre dokunuşu + mandal + undo); `place` siluet/sira'da `not-placeable` hatası (K21), `undo` yalnız sayim. Generator: `generateLevel(tier, rng, mode)` — par = `steps(solutionPaths[0])` + 1 (siluet/sayim) / + 4 (sira); ipucu havuzu `hintPaths` ≤2 yol, reel adayları = iki ipucu yolunun varyant birleşimi + çeldirici; solver slot-bağlı `findCoverings` + `tileWith`/`matchCount`/`canCover` (boş hücre + boş havuz → true), cap 8 erken çıkış. DEV bridge `__tetroslot` placeNext/resetBoard ile genişledi. Test: model 71 + modül 12 + e2e 22/22 (9 mod×kademe par/doomed/wrongMatch + siluet N/4 + sayim mandal + sira YERLEŞTİR + sira doomed → Yeniden Başla + restart + responsive 360px). **Ödül kilidi — canlı kilit dili** (2026-12-30): sönük grayscale/disabled gösterim kaldırıldı — ana kart CANLI kalır + sağ üstte rozet `🔒 Dikkat 50/100` (unlock skill rengi `--bc-skill-dikkat`; kart yine hub'a açılır, hover çalışır). Hub'da Başla → **progress CTA**: dikkat rengi tint zemin + %50 dolan iç bar + `🔒 Dikkat 50/100` etiketi + alt ipucu satırı (`reward.lockNote`); kilitli buton/chip `aria-disabled` + **ölü tıklama yok** — dokunuşta shake + ipucu satırı yeşil flash (`prefers-reduced-motion`'da animasyon kapalı). Kademe çipleri zincir kilidi dâhil canlı kilit dilinde (tint + 🔒 + dikkat çerçevesi). Flag (`bc.dev.unlockAll`) yalnız işlevi açar — test'te aynı görünümle girilir. İki CSS tuzağı çözüldü: IonButton solid dolgu `--background-solid` ister; app'ın `.bc-container ion-button` gradient kuralı specificity'yi kaybedecek şekilde `.bc-container ion-button.reward-cta__btn` oldu. e2e AK-reward genişledi (rozet/fill/ipucu/shake + dikkat 100 rozetsiz + test modu aynı görünümle giriş); 42/42 + check temiz. **Hub kademe çipleri** (2026-12-30): geçilen bölüm sayısı alttaki `hub-card__progress` satırından **çip içine** taşındı — 11 hub'da çip artık "Kolay 3" (kilitliyse sayaç + 🔒); toplam bilinen oyunlar oranla gösterir (Game7 `x/10`, Shapetris kampanya `x/100`, günlük `x/24` çipte); `.hub-tier-count` spansı (tabular-nums) + progress satırı/CSS'i kalktı. Düşenin Dostu kat bazlı (bölüm sayısı yok) — dokunulmadı. Şapetris günlük e2e'si mevcut kırığıyla (satır→çip taşınması) düzeldi; ion-button innerText satır kesmesi testi whitespace-normalize ile kurtardı. e2e: tetro 20 + dilli 22 + tas-ustasi/shapetris hedefli testler yeşil. **Ortak ipucu mekanizması** (2026-12-28): DilliDüdük + TetroSlot'ta ipucu artık metin chip'i değil — işaretli çark **dönerek hedefe gider** (ortak `useHintSpin` hook'u, adım adım rotate) ve hedefe oturunca **kilitlenir**: yanık kalır (`is-hint`), geri döndürülemez (DD `rotate` inişte `locked`, TS `hintLockedReel`; hintReel hiç temizlenmiyor). DD'nin 2 sn'lik sönme timeout'u + `dd-hintline` chip'i + yön metni kaldırıldı; e2e iki oyunda dönüş→kilit→no-op doğrular (42/42). Sahne açıklama stili eşitlendi: `.ts-guide` artık `.dd-guide` ile aynı (indigo `#a5b4fc`, 600, opacity .85). Sahne düzeltmeleri (2026-12-28): TetroSlot'ta **Geri Al sahne-içi butona** taşındı (makara satırının altında ghost pill, `data-ts-undo`) — ray'daki ← kalktı, 360×760'ta araç çubuğu tek satır (3 aksiyon); makara üstündeki `1..4` etiketleri kaldırıldı (sol→sağ sıra + aktif/kullanılmış/ipucu vurguları kimlik veriyor); **çıkış ikonu standardı × (`close`)** — `back` (←) kullanan 7 oyun (shapetris, isinci, game7, ezberci, düşenin dostu, desen çarkı, söz kilit) ×'e çevrildi, ikon sözleşmesi 37 (`undo`) e2e 20/20 + check temiz. İpucu vurgusu **kalıcı** — 2 sn'lik otomatik sönme + açıklama üstüne kayan `İpucu: N. kol` chip'i kaldırıldı (bölüm başına 1 ipucu; makara + hücre vurgusu bölüm sonuna dek yanık kalır). TetroSlot **ödül oyunu** kilidi (2026-12-28): `SKILL_REWARDS` eşlemesi zeka→**dikkat** olarak taşındı — TetroSlot, Dikkat %100 olana kadar kilitli; ana ekranda kart disabled temalı (`game-card--locked`, grayscale+opacity; hub'a açılır), hub'da başla/kademe butonları disabled + buton üzerinde "Oynamak için Dikkat yeteneğin %100 olmalı" notu (i18n `reward.lockNote` TR/EN/RU). Görünüm test/prod **aynı**; `bc.dev.unlockAll` flag'i yalnız işlevi açar — "0" → prod kapısı aktif (girilemez), tanımsız/"1" → test modu (butonlar tıklanır, oyun açılır; kod varsayılanı açık). Saf karar `rewardSkillForGame` + `rewardLocked` (skill.test G5 ×2); zincir kilidi flag'den bağımsız daima işlevsel; e2e 3 senaryo (prod kilit / dikkat 100 / test modu girişi). Sahne düzeltmesi: "Geri Al" aksiyonu çıkış okuyla karışmasın diye kendi `undo` ikonunu aldı (37 ikon) — ← artık yalnız çıkış. TetroSlot UI revizyonu (2026-12-28): **ortak `SlotReel`** — DilliDüdük trampeti (3 görünür satır, maske gradyanları, amber payline + yan çentikler, sürükle-döndür, üst/alt 1/3 dokunma bölgeleri) `apps/games/src/shared/SlotReel.tsx` + `slot-reel.css`'e çekildi, iki oyun da kullanıyor; TetroSlot'ta **üstteki mandal kalktı** — onay, makara şeridinin **5. hücresi** olarak tam slot boyutunda Onayla kutusuna taşındı (4 parça yerleşince yeşil glow, yanlış onayda sarsıntı); `.ts-reels` tek sıra 5 sütun grid (flex-wrap yok) + dar ekranda (≤480px) sıkı ölçekler (`--ts-row`/`--ts-prev-cell`) → **360×760'ta taşma yok** (e2e: 5 hücre tek satırda, eşit y, sağ kenar ekranda); geniş ekranda kasa 680px'e büyüdü, slot satırına max-width 480px (büyük ekranda hücreler şişmesin); satır 44px + önizleme hücresi 10px → dikey I (|) payline bandına tam sığar; çark geçişi overshoot'suz ease-out (bırakışta geri zıplama bitti — ortak SlotReel, DilliDüdük'e de); metinler "mandala bas" → "Onayla'ya bas" (TR/EN/RU); e2e solve en kısa çözüm yolunu seçer (par garantisi, seed flakiness bitti); DilliDüdük e2e 22/22 regresyon yeşil. TetroSlot eklendi (2026-12-28, SPEC: docs/TETRO-SLOT-SPEC.md): tetromino kaplama oyunu — **4 makara** her koldan 3–5 parça rotasyon adayı taşır; oyuncu parçayı döndürmez, kol döner (K17); tahtaya dokunarak bırak, 16 hücrelik silüeti tam doldur, **mandal onayı** (yanlış onay: sarsıntı + buzz, ceza yok); 3 mod × 3 kademe (**Silüet** · **Sayım** (satır/sütun toplamları, hücre gizli) · **Sıra** (kollar 0→3, undo sırayı açar)); generator tohumdan **1–2 çözüm yollu** hedef üretir (solver exact-cover tüm yolları sayar, 3+ reddeder; K18); par = min kol adımı + 1 mandal (K10); yıldız ≤par 3★ · ≤par+2 2★ · üstü 1★; ipucu `Parçayı Göster` 1 coin (seviye başına 1 hak); yeni `kasa-kolu` ikonu (36 ikon); katalog skills **zeka 1.0 + hafiza 0.4 + dikkat 0.3**; `SKILL_REWARDS.zeka = tetro-slot` (ilk reward eşlemesi — zeka 100'de rozet); hub `tetro-slot-hub`; model 49 test + hub progress 6 test. DilliDüdük K15 (2026-12-25): hub'da **çalışacağın diller** seçimi (en az 2, varsayılan TR/EN/RU, `dilliduduk.langs` kalıcı); 2 dil seçilince oynanan dil çarkı kilitli kalır (temel mekanik), oynanan dil seçili değilse kilit yok ipucu yine oynanan dilde; çarklar sayıya göre yerleşir (2: 1×2, 3: 1×3, 4: 2×2, 5: 3+2 ortada, 6+: 3'lü satırlar, dikey kaydırma); model `languages` + `normalizeLangs`; e2e 21 test. DilliDüdük K14.8 (2026-12-25): `?` anlamı çark altında **tüm satır genişliğinde** tek panelde açılır; vurgulu **dil etiketi** (English/Türkçe/Русский) + kelime + anlam + `×` kapat; `lang` attribute ile EN etiketindeki TR uppercase `İ` hatası düzeldi; e2e 20 test. DilliDüdük K14.7 (2026-12-25): aktif/aranan kelime çarkın **orta satırında**, kalın (900) ve amber payline bandında (yan çentikli); komşu kelimeler soluk — kollu makine hissi; e2e 19 test. DilliDüdük K14 UI/UX revizyonu (2026-12-25): **sürükle-döndür çarklar** (dikey sürükle → adıma yuvarlanır + yaylanır; görünmez ▲▼ dokunma bölgeleri erişilebilirlik için), **kasa teması** (kasa çerçevesi + LCD ipucu paneli + zaferde açılan mandal + yivli/trampet çarklar + eşleşme/ipucu vurguları), megafon ve `?` butonları çark altı **aksiyon satırına** taşındı (mobil çakışma bitti), **WebAudio tik/açılış akoru** (asset yok), çarklar **saran grid** (3+ dil ölçeklenir), uzun kelimeler ölçeklenir; e2e 18 test. DilliDüdük eklendi (2026-12-25, SPEC: docs/DILLIDUDUK-SPEC.md): dil kelimesi öğrenme oyunu (orta profil) — **kasa kilit çarkları**: her çark bir dil (TR/EN/RU), oynanan dildeki kelimenin diğer dillerdeki karşılığını çarkları döndürüp hizala; 3 mod × 3 kademe (**Kasa Kilidi** · **Düdük Dinle** (hedef yalnız sesle) · **Anlam Avı** (anlamdan bul); çark başına 3/5/10 kelime); **megafon** her kelimeyi kendi dilinde okur (build-time edge-tts ile **753 MP3 bundle**, runtime tam offline), **anlam** butonu kelimenin anlamını oynanan dilde gösterir; veri **Wikidata (CC0)** otomatik aracıyla üretilen 251 kavram (tr/en/ru kelime + kısa anlam; `tools/build-dilliduduk-words.mjs` + `build-dilliduduk-audio.mjs`, dil-parametreli `tools/dilliduduk/config.mjs` — yeni dil = satır + yeniden üretim); yeni `whistle` ikonu (35 ikon); katalog skills **kelime 1.0 + hafiza 0.6 + zeka 0.3**; hub `dilliduduk-hub`; moda özel dersler; model 20 test + hub progress 6 test + e2e 16 test. Denkilit K29.5 (2026-12-24): `isin` HUD okuyucu çipleri sadeleşti — soldaki `yön + işaret` etiketi kaldırıldı (küçük/karıştırıcıydı), yön oku büyük-kalın ve işaret renginde; çipin çerçevesi işaret renginde (mor `+`, amber `−`); ayırıcı `←` yerine `=` (batı okuyla karışmasın); tutunca yeşil, çipler responsive. Denkilit K29 ek (2026-12-24): `isin` modunda yalnız ışın çizgisi değil, **her ışın yönündeki sayı çipleri de o ışının işaretiyle aynı renk halka** taşır (mor `+`, amber `−`; tutunca yeşil) — yönlerdeki yuvarlaklara bakınca hangi işlem olduğu anında belli; ipucu/ders metni güncellendi; e2e K29 assertion'ları yön çiplerini de kapsıyor. Denkilit K29 revizyonu (2026-12-24): **halka→terim renk eşlemesi** (denklem + çark) — 12 hizasındaki okunan sayı çipi, HUD ifadesindeki terimle aynı renk kenarlığını taşır (cyan·pembe·limon·mavi·turuncu; op dolgularından ayrı kanal), seçili halkanın çipi+terimi parlıyor; **`isin` ışın rengi = merkez rozet işareti** (mor `+`, amber `−`; tutunca yeşil; Zor'da çift renk bilinçli); mod ipuçları ve ders adımları güncellendi; e2e 17 test. DenklemKurdu K16 revizyonu (2026-12-24): Günlük Kolay'da kör 'ikisini de çevir' stratejisi bitti — **desen takvimi**: 24 saat = 8 paket × (sol · sağ · ikisi birden), paket içi sıra karışık, ardışık aynı desen yok (tarih tohumlu, herkes aynı; ör. `ABS|BAS|ASB|…`); kırık aralığı kademe başına **1–2 / 2–3 / 3–4**; çözüm desenleri havuzdan eşit seçilip sabit tutularak kombinasyonlar ≈ %25 dengelendi (önce `++` %35 / `−−` %4); Günlük'te benzersiz çözüm şartı; Kolay `par` = desen boyu (1↔2 → 16 tek + 8 çift kırık), bütçe par+3; havuzlar aynen (Kolay + −). DenklemKurdu K15 revizyonu (2026-12-24): Günlük Denklem kademe merdiveni yukarı çekildi — **Kolay 2 işaret** (`+ −`, 4 kombinasyon: gerçek karar), **Orta 3 işaret** (`+ − ×`), **Zor 4 işaret** (`+ − × ÷`); Orta/Zor'da tohumlu sabit parantez şekli (artık 3–4 işarette de), par payları 3/2/1; mobil ifade satırı sıkılaştırıldı (Kolay 360px'te tek satır). Hub tazeliği düzeltmesi (2026-12-24): oyundan X ile çıkınca altta kalan oyun detay sayfası (hub) ilerleme/checkpoint verisini yenilemiyordu (hub'lar veriyi yalnız render'da okur; overlay kapanınca re-render tetiklenmiyordu). Tek yerden çözüm: `game-shell/active-module.ts` oturum sürümü store'u (`subscribeSession`/`getSessionVersion`) — `setActiveModule` modülün `exit`'ini tek noktada sarar ve her açılış/kapanışta sürümü artırır; `App.tsx` `useSyncExternalStore` ile abone olur → alttaki hub navigasyon/remount olmadan taze veriyi okur (tüm oyunlar, hub/modül dosyalarına dokunmadan). Test: `test/active-module.test.ts` + Denktaş e2e çıkış-sonrası-taze + DenklemKurdu günlük 2. çözüm (profil değişmeyen kayıt) tazelik assertion'ı. DenklemKurdu K14 revizyonu (2026-12-24): oyun **orta/üst profil**e yükseldi — kademeli işaret havuzu (Kolay `+ −` · Orta `+ − ×` · Zor `+ − × ÷`), **matematik önceliği** (× ÷ önce, + − sonra; parantez anlamlı), Günlük Zor'da tohumlu **sabit parantez şekli** (`(a ± b) × c ± d`); **tam bölme** şartı (÷ yalnız tam bölünürse seçilir; işaret çevrimi `+ → − → × → ÷ → +`, geçersiz ÷ otomatik atlanır — 1 tık; önceki işaret değişince bozulan ÷ sonucu `?` kırmızı kesikli gösterilir); `par` 4^k durum üzerinden BFS ile kesin; modulus hariç; model 37 test + e2e 14 test. DenklemKurdu eklendi (2026-12-24, SPEC: docs/DENKLEM-KURDU-SPEC.md): orta profil hesaplama + kelime oyunu — 3 mod × 3 kademe: **Kelime Avı** (denklem → harf kodu → gizli kelime; çoktan seçmeli; 3 yanlış = kayıp; ipucu doğru seçeneği vurgular), **İşlem Serisi** (sonuç merdiveni: her sonuç sonrakinin girdisi; +/− çevirme, BFS par, bütçe par+4/+2/+1, geri alma, çıkmaz uyarısı), **Günlük Denklem** (TetroVizyon K36 saatlik seri deseni: 24 saat yuvası, tarih+saat+kademe tohumu, saat/zorluk kilitleri, günde 1 kez coin+skill, hub'da aynı slot arayüzü). Yeni `wolf` ikonu (34 ikon); katalog skills **hesaplama 1.0 + zeka 0.6 + kelime 0.3** (SKILL_REWARDS boş); dil havuzu (TR/EN/RU) `wordsFor(lang)`; hub `denklem-kurdu-hub` (3 mod kartı + günlük slot satırı); moda özel 2 adımlık dersler; model 31 test + hub progress 9 test + e2e 13 test. TetroVizyon K36 (2026-12-24): **Kampanya/Günlük süre baskısı kalktı** — süre ileri sayar (`elapsed`), zafer puanı = `max(1, 10−ipucu) + max(0, round((par−geçen)/10))` (par = levelSeconds tablosu); Sonsuz'da geri sayım + kayıp aynen. **Günlük 24 saatlik seri**: zorluk başına günde 24 puzzle (tohum `gunluk.<tarih>.<saat>`), saat yuvası `h ≤ şimdiki saat` olunca açılır — herkes aynı seriyi görür; hub'da 24 saat çipi (çözülen ✓ yeşil, gelecek kilitli) + `Kolay x/24` sayaçları + Devam; zafer sonrası "Sonraki" açık yuvaya geçer; "Bugün tamamlandı" kilidi kalktı, zorluk zinciri bugünkü çözümlere bağlı; günlük coin+skill günde 1 kez (ilk çözüm). TetroVizyon aktif token glow düzeltmesi (2026-12-24): aktif tepsi parçasının arkasındaki glow sprite'ı büyütülmüş kopyaydı (net neon çizgide iç içe ikinci tetromino gibi görünüyordu); aynı boyut + güçlü blur'a çevrildi — artık yalnız yumuşak hale. TetroVizyon neon token sprite'ları (2026-12-23): `neon/cell.png` vektörden yeniden üretildi (`tools/make-neon-cell.mjs`: koyu cam gövde + net beyaz neon çerçeve + cyan iç çizgi + yumuşak hale) ve `compose-tetromino` ile `tile_0..6.png` yenilendi — tetromino kenarları artık tahta kareleri gibi net/parlak (eski AI hücresi soluk-bulanık çizgiydi). Oyun ekranı HUD (2026-12-23): header coin chip'i aksiyon grubuna alındı — küçük ekranlarda İpucu'nun hemen yanında kalır ve ses butonu kalktığı için aksiyonlarla birlikte tek satırda/tek grup hâlinde sarar (aksiyonlar alt satıra tek başına düşmez). YolGezer harita dış çerçevesi (2026-12-23): N×N elmas tahtanın 4 köşesini birleştiren kalın cyan dış sınır eklendi — ekrana bakan ön/alt kenarlar dâhil tüm harita kenarı belirgin çerçeveyle çizilir (iç kenarlar çift çizgi olduğu için dış sınır kayboluyordu). YolGezer izometrik harita dikey hizalama düzeltmesi (2026-12-23): dikey span `2N+4` + simetrik `yPad`/`Y_OFFSET=1.6` — içerik (elmaslar + ön/alt kenar, eksen etiketleri, oyuncu tetra'sı) artık alta yaslanmıyor; yüksekliğin kısıtladığı geniş-kısa ekranlarda öndeki elmasın ekrana bakan alt kenarı ve son eksen etiketi kırpılmıyor (layout testi 6 test). Ses kontrolü tek noktaya indi (2026-12-23): HarfGüder ve Düşenin Dostu oyun ekranlarındaki `Ses` (mute) butonu kaldırıldı; ses yalnız ana Ayarlar'daki açma/kapama anahtarından yönetilir (hub'lar `soundEnabled: loadSettings().sound` ile geçirmeye devam eder). İlgisiz `setMuted`/`snapshot.muted` API alanları temizlendi. Mobil fine-tune (2026-12-23, yalnız ≤767px media query — masaüstü değişmedi): GameHero'da sağ sütun yatay kompakt pill sırasına döndü (Geri ikon-only + Tema + Coin üst satırda; başlık/açıklama/Nasıl Oynanır alt satırda); hub kademe çipleri ≤480px'te sıkıştırılarak 4 kademe (Uzman dâhil) tek satıra sığar; ana ekran oyun kartlarında ikon + ad aynı satırda, açıklama ve skill tag'leri alt satırda. Çip görsel dili (2026-12-23): Denkilit'te dolgun parlak fildişi sayı çipleri + renkli operatör rozetleri; aynı dil DesenÇarkı'ya (dolgun renkli şekil çipleri, merkez hedef rozetleri — gizli modda renk sızmaz nötr çip) ve SözKilit'e (fildişi/altın parlak harf çipleri) taşındı (ortak `shared/glossyChip.ts`, Pixi). Denkilit: isin modunda merkezde yön→işlem rozetleri (+, −; tutunca yeşil halka); cark op rozetleri dolgun mor/amber (0.6 token). Denkilit K28 revizyonu (2026-12-23): **Çift Pencere kaldırıldı** (İşaret Işınları'nın kopyasıydı); mod seti **Denklem Kadranı · Çark Denklemi · İşaret Işınları**. Denklem Kadranı'nda operatör halkaları kalktı — sayı halkaları 3/4/5, işaretler HUD ifade satırında kompakt buton (dokun = +↔−, Kolay'da sabit +). Yeni **Çark Denklemi** (`cark`): sayı+operatör halkaları dönüşümlü, op halkaları döner (K 5 bant / O 7 / Z 7; op çipleri 0.6 token dolgun renkli rozet — `+` mor, `−` amber, op bantları 0.62 token — sayılar kadar yer yemez ama göze çarpar). Geometri sıkılaştırma: sayı çipi **0.85 token** (tüm modlar), `isin` yuvaları **8/12/16/20** + iç yarıçap **1.28 token** (dev boşluk gitti), bant-tabanlı `ringAt`; 360px'te Zor token ≥ 24. İpucu önce ilk yanlış kadranı, yoksa ilk yanlış işareti çözer; `toggleOp` API. e2e 16 test. **Denkilit** (yeni hesaplama oyunu, orta profil, 2026-12-23, SPEC: docs/DENKILIT-SPEC.md): SözKilit/DesenÇarkı kadran kilidi + matematik — iç içe DOM kadranlar sürükleyerek döndürülür; 3 mod × 3 kademe (K28 ile yukarıdaki set); tersine deterministik üretim + çözülebilirlik/fuzz; kayıp yok, yıldızsız skor (`max(100, kadran×ışın×80 − hamle×5)`); tek ipucu `Halka Göster` 1 coin; moda özel 2 adımlık ders; skill **hesaplama 1.0 + dikkat 0.5**; yeni `dial` ikonu (33 ikon), `denkilit-hub`, katalog 9 oyun, i18n TR/EN/RU. Denktaş K27 revizyonu (2026-12-23): **Aç Taş Gezgin Bulmaca** — eski reçete/çift seçimi kalktı; aç taş yalnız 4 yönlü **komşu** taşları yer, yediği taşın **yerine geçer** (eski hücreye tuzaksız yeni taş), aşama hedeflerine **tam eşitlikle** sırayla ulaşılır (aşma aşamayı tamamlamaz); **tuzak taşlar** (`−`, kademe 1/2/3; `af − v`, açlık −25, af<1 red); **Geri Al** açlık −25 yakar; tersine **tanık rota** üretimi + ipucu sıradaki taş (tanık dışında ipucu yok); Koyu tuval/tahta paneli arka planı kalktı (sahne tema arka planına oturdu). Denktaş K26 revizyonu (2026-12-23): Kırık Tablet'te hedef uçları oyun başına **tek yön** (tüm satırlar aynı yanda, tüm sütunlar aynı uçta — yön tohumla random); yerleşim tek yatay + tek dikey gutere indi, mobil 7×7 taşları 42px'e büyüdü; **tamamlanmışlık vurgusu**: eşitlenen hedef chip'i dolgun yeşil + glow, yapılmamış sönük amber; kilit yok — eşitlik canlı, zincirdeki işaret çevrilince bozulabilir (paylaşımlı işaret gereği). Denktaş K25 revizyonu (2026-12-23): Kırık Taş → **Kırık Tablet** — dama matrisi (Zincir ile aynı dil), satır ve sütun zincirleri; **paylaşımlı işaret** (tek çevirme iki sonucu etkiler); hedef uçları her oyunda rastgele (sol/sağ, üst/alt); kademe = boyut **5×5 / 6×6 / 7×7** (par+4/+2/+1, 6×6'da 2 ölü köşe taşı); `|a−b|` değerlendirme, çıkmaz uyarısı, ipucu, geri alma, Yeniden = yeni tahta korunur; **TetroVizyon deseni step hesabı** (`calculateTasLayout` + ResizeObserver) tüm Denktaş modlarına gelir (sabit piksel/breakpoint kalkar, mobilde 7×7 sığar); e2e 18 test. Denktaş K24 revizyonu (2026-12-23): İşlem Zinciri'nde yön profili kalktı — tek matris mantığı (dönüş serbest); kademe = **matris boyutu + tıklama payı**: Kolay 3×3 `par+4` · Orta 4×4 `par+2` · Zor 6×6 `par+1`; işaretli çıkarma (K23) korunur; taş boyutu matrise göre ölçeklenir; e2e dönüş-serbest testi. Denktaş K23 revizyonu (2026-12-23): İşlem Zinciri matrisi **6×6 kare dama** (18 sayı + 18 operatör; her satır/sütunda tam 3 sayı — herhangi bir satır/sütun tek hat kullanılabilir) ve **işaretli çıkarma** (3−6 = −3, tıklama sırası sonucu belirler; yalnız İşlem Zinciri — Kırık Taş/Aç Taş aynı). Denktaş K22 revizyonu (2026-12-23): İşlem Zinciri sabit **5×5 dama matrisi** (13 sayı + 12 operatör, büyük taşlar) — kademe artık **yön profili**: Kolay tek hat (0 dönüş, oyunda dönüş yok sayılır) · Orta tek hat + çapraz (en fazla 1 dönüş) · Zor matris (serbest, tanık rota 2+ dönüş); bütçe `par+3`; **çıkmaz uyarısı** ('Çıkmaz yol — Geri Al') + geri al vurgusu; **Yeniden = yeni tahta** (yeni tohum); 200 tohum × 3 kademe fuzz testi; e2e 18 test. Denktaş K21 revizyonu (2026-12-23): **İşlem Zinciri → Matris Labirenti** — dama deseni sayı/operatör matrisi + HEDEF sayı; bir sayıyla başla, komşu işaret ve sayıyla ilerle, hedefe ulaşınca dur (geçilen hücre tekrar kullanılamaz; tık bütçesi par+2, geri alma 1 tık, solver ipucu yolu); Kademe Kolay/Orta 3×3, Zor 4×4; Kırık Taş UX netleştirildi (yönerge + operatör dokunma nabzı), moda özel 2 adımlık mini dersler (`tas-ustasi.tutorial.<mod>`). TaşUstası → **Denktaş** (K16-K20 revizyonu, 2026-12-23): mod seti yenilendi — **İşlem Zinciri** (komşu sayı/operatör çökertme; tıklama sınırı par+2, geri alma 1 tık, yıldız par/par+1/par+2; kademe topolojisi: Kolay düz hat, Orta çapraz kilit taşı, Zor 3×3 ızgara satır+sütun hedefli), **Kırık Taş** (kırık +/− operatörleri çevir, canlı sonuç hedefe eşitlensin; par = min çevirme), **Aç Taş** (aşamalı hedef zinciri 2/3/4 aşama; Zor'da çıkarma reçeteleri); tersine kurulum + solver/ipucu (tek tür `ipucu` 1 coin), e2e 17 test; skill tag hesaplama 1.0 + zeka 0.5. Eski Ustalık Yolu/Günlük kaldırıldı. TaşUstası (hesaplama, düşük profil) portföye eklendi (2026-12-23, SPEC: docs/TAS-USTASI-SPEC.md): pip'li sayı taşları (≤9 zar deseni, ≥10 altın onluk çubuk + köşe rakamı), serbest füzyon (herhangi iki taş toplamı; Zor'da `+ / −` işlem seçici — büyük taş küçüğü yer) ve Aç Taş modunda reçeteli besleme (`af ± x = N`, açlık −%25/yanlış); 3 mod (Ustalık Yolu / Aç Taş / Günlük Bahçe) × 3 kademe (4×4/5×5, donuk taş, hedef 10–30, hamle sınırı, yıldız 1–3); ilk açılışta 3 adımlı TutorialModal; ipucu `Çifti Göster` 1 coin; coin `levelCoinReward` + günlük 5 coin + skill (hesaplama 1.0 · dikkat 0.5 — hesaplama skill'inin ilk oyunu); yeni `merge` ikonu (32 ikon); katalog 8 oyun; `tas-ustasi-hub`; e2e 16 test. İpucu Paketleri modalı + hub butonları + Nasıl Oynanır modalları (2026-12-22): coin vitrini baştan tasarlandı — amber coin medallionlu bakiye kartı, ikonlu/etiketli/fiyat chip'li paket tile'ları (hover lift+amber glow), pill reklam satırı, 460px lg kart; hub CTA'ları primary→tertiary gradient pill (glow, 15px), kademe chip'leri 31px+, `Nasıl Oynanır?` pill butonu; ortak `games/shared/TutorialModal` — TetroVizyon/HarfGüder/Düşenin Dostu ders overlay'leri koyu modal (ikon dairesi, adım noktaları 1/3, `game-btn` pill + ghost, kapat). Uygulama geneli tasarım dili birleştirmesi (2026-12-22): `app/recipes.css` — 7 hub'ın Ionic kartları borderlı lg kart + primary accent başlık, CTA'lar primary pill (glow), kademe butonları tintli outline pill; hub'lardaki tüm inline style/hardcoded `#999999` kaldırıldı. Oyun içi ortak `game-btn` (solid/ghost/amber pill) — LevelEndModal + tutorial + rehber butonları tek sınıf; `game-chip`/`game-coin-chip`/`game-action`/ray stat'ları (md kart) tokenize edildi ve hover geçişleri eklendi. HintSheet paneli lg radius + primary tint border + pill butonlar (44px) + amber token chip'leri; CoinShopModal ikonlu başlık (amber coin kutusu) + lg kart + hover lift glow paketleri + pill reklam satırı. Ana ekran oyun kartları lg radius + primary hover glow; modal bölümleri lg kart. DESIGN-LANGUAGE §2-4 reçeteleri güncellendi. Ana ekran header gamify (2026-12-22): seviye göstergesi SVG halkalı mini madalyon + `Seviye`/`X / Y` puan (mobilde yalnız madalyon), profil detay + ayarlar butonları 44px primary-tint kare tile'lar (hover lift/glow), ipucu/coin butonu amber pill (dairesel coin ikonu + bakiye + `İpucu` + amber `+` rozeti); tümü 44px yükseklikte, 360px'e kadar tek satır. Ayarlar modalı gamify görünüm (2026-12-22): dil seçimi bayraklı kartlar (TR/EN/RU özel SVG bayraklar), tema seçimi ikonlu kartlar (`sun`/`moon`/`auto` — icon seti 31), ses satırı durum ikonu (`sound-on`/`sound-off`) + özel erişilebilir switch (`role=switch`); aktif seçimde primary kenarlık/tint + check rozeti; modal 520px. Profil/Seviye detay modalı gamify (SKILL-SISTEMI K11-K14): 5 yeni el çizimi skill ikonu (beyin/göz/kart destesi/hesap makinesi/kitap; refleks mevcut şimşek) — set 28 ikon; skill rütbeleri (`Çaylak 0-24 · Amatör 25-49 · Usta 50-74 · Efsane 75-99 · MAX 100`); SVG halkalı + glow'lu seviye madalyonu, `Sonraki seviyeye Z puan` mikro barı, renkli ikonlu skill kartları + gradyan parlayan bar + 100'de yıldız/amber glow; modal 520px; `--bc-skill-*` renk token'ları tek kaynak. Skill sistemi (2026-12-22): 6 skill (zeka, dikkat, refleks, hafiza, hesaplama, kelime) + 7 oyunluk onaylı katsayı matrisi `GAME_CATALOG.skills`'te tek kaynak; kazanım formülü `gain = round(BASE × weight × tierMult)` (BASE 1; kolay 1 · orta 1.5 · zor 2 · uzman 2.5) — 7 hub save yolu `skillGains` + `applySkillGains` ile profildeki skill'lere yazar (0–100 kenetli, coin'den bağımsız); ana ekran kartlarında skill tag chip'leri (açıklamalardaki eski skill ibareleri kaldırıldı), profil modalında 6 skill + `0/100` göstergesi; `SKILL_REWARDS` boş harita (ödül oyunu yalnız developer belirtince bağlanır). Coin UX özen (K19-K21): TetroVizyon/HarfGüder/Düşenin Dostu ipuçları da coin'e bağlandı (TetroVizyon 1/1 · HarfGüder 1/2/kurtarma 2 · Düşenin Dostu 2/1); ipucu butonlarında sağda ortak coin fiyat chip'i, bakiye yetersizse disabled; hub'larda tam genişlik `CoinWalletBar`; ikon setine `coin` ikonu (23 ikon) — coin her yüzeyde aynı ikon, tabular-nums standart tipografi/ölçek. Coin UX bütünlüğü (K18): tüm oyunlarda tek `HintSheet` (ipucu butonları + "Coin al" satırı: bakiye + vitrine gidiş); oyun içi coin chip'i (bakiye + "+" rozeti, header/sağ ray); home/hub coin chip'lerine "+" affordansı + ilk açılış pulse'ı (onboarding); `shopBridge` v2 reaktif bakiye. İpucu ekonomisi v2 (FAZ-ODEME-ENTEGRASYONU): abonelik modeli kaldırıldı; tek gelir coin paketleri (20/100/500/1000 coin = 10/40/150/250 TL) + ödüllü reklam (1 izleme = 1 coin, günlük 8 tavan). `ECONOMY` tek kayar shared'de (`levelCoinReward`: kolay 2 bölümde 1 · orta 1'de 1 · zor/uzman 1'de 2, `DAILY_COIN_REWARD=5`, `AD_*`, `COIN_PACKS`, `DAILY_FREE_HINTS=2`); oyun modülleri coin yaymayı bıraktı, hub'lar kademe tablosundan krediliyor (düşenin-dostu oyun içi coinleri korunur). Bölüm sonu modalında animasyonlu "+N" coin rozeti + ana ekran coin rozeti pop animasyonu (UC-7). Günlük ücretsiz ipucu herkese 2. Marka görselleri (`tools/build-brand-assets.mjs` — banner'dan deterministik üretim): dark tema banner varyantı (`bulmacanya-header-dark.png`; krem gölge → soğuk mavi ışıma, harfler açılır — `data-theme` ile CSS'ten geçiş), kare uygulama logosu (lacivert zemin + banner'daki "B" glifi, `apps/app/assets/bulmacanya-logo.png`), favicon (`apps/app/public/favicon.png` + `index.html` linkleri), Android ikonları (legacy/round/adaptive foreground, 5 yoğunluk + `ic_launcher_background.xml` lacivert). DesenÇarkı kademe revizyonu (R2): 4 kademe → 3 kademe (AGENTS "3 mod × 3 kademe" kuralı) — Kolay K+G (tuzaksız, 3 halka), Orta K+G+D (tuzaklı, 3 halka), Zor K+G+D+B (tuzaklı, 4 halka); Uzman kalkar (içeriği Zor olur), eski `uzman` checkpoint/ilerleme kayıtları yutulur (K17). Ezberci mekanik revizyonu (Revizyon 2) — "aç-yaz" kopyalama döngüsünü kırmak için: kelime başına 1 ücretsiz "Göster" süpürmesi (m penceresi kelime üzerinden adım adım kayar, süpürme sırasında girdi kilitli), manuel açma bütçesi (Kolay L−1, Orta/Zor L−2), yanlış kilit/seçimde emniyet supabı (ilk kapalı kutu açılır, bütçe/opens artmaz, kelime kazancından −20), Karışık modu artık yazdırmıyor — 4 aday arasından seçtiriyor (aynı uzunluk, ortak harfli çeldiriciler), Sis Kalktı ipucu ikinci süpürme. Ezberci görsel netlik (R2.1): bütçe bittiğinde yanlış kilit supabının ulaşamadığı kapalı yuvalar kilitsiz/yanlış bilgi vermemesi için kilit ikonuyla işaretlenir (ek metin yok; bütçe göstergesi tükenince kırmızı). Ana sayfadaki düz "Bulmacanya" yazısı marka banner görseliyle değiştirildi (`bulmacanya-header.png`); Android uygulama ikonu `bulmacanya-logo.jpeg`'ten üretildi (adaptive + legacy + round, 5 yoğunluk); release APK imzalama yapılandırıldı (yerel keystore — android/ gitignore'lu). Tüm oyunların bölüm sonu modalları tek bileşene taşındı (`LevelEndModal`): başarı = altın çerçeve + zümrüt/amber şerit + yıldız rozet, başarısızlık = kırmızı çerçeve + close rozet; modal faz değişiminden 700 ms sonra iner (sonuç önce sahnede görünür). Ezberci ipucu ekonomisi eklendi — Gözetle (1 coin: seçilen kapalı yuvayı 3 sn gösterir, açma saymaz), Sis Kalktı (2 coin: tüm harfler 2 sn, kelime başına 1 kez), Süre Ekle (2 coin: Fırtına +15 sn); ipuçları `opens`/skoru değiştirmez, bedel yalnız coin (shell `coinHintHost`). Arayüz TR/EN/RU çevrildi — uygulama kabuğu (ana ekran, ayarlar, profil, katalog) ve 7 hub (mod/kademe adları+açıklamaları, butonlar, uyarılar) tam çevrili; SözKilit ve Ezberci oyun içi metinleri de dile bağlı (shared UI_STRINGS). Dil değişimi ayarlardan anında uygulanır. Kalan (oyun içi sahne metinleri TR): HarfGüder, TetroVizyon, Düşenin Dostu, YolGezer, DesenÇarkı. Çok dilli içerik: EN (456) ve RU (372) kelime listeleri eklendi (EN: FrequencyWords en_50k + dwyl/english-words Unlicense; RU: danakt/russian-words MIT + FrequencyWords ru_50k; veri CC BY-SA 4.0 atıflı, küratörlü seçim). Alfabeler (TR 29 / EN 26 / RU 33 — Ё ayrı), dil başına kategori görünen adları ve `language` modül opsiyonu eklendi; SözKilit, HarfGüder ve Ezberci artık ayarlardaki dilin sözlüğünü/alfabesini kullanıyor. UI metinleri hâlâ TR (tam çeviri A1). Kelime havuzu genişletildi (62 → 414): frekans derlemleriyle çapraz doğrulanmış küratörlü parti (hermitdave/FrequencyWords MIT, csariyildiz/turkish-wordlist MIT); tier uzunluğa göre (3-4 kolay, 5 orta, 6-8 zor) ve 298 kelimeye 21 kategori atandı. SözKilit artık moda-duyarlı havuz kullanıyor: Bilmece kategorili (298), Anahtar/Turbo tüm kelimeler (414); HarfGüder havuzları da 414'e çıktı. Ezberci havuzları ~300 kelime. Ezberci (sisli harf penceresi; Sıralı/Karışık/Fırtına × Kolay/Orta/Zor) portföye eklendi — tek kelime, maks m harf açık, en eski açık otomatik kapanır, alfabe tepsisinden sürükle-bırak, doğru kilitte sis kalkar, yanlış kilitte +2 açma; bölüm 5 kelime, coin +1/bölüm. DesenÇarkı (halka + yön ışını hizalama) portföye eklendi — 3 mod (Açık/Gizli/Turbo) × 4 kademe (Kolay K, Orta K+G, Zor K+G+D, Uzman K+G+D+B), tam dolu halkalar (16…40 yuva), çözümden üretim garantisi, tuzak merdiveni (1/2/3/4 geçiş), segment ışıma, merkez pusula madalyonu, coin +1/bölüm, ipuçları coin ile (halka 1 / eksen 2). Çilingir → SözKilit isim değişikliği yapıldı (modül ID `cilingir` sabit); aşağıdaki eski notlarda geçen "Çilingir" oyunun eski adıdır. Çilingir'e Uzman kademesi (7-8 harf), kademe aralıkları (3-4/4-5/5-6/7-8), küçük ekran uyarısı ve okuma penceresi büyütmesi eklendi. Çilingir (dönen harf halkaları) portföye eklendi — 3 mod × 3 kademe, coin +1/bölüm; TR sözlük shared paketine taşındı. YolGezer (eski adı Işıncı, teleport labirenti) portföye eklendi — 3 mod × 3 kademe, coin +1/bölüm; ipuçları coin ile (tuzak 1 / rota 2). Platformer kapsamdan çıkarıldı. Profil seviyesi + içerik açılımı + achievement getirildi. Monetizasyon 25 TL/ay, 250 TL/yıl (10 aylık bedel), abone günlük 15 ipucu, sadece ödüllü video, ücretsiz deneme eklendi. Coin yalnızca ipucu alımı için; aboneye coin indirimi kaldırıldı. Komisyon fiyata yansıtıldı. Aboneye her ay +5 coin bonus. İpucu maliyeti oyuna göre değişken.

---

## 1. Vizyon ve Konumlandırma

### 1.1 Vizyon

Bulmacanya, tek bir uygulama içinde farklı türde bulmaca oyunları sunan bir **bulmaca oyun platformudur**. Kullanıcı platformdaki oyunları oynayarak zeka, hafıza, dikkat, refleks, hesaplama gibi niteliklerini geliştirir; bu nitelikler **profil seviyesini** yükseltir ve yeni bölümler, günlük puzzle modları, yeni oyun türleri ve achievement'lar açar. Web ve mobil (iOS/Android) aynı kod tabanından yayınlanır.

### 1.2 Hedef Kitle

- Günlük kısa oturumlarla zihinsel egzersiz yapmak isteyen 15-45 yaş arası mobil/web kullanıcıları.
- Bulmaca koleksiyonu sevenler.
- İlerleme, içerik açılımı ve achievement döngüsünden motive olan oyuncular.

### 1.3 Değer Önerisi

- Tek uygulamada çok türlü bulmaca (görüntü oluşturma, hafıza, kelime, refleks, hesaplama, labirent, programlama).
- "Skill gelişimi → profil seviyesi → içerik açılımı" döngüsüyle klasik bulmaca koleksiyonlarından ayrışma.
- Web + mobil tek deneyim, ilerleme senkronizasyonu (abonelik avantajı).
- 5 yıllık uzun vadeli sadakat hedefi; "hit oyun" değil "sürekli büyüyen hizmet".

### 1.4 Farklılaşma

Rastgele bulmaca yığını değil, **nitelik temelli ilerleme sistemi** ve bunun **içerik açılımına** bağlanması.

---

## 2. Oyun Portföyü

| Tür | Amaç | Geliştirdiği Nitelik | Durum |
|-----|------|----------------------|-------|
| Görüntü oluşturma (Tetris tabanlı) | Parça yerleştirme / şekil tamamlama | Zeka, dikkat | Elde var (vanilla Pixi.js), modernize edilecek |
| Refleks | Hızlı tepki | Refleks, dikkat | Elde var (vanilla js), genişletilecek |
| Hesaplama | Sayısal/pratik işlem | Hesaplama, zeka | Denktaş (düşük profil, 2026-12-23) · Denkilit (orta profil, 2026-12-23) · DenklemKurdu (orta profil, hesaplama+kelime, 2026-12-24) |
| Hafıza | Eşleştirme / sıra hatırlama | Hafıza | Fikir aşamasında |
| Kelime | Kelime bulma/türetme | Zeka, hafıza | DilliDüdük (dil kelimesi öğrenme, orta profil, 2026-12-25) |
| Labirent | Yol bulma | Dikkat, zeka, sezgi | Plan aşamasında |
| Programlama | Mantık/komut dizisi | Zeka, dikkat | Plan aşamasında |

> **Platformer oyunu kapsamdan çıkarıldı.** Geliştirme maliyeti yüksek, getirisi düşük. Yerine profil seviyesi + içerik açılımı + achievement sistemi getirildi.

### 2.1 Platform Özellikleri

- Oyun seçim ekranı (her oyun ayrı kart/oyun).
- Bölüm/level ilerlemesi ve kayıt.
- Nitelik (skill) paneli ve profil seviyesi.
- İçerik açılımı (bölüm paketleri, günlük puzzle modları, yeni oyun türleri).
- Achievement sistemi.
- İpucu sistemi (reklam izleyerek, coin ile veya abonelikle).
- Kullanıcı hesabı, ilerleme senkronizasyonu (web + mobil, aboneye özel).
- Reklam ve abonelik monetizasyonu.

### 2.2 Kapsam Dışı (İlk Sürüm)

- Platformer oyunu.
- Çok oyunculu / rekabet modu.
- Sosyal özellikler (arkadaş, liderlik tablosu) — ileri faz.
- Canlı etkinlikler / sezonluk içerik — ileri faz.

---

## 3. Teknik Mimari

### 3.1 Teknoloji Yığını

| Katman | Teknoloji | Not |
|--------|-----------|-----|
| Mobil uygulama | Ionic / React | Capacitor ile iOS/Android paketleme |
| Web uygulaması | Ionic / React (PWA) | Aynı kod tabanı |
| Oyun motoru | Pixi/React (`@pixi/react`) | Ana motor; Phaser yalnızca gerekirse |
| Backend runtime | Bun | Ems tecrübesiyle yönetilecek |
| Backend framework | Fastify | REST API |
| Veritabanı | PostgreSQL | Kullanıcı, ilerleme, ekonomi verileri |
| Kimlik doğrulama | JWT / oturum tabanlı | Backend ile birlikte tasarlanacak |
| Dağıtım | Web (statik hosting) + mobil mağaza | Capacitor build |

### 3.2 Mevcut Varlıkların Modernizasyonu

- **Tetris tabanlı Pixi.js oyunu**: vanilla JS + HTML → PixiReact bileşenine sarılacak, Ionic sayfa yaşam döngüsüne bağlanacak, skor/ilerleme backend'e bağlanacak.
- **Refleks ve hesaplama mini oyunları**: vanilla JS → konsept genişletme, PixiReact veya hafif canvas bileşenlerine dönüştürme, ortak oyun kabuğuna entegre.

### 3.3 Oyun Entegrasyon Mimarisi

- Ortak **oyun kabuğu (game shell)**: skor, bölüm geçme, ipucu, kayıt, reklam tetikleme tek yerden yönetilir.
- Her oyun kabuğa bağlanan bağımsız bir modül olarak paketlenir (lazy load).
- Nitelik güncellemesi: oyun sonucu → katsayı tablosu → skill artışı → profil seviyesi → içerik açılımı.

### 3.4 Veri Modeli (başlangıç)

| Tablo | İçerik |
|-------|--------|
| `users` | Kimlik, hesap bilgileri |
| `skills` | Kullanıcı skill seviyeleri |
| `profile` | Profil seviyesi, toplam puan |
| `progress` | Oyun/bölüm ilerlemesi, açılan içerikler |
| `sessions` | Oturum/oyun kayıtları (skor, süre) |
| `achievements` | Kazanılan achievement'lar, rozetler |
| `hints` | İpucu bakiyesi, tüketim kayıtları |
| `coins` | Coin bakiyesi, alım/tüketim kayıtları |
| `subscriptions` | Abonelik durumu, deneme, geçmişi |
| `daily_puzzle` | Günlük puzzle kayıtları, seri (streak) |

---

## 4. Skill Sistemi

> Uygulama sözleşmesi: [docs/SKILL-SISTEMI-SPEC.md](docs/SKILL-SISTEMI-SPEC.md). Tek kaynak: `apps/app/src/entities/skill` + `GAME_CATALOG.skills`.

### 4.1 Ana Nitelikler (6 skill)

| Skill | Tanım | Ana Kaynak Oyunlar |
|-------|-------|--------------------|
| **Zeka** | Mantık, problem çözme, strateji | TetroVizyon, YolGezer, SözKilit, DesenÇarkı |
| **Dikkat** | Odaklanma, detay yakalama, süreklilik | DesenÇarkı, TetroVizyon, Düşenin Dostu, YolGezer, HarfGüder |
| **Refleks** | Tepki hızı, el-göz koordinasyonu | Düşenin Dostu, HarfGüder, TetroVizyon |
| **Hafıza** | Kısa/uzun vadeli hatırlama, eşleştirme | Ezberci, YolGezer, DesenÇarkı |
| **Hesaplama** | Sayısal/pratik işlem hızı ve doğruluğu | Denktaş |
| **Kelime** | Sözcük tanıma, yazma, anlamlandırma | HarfGüder, SözKilit, Ezberci |

> Sezgi skill'i ileri fazdadır (A2). Yeni skill eklemek: `SKILLS` + `SKILL_LABEL_KEYS` + i18n `profile.<id>`.

### 4.2 Oyun–Skill Katsayı Matrisi (onaylı 2026-12-22 — katalog tek kaynak)

Her oyun `GAME_CATALOG` girdisinde `skills: { id, weight }[]` taşır; kontrat testi (`catalog.test.ts`) her oyun için ≥1 etiket, tanımlı skill, `0 < weight ≤ 1` ve tekrar olmamasını zorlar.

| Oyun (ID) | Zeka | Dikkat | Refleks | Hafıza | Hesaplama | Kelime |
|-----------|-----:|------:|--------:|------:|----------:|------:|
| TetroVizyon (`shapetris`) | 1.0 | 0.6 | 0.2 | — | — | — |
| HarfGüder (`game7`) | — | 0.3 | 0.5 | — | — | 1.0 |
| Düşenin Dostu (`dusenin-dostu`) | — | 0.5 | 1.0 | — | — | — |
| YolGezer (`isinci`) | 0.8 | 0.5 | — | 0.7 | — | — |
| SözKilit (`cilingir`) | 0.6 | — | — | — | — | 1.0 |
| DesenÇarkı (`desen-carki`) | 0.4 | 1.0 | — | 0.6 | — | — |
| Ezberci (`ezberci`) | — | — | — | 1.0 | — | 0.5 |
| Denktaş (`tas-ustasi`) | 0.5 | — | — | — | 1.0 | — |
| DilliDüdük (`dilliduduk`) | 0.3 | — | — | 0.6 | — | 1.0 |

> Değerler başlangıç katsayılarıdır; oyun kartlarında bu etiketler renkli skill tag chip'leri olarak gösterilir (kart açıklamasında skill metni tekrar edilmez).

### 4.3 Kazanım Formülü (ispatlanabilir)

Her başarılı bölüm/oturum kaydında hub'ın save katmanı (`writeCheckpoint` / `recordSave`) coin kredisinin yanında `applySkillGains(skillGains(gameId, tier))` çağırır:

```text
gain(skill, game, tier) = round(BASE × weight × tierMult)     BASE = 1
tierMult: kolay = 1 · orta = 1.5 · zor = 2 · uzman = 2.5
```

- Kazanım tam sayıdır; bilinmeyen kademe/oyun veya geçersiz ağırlık → `0` (yazma yok).
- Skill değerleri `0..100` aralığına kenetlenir; 0/negatif/NaN kazanım yok sayılır; coin/ad korunur.
- Oyun modülleri profile yazmaz; tek yazma noktası hub save katmanıdır.
- Shapetris günlük puzzle (`daily`) ve kampanya/sonsuz save'leri ile Düşenin Dostu `recordSave` (geçerli difficulty) da aynı yoldan kazanım verir.

**Pacing (birincil ağırlık 1.0 → 100 skill):**

| Kademe | Kazanım / bölüm | 100'e ulaşma |
|--------|----------------:|-------------:|
| Kolay | +1 | 100 bölüm |
| Orta | +2 (round 1.5) | 50 bölüm |
| Zor | +2 | 50 bölüm |
| Uzman | +3 (round 2.5) | 34 bölüm |

İkincil skill'ler ağırlıklarına göre daha yavaş ilerler (ör. TetroVizyon dikkat: kolay +1, orta +1, zor +1, uzman +2); YolGezer birincil zeka ağırlığı 0.8 olduğu için kolay/orta +1, zor/uzman +2 verir (100/100/50/50 bölüm). Bu tablolar `skill.test.ts` özellik testleriyle sabitlenir (determinizm, sınır, monotonluk, 100 simülasyonu).

### 4.4 Skill 100 → Ödül Oyunu

```ts
SKILL_REWARDS: Partial<Record<SkillId, { gameId: string; threshold: number }>>
rewardUnlocked(skill, value, rewards?)
```

- Harita **boştur** (K7): mevcut 7 oyun ödül oyunu olarak ayrılmaz. Developer "bu X'in 100/100 ödülü" dediğinde tek satır eklenir; `rewardUnlocked` eşiği (100) kontrol eder.
- Profil modalı 6 skill'i `0/100` çubuğu ve değeriyle gösterir; eşleme açılan skill'de yıldız belirir.

### 4.5 İleri Faz (bu pakette yok)

- Tekrar oynama azalımı: aynı bölümden azalan puan (ilk çözüm tam, tekrar %20) — bölüm başına geçmiş kaydı gerektirir.
- Günlük kazanım tavanı / istismar önleme (backend/sync ile).
- Sezgi skill'i ve skill alt kırılımları (Z-m, H-g, D-s, R-t, HS-h…).
- Hesaplama skill'ine ikinci oyun (DenklemKurdu — ayrı SPEC).

---

## 5. Profil Seviyesi ve İçerik Açılımı

### 5.1 Profil Seviyesi

Profil seviyesi, tüm skill seviyelerinin ağırlıklı toplamından türetilir:

```text
profil_puanı = Σ (skill_seviyesi × skill_ağırlığı)
profil_seviyesi = eşik tablosuna göre eşleme
```

Eşik tablosu aşağıdadır:

| Profil Seviyesi | Gerekli Profil Puanı | Açılan İçerik |
|-----------------|---------------------|---------------|
| 1 | 0 | Başlangıç bölümleri |
| 5 | 100 | +20 yeni bölüm |
| 10 | 300 | Günlük puzzle "zor mod" |
| 15 | 600 | Yeni oyun türü erişimi (labirent) |
| 20 | 1.000 | Günlük puzzle "özel mod" |
| 30 | 2.000 | Sezgi skill'i aktifleşir |
| 40 | 3.500 | Yeni bölüm paketi + kozmetik |
| 50 | 5.000 | "Usta" rozeti + özel içerik |

> Eşik değerleri başlangıçtır; denge testleriyle ayarlanacak.

### 5.2 İçerik Açılım Türleri

| Tür | Tetikleyici | Örnek |
|-----|-------------|-------|
| Bölüm paketleri | Profil seviyesi | Sv. 5 → +20 bölüm |
| Günlük puzzle modları | Profil seviyesi + skill kombinasyonu | Sv. 10 → zor mod |
| Yeni oyun türü erişimi | Profil seviyesi | Sv. 15 → labirent |
| Kozmetik | Achievement | "Seri Avcısı" → özel tema |
| Özel etkinlikler | Sezonluk / achievement | Hafta sonu özel puzzle |

### 5.3 Günlük Puzzle

- Her gün otomatik generate edilen puzzle.
- Profil seviyesine göre **mod** açılır: normal → zor → özel.
- Seri (streak) ile bonus: 7 gün üst üste → ekstra ipucu; 30 gün → kozmetik.
- Abone, günlük puzzle'da **ekstra ilerleme puanı** alır (içerik kilidi değil, hız avantajı).

---

## 6. Achievement Sistemi

### 6.1 Achievement Kategorileri

| Kategori | Örnek | Ödül |
|----------|-------|------|
| İlerleme | "İlk Adım" (ilk bulmaca), "Bölüm Fatihi" (50 bölüm) | Rozet + profil puanı |
| Ustalık | "Hafıza Ustası" (Hafıza Sv. 10), "Zeka Devi" (Zeka Sv. 20) | Rozet + kozmetik |
| Sadakat | "Seri Avcısı" (30 gün streak), "Yıl Dönümü" (365 gün) | Rozet + özel içerik |
| Çeşitlilik | "Çok Yönlü" (her türden 10 bölüm) | Rozet + profil puanı |
| Keşif | "Gizli Bölüm" (gizli bölümü bul) | Rozet + ipucu |
| Yaratıcılık | "Kelime Koleksiyoncusu" (100 kelime) | Rozet + kozmetik |

### 6.2 Achievement → İçerik Bağlantısı

- Bazı achievement'lar **içerik kilidi açar** (ör. "Seri Avcısı" → günlük puzzle'da özel mod).
- Bazıları **sadece rozet/kozmetik** verir (grind değil, kutlama).
- Achievement'lar **profil puanına katkı** verir (dolaylı içerik açılımı).

### 6.3 Denge İlkeleri

- Achievement'lar **çeşitli** olmalı; "şu kadar çöz" tek başına baskın olmamalı.
- **Ulaşılabilir** olmalı; ilk achievement'lar ilk 10 dakikada kazanılmalı.
- **Pay to win değil**: Achievement kilidi açmak için abonelik gerekmez; abone sadece daha hızlı ilerler.

---

## 7. Monetizasyon Planı

> **Revizyon (2026-12-22):** Abonelik modeli **kaldırıldı** (K12). Tek gelir: **coin paketleri** (ipucu satın alma) + **ödüllü reklam**. Kaynak SPEC: [FAZ-ODEME-ENTEGRASYONU-SPEC.md](docs/FAZ-ODEME-ENTEGRASYONU-SPEC.md).

### 7.1 Gelir Modeli Özeti

| Model | Fiyat | Rol | Kullanıcı Profili |
|-------|-------|-----|-------------------|
| Coin paketleri | 10 / 40 / 150 / 250 TL (20/100/500/1000 coin) | **Ana gelir** | İpucu lazım, reklam izlemek istemez |
| Ödüllü video reklam | Ücretsiz — 1 izleme = 1 coin (günlük 8 tavan) | İkincil | İpucu lazım, para vermek istemez |
| (Opsiyonel) Kozmetik | İleri faz | Ek gelir | Sadık, görünüm önemseyen |

> **Banner reklam yok. Geçiş reklamı yok. Sadece ödüllü video.** Eski abonelik modeli (25 TL/ay, 250 TL/yıl, 7 gün deneme, günlük 15 ipucu, aylık +5 coin bonusu, "senkron abone avantajı") kaldırıldı — günlük ücretsiz ipucu herkese 2'dir.

### 7.2 Bölüm Ödülleri (K9)

| Kademe | Kural | Örnek |
|--------|-------|-------|
| Kolay | 2 bölümde 1 coin | 2., 4., 6. bölüm sonu +1 |
| Orta | 1 bölümde 1 coin | her bölüm sonu +1 |
| Zor | 1 bölümde 2 coin | her bölüm sonu +2 |
| Uzman | 1 bölümde 2 coin | her bölüm sonu +2 |

- Tek kaynak: `ECONOMY.levelCoinReward` (`packages/shared/content/economy.ts`) — hub `writeCheckpoint` krediler; oyun modülleri coin yaymaz.
- Shapetris günlük mod: +5 coin (`DAILY_COIN_REWARD`). Düşenin Dostu oyun içi topladığı coinler korunur.
- **Görsel kazanım (UC-7):** bölüm sonu başarı modalında animasyonlu "+N" altın coin rozeti; ana ekranda header coin rozeti dönüşte pop animasyonu.

### 7.3 İpucu Ekonomisi

#### 7.3.1 Katmanlı Yapı

| Kullanıcı | Günlük ücretsiz | Reklamla ek | Coin ile | Günlük toplam tavan |
|-----------|----------------|-------------|----------|---------------------|
| Herkes | 2 | +8 (1 coin/izleme, günlük 8 tavan) | Sınırsız (coin varsa) | 10 + coin |

#### 7.3.2 İpucu Maliyeti (Coin Cinsinden)

**1 ipucu = 1 coin** temel kuraldır. Ancak ipucu maliyeti **oyuna göre değişkendir**; zor ve karmaşık oyunlarda ipucu daha değerlidir.

| Oyun | İpucu maliyeti (coin) | Gerekçe |
|------|----------------------|---------|
| Görüntü oluşturma | 1 | Standart |
| Refleks | 1 | Standart |
| Hesaplama | 1 | Standart |
| Hafıza | 1 | Standart |
| Kelime | 1-2 | Kelime uzunluğuna göre |
| Labirent | 2 | Yol bulma daha değerli |
| Programlama | 2-3 | Mantık zinciri karmaşık |
| Günlük puzzle (zor/özel mod) | 2-3 | Sınırlı ve değerli içerik |

#### 7.3.3 İpucu Tüketim Kuralları

- İpucu, takılma anında kullanılır; olmadan çözüm zor ama imkânsız değil.
- İpucu tüketimi oyun türüne göre farklı (yukarıdaki tablo).
- Günlük ücretsiz kota gece yarısı sıfırlanır (yerel saat); kullanılmayan ücretsiz ipucu biriktirilmez.
- Coin ile alınan ipucu birikir (coin bakiyesi gibi).

### 7.4 Coin Paketleri

| Paket | Fiyat | Coin | Birim fiyat | Konumlandırma |
|-------|-------|------|-------------|---------------|
| Küçük | **10 TL** | 20 coin | 0,50 TL/coin | Deneme ("tanesi 50 kuruş") |
| Orta | **40 TL** | 100 coin | 0,40 TL/coin | **En çok satan** |
| Büyük | **150 TL** | 500 coin | 0,30 TL/coin | Değer |
| En büyük | **250 TL** | 1000 coin | 0,25 TL/coin | En avantajlı |

- 1 coin = 1 standart ipucu; zor oyunlarda ipucu 2-3 coin olduğu için gerçek ipucu karşılığı oyuna göre değişir.
- **Komisyon:** Google Play ~%15 (yıllık ilk 1M $ bandı; üstü %30; KDV tüketici fiyatına eklenir) · iyzico ~%2,9-3,3 + işlem başı sabit ücret (küçük pakette yüzdeyi şişirir).
- **Kanallar:** Android → Google Play Billing (consumable) · web → iyzico. Tek backend ledger (3b); coin/ipucu bakiyesi + ilerleme **herkeste senkron**.
- **Lansman sırası:** 3a mobil-ilk backendsiz (Play Billing + AdMob + yerel cüzdan) → 3b backend (iyzico + ledger + senkron + yerel bakiyenin göçü).

### 7.5 Reklam Kurgusu

- **Sadece ödüllü video**, yalnız mobil: 1 izleme = 1 coin.
- **Banner yok, geçiş reklamı yok.**
- **Günlük tavan**: 8 ödüllü reklam/gün.
- Kişi başı günlük ortalama hedef: 2-3 ödüllü reklam.
- Reklam teklifi yalnız kullanıcının kendi talebi üzerine gösterilir.

### 7.6 Monetizasyonun İçerik Açılımıyla Bağlantısı

- İçerik açılımı **oynanarak** elde edilir; coin/ipucu satın alma **hızlandırıcıdır**, kilit değil.
- "Pay to win" algısından kaçınmak için: satın alma yapmayan kullanıcı da tüm içeriğe **zamanla** ulaşabilir.

---

## 8. 5 Yıllık Sadakat Modeli

### 8.1 Sadakati Besleyen Mekanizmalar

| Mekanizma | İşlev |
|-----------|-------|
| Günlük puzzle | Günlük ritüel; alışkanlık yaratır |
| Seri (streak) sayacı | Seriyi bozmamak için geri dönüş |
| Sınırsız bölüm | "Bitirdim, sildim" sendromunu engeller |
| Web–mobil senkron | Ekosistem kilidi; uygulamayı silmeyi zorlaştırır |
| Skill gelişimi + profil seviyesi | "Birikim hissi"; emeği çöpe atamama psikolojisi |
| Achievement'lar | Görünür başarı, koleksiyon hissi |
| Aylık +5 coin bonusu | Aboneliği sürdürme teşviki |
| Abonelik = destek hissi | "Bu platformun büyümesine katkı" iletişimi |

### 8.2 Gelir Projeksiyonu (5 Yıl)

Net gelir: ~18 TL/abone/ay (aylık plan), ~15 TL/abone/ay (yıllık plan ortalaması).

| Yıl | Abone | Aylık Net Gelir | Not |
|-----|-------|-----------------|-----|
| 1. yıl | 200-400 | 3.600-7.200 TL | Büyüme, içerik birikimi |
| 2. yıl | 500-700 | 9.000-12.600 TL | Sadakat oturuyor, ağızdan ağıza |
| 3. yıl | 800-1.000 | 14.400-18.000 TL | Asgari ücret bandı |
| 4. yıl | 1.000-1.300 | 18.000-23.400 TL | İçerik kütüphanesi büyük |
| 5. yıl | 1.300-1.600 | 23.400-28.800 TL | Hedef bant (2026 asgari ücret ~28.075 TL) |

> Not: Reklam ve coin geliri bu tabloya eklenir; tablo yalnızca abonelik gelirini gösterir.

### 8.3 Churn Yönetimi

- Aylık %2 churn: 1.000 aboneye ulaşmak için düşük yeni abone kazanımı yeterli.
- Aylık %5 churn: sürekli yeni abone kazanımı gerekir.
- **Hedef**: aylık churn <%3.
- Churn azaltıcı: seri mekanizması, skill birikimi, web senkron, yıllık plan teşviki, achievement koleksiyonu, aylık +5 coin bonusu.

### 8.4 İçerik Üretim Gereksinimi (Risk)

5 yıl boyunca tutmak için sürekli içerik gerekir:

- Günlük puzzle'lar **generate edilmeli** (prosedürel).
- Bölümler **prosedürel üretilmeli** (sınırsız bölüm vaadi ancak böyle tutulur).
- Yeni oyun türleri **yılda 1-2 kez** eklenmeli.

---

## 9. Gelir Projeksiyonu (Genel)

### 9.1 Gelir Kalemleri Dağılımı (ilk 6 ay hedefi)

| Gelir Kalemi | Pay | Not |
|--------------|-----|-----|
| Abonelik | **%50-60** | Ana gelir (sadakat modeli) |
| Ödüllü reklam | %25-35 | Kapı / acil ihtiyaç |
| Coin | %10-15 | İkincil |

### 9.2 Projeksiyon Tablosu (50 TL kur ile)

| Hedef | Gerekli Abone (net ~18 TL) | Veya DAU (reklam) | Ulaşma Süresi |
|-------|---------------------------|-------------------|---------------|
| Aylık 5.000 TL | ~280 | ~300-600 | 2-4 ay |
| Aylık 15.000 TL | ~830 | ~1.000-1.800 | 4-8 ay |
| Aylık 25-30.000 TL | ~1.400-1.650 | ~1.500-3.000 | 3-5 yıl (sadakat modeli) |

---

## 10. Ölçüm Metrikleri

- **Abonelik**: dönüşüm, deneme→ücretli geçiş oranı, churn, LTV, aylık→yıllık geçiş oranı, ortalama abonelik süresi.
- **Reklam**: gösterim, doluluk, eCPM, kişi başı gösterim, günlük tavan kullanımı.
- **Coin**: paket dağılımı, tekrar alım oranı, ipucu başına coin tüketimi (oyun bazlı).
- **İpucu**: kullanım oranı, reklam tetikleme oranı, coin ile alım oranı, abone/ücretsiz kota kullanım farkı.
- **Sadakat**: DAU/MAU, oturum süresi, seri (streak) ortalaması, 30/90/365 gün retention.
- **İçerik açılımı**: profil seviyesi dağılımı, açılan içerik kullanım oranı, achievement kazanım hızı.
- **Genel**: ARPDAU, ARPPU.

---

## 11. Yol Haritası

### Faz 0 — Hazırlık

- Marka/isim kesinleştirme (Bulmacanya), TÜRKPATENT ön kontrolü (9. ve 41. sınıf).
- Repo yapısı, Ionic/React + Capacitor iskeleti, backend iskeleti (Bun + Fastify + PostgreSQL).
- Ortak oyun kabuğu tasarımı.
- Veri modeli ve kimlik doğrulama tasarımı.

### Faz 1 — Çekirdek Platform + Mevcut Oyunların Entegrasyonu

- Kullanıcı hesabı, ilerleme kaydı, skill paneli, profil seviyesi.
- 5 ana skill tanımı ve katsayı matrisi (başlangıç).
- Tetris tabanlı oyunun PixiReact'e modernizasyonu ve entegrasyonu.
- Refleks ve hesaplama mini oyunlarının genişletilip entegrasyonu.
- Web + mobil build doğrulaması.

### Faz 2 — Yeni Oyunlar + İçerik Açılımı

- Hafıza ve kelime bulmacası konseptlerinin netleştirilmesi ve geliştirilmesi.
- Labirent oyunu ve sezgi skill'inin pasif devreye alınması.
- Profil seviyesi eşik tablosu ve içerik açılımı mekanizması.
- Günlük puzzle ve seri (streak) mekanizması.
- Achievement sistemi (ilk set).

### Faz 3 — Monetizasyon Altyapısı

- 3a (mobil-ilk, backendsiz): coin paketleri (`COIN_PACKS`) vitrini, Google Play Billing consumable, AdMob ödüllü reklam (1 izleme = 1 coin, günlük 8 tavan), kademe bazlı bölüm ödülleri (`ECONOMY.levelCoinReward`), coin kazanım görseli (UC-7).
- 3b (backend): iyzico web satışı, tek ledger + idempotent kredi, coin/ipucu + ilerleme herkeste senkron, 3a yerel bakiyesinin sunucuya taşınması.
- Abonelik modeli kaldırıldı (2026-12-22).

### Faz 4 — Optimizasyon ve Derinleştirme

- Dönüşüm hunisi ölçümü ve ayar (deneme→ücretli geçiş dahil).
- Yıllık plan vurgusu.
- Achievement genişletme, kozmetik.
- Programlama oyunu, sezgi aktifleştirme.
- Churn azaltıcı denemeler.
- Mağaza yayını, PWA yayını, pazarlama.

---

## 12. Riskler ve Önlemler

| Risk | Önlem |
|------|-------|
| WebView oyun performansı (Ionic) | Hafif-orta 2D oyunlara odak; ağır fizik/animasyondan kaçınma |
| PixiReact + Phaser karışımı karmaşıklık | PixiReact ana motor; Phaser sadece gerektiğinde |
| Bun + Fastify uyumluluğu | Ems tecrübesiyle yönetim; izleme ve yük testi |
| Skill enflasyonu (hızlı tavan) | Günlük tavan, azalan getiri, katsayı ayarı |
| İçerik tükenmesi (5 yıl) | Günlük puzzle ve bölümler prosedürel; yılda 1-2 yeni oyun türü |
| İçerik açlığı ("açtım ama oynayacak yok") | Bölüm havuzu geniş tutulmalı; prosedürel üretim |
| Achievement grind riski | Çeşitli kategoriler; "şu kadar çöz" baskın olmamalı |
| İpucu ekonomisinin çökmesi | Sınırsız yerine günlük kota (15); "sınırsız" iletişimi yok |
| Reklam kannibalizasyonu | Günlük 8 reklam tavanı; abone için reklam isteğe bağlı |
| Coin'in aboneliği yemesi | Coin paketlerini aboneliğe göre dezavantajlı tut; aboneye coin indirimi yok |
| Ücretsiz deneme suiistimali | Ödeme yöntemi zorunlu; dönüşüm izlenir; düşükse süre/kapsam revize |
| Web backend maliyeti | Senkronu aboneye kilitle |
| Dönüşümün düşük kalması | 25 TL rekabetçi fiyat; web senkron + reklamsız değer vurgusu |
| Churn'ün yüksek olması | Seri, skill birikimi, web senkron, yıllık plan teşviki, aylık +5 coin |
| "Pay to win" algısı | İçerik açılımı oynanarak; abonelik hızlandırıcı, kilit değil |
| Mağaza komisyonu değişimi | Türkiye yeni sisteme 2027'de geçecek; fiyat ve net gelir yeniden değerlendirilmeli |

---

## 13. Açık Sorular

- Coin paketlerinin kesin coin miktarları ve fiyatları, oyun bazlı ipucu maliyetleriyle birlikte son dengeleme gerektiriyor mu?
- İpucu maliyetlerinin oyun bazlı kesin değerleri (1-3 coin aralığı) oyun tasarımıyla netleştirilecek.
- Achievement listesinin tam seti ve ödül dağılımı nasıl olacak?
- Profil seviyesi eşiklerinin denge simülasyonu nasıl yapılacak?
- Yıllık plana geçiş için ek teşvik (ör. 1 ay ekstra) gerekli mi, yoksa 10 aylık bedel yeterli mi?
- 7 günlük deneme dönüşüm oranı hedefi (%20) tutmazsa hangi revizyon uygulanacak?

---

