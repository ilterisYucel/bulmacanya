---
status: active
space: architecture
tags: [design, ui, arayuz, token, dil, standart]
review_date: 2026-12-01
---

# Bulmacanya — DESIGN LANGUAGE (v0.1)

> **Amaç:** App ve oyun chrome'unda tutarlı, "oyun gibi" bir arayüz dili. Yeni UI
> kararları bu dosyaya göre verilir; SPEC'ler bu dokümana referans verir.
> **Kural:** Renk/ölçü tek kaynak: `packages/ui` token'ları (`--bc-*`); oyun canvas'ı
> koyu (`--gs-bg`). Yeni sabit renk/ölçü eklenmez.

## 1. Karakter

- **"Oyun kabini" metaforu:** İçerik ortalanmış bir çerçeve; chrome (header, raylar,
  modallar) temayı izler; **oyun alanı her zaman koyu** ve artefaktları kendi taşır.
- **ERP değil:** Düz metin başlıklar, varsayılan Ionic kart listeleri, gri tab'lar yok.
  Her yüzeyin bir kimliği var: ikon kutusu, pill, chip, çerçeve.
- **Az ama karakterli:** Yeni bileşen eklemeden önce bir reçete var mı bakılır.
  Süs değil, hiyerarşi için stil.

## 2. Temeller

| Alan | Kural |
|---|---|
| Renk | `--bc-color-*` (light/dark); oyun canvas'ı `--gs-bg` (sabit koyu). Vurgu `--bc-color-primary`. |
| Tipografi | `--bc-font-size-{sm,md,lg,xl}`; başlıklar sıkı letter-spacing (`-0.02em`), sayılar `tabular-nums`. |
| Boşluk | 4px grid `--bc-space-{1..8}`; kompakt yüzeylerde 1–2, bölümlerde 4. |
| Köşe | Hiyerarşi: dış kart/panel `--bc-radius-lg` (16) → iç tile/ikon kutusu `--bc-radius-md` (12) → buton/chip `999px` pill; ikon butonları daire. |
| Etkileşim | Buton/tile/kart hover: `translateY(-1px)` + primary border/tint + yumuşak primary/amber glow; disabled `opacity .45–.48`; motion 150–200ms, `prefers-reduced-motion` kapalı. |
| Genişlik | İçerik `--bc-layout-max` (1180) ortalanır (`.bc-container`). |
| Motion | 150–300ms ease; abartılı bounce yok. |

## 3. Reçeteler

- **Hero (oyun detay):** renkli ikon kutusu + büyük ad + soluk açıklama + metin
  linki ("Nasıl Oynanır?") + sağda Geri; sağ kolonda küçük yardımcı seçimler.
- **Oyun ekranı (GameScreen):** üst header (ikon + başlık + stat chip'leri + ikonlu
  aksiyonlar) → ayrı çerçeveli canvas. Header ile canvas **kesişmez**.
- **Hub (oyun detay, 2026-12-22):** Ionic `ion-card` = borderlı lg kart (`box-shadow: none`),
  başlıkta solda primary accent bar + 16px/700 başlık; açıklama `--bc-font-size-sm` %72;
  ilerleme satırı 12px tabular %60. Ana CTA tam genişlik **primary pill** (glow); kademe
  butonları (`size="small"`) **tintli outline pill** (primary %10 zemin, %35 border).
  Inline style / hardcoded hex YOK — reçeteler `app/recipes.css` + token'lar
  (`.hub-modes`, `.hub-card__desc`, `.hub-card__tiers`, `.hub-card__progress`).
- **Buton ailesi:** uygulamada iki form — **primary pill** (Cta, geri/coin panelleri, hub CTA)
  ve **tintli kare tile** (profil/ayarlar/kapat butonları, 12px radius, primary %10 zemin).
  Oyun içi panellerde ortak `game-btn` (solid primary / `--ghost` / `--amber` pill; 10×18 padding,
  14px/700); level-end ve tutorial aynı sınıfı kullanır.
- **Chip ailesi:** hepsi pill + tintli zemin + renk karışımlı border: stat chip'i (uppercase
  10–11px etiket %55–60 + tabular değer), skill tag'i (skill rengi `--bc-skill-*`), rütbe chip'i,
  ipucu maliyet chip'i (amber), coin cüzdanı/chip'i (amber), seviye madalyonu.
- **Metin:** başlıklar 700/800, sıkı letter-spacing (`-0.01em`/`-0.02em`); bölüm etiketleri
  10px uppercase + `letter-spacing .06em` + `opacity .6`; tüm sayılar `tabular-nums`.
- **Aksiyon butonu:** pill; dar alanda **ikon-only**. Seçili durum = primary dolgu.
- **Tema seçici:** 2 küçük ikon butonu; **seçili tam opak/primary, diğeri %40**.
  Sekme/segment yerine ikon tercih edilir (ikincil seçimler için).
- **Modal:** kart `min(92%,480px)`; profil detayı `min(94%,520px)`, ayarlar `min(94%,520px)`,
  coin vitrini `min(94%,460px)`. Renkli ikon kutulu başlık (coin vitrininde amber coin kutusu),
  lg kart bölümler, 36px yuvarlak kapat butonu. İç bölümler lg kart; seçenekler md tile (renkli
  ikon dairesi / bayrak + aktifte primary kenarlık + check rozeti).
- **İpucu Paketleri (coin vitrini):** bakiye kartı = amber coin medallion (46px, gradyan) +
  `BAKİYE` mikro etiketi + büyük tabular sayı; paketler 2 sütun md tile (38px coin ikon dairesi,
  kalın sayı, `İPUCU` etiketi, amber pill fiyat); hover amber border + lift + glow; reklam satırı
  pill primary tint + kalan hak chip'i.
- **Nasıl Oynanır modalı (oyunlar, 2026-12-22):** ortak `games/shared/TutorialModal` — koyu
  kart (lg radius, primary tint border, blur backdrop), üstte 46px ikon dairesi + başlık +
  adım noktaları (`1/3`), ortada adım metni, altta `game-btn` pill (İleri/Başla) + ghost
  (Geç/Atla) + 32px kapat butonu. TetroVizyon, HarfGüder, Düşenin Dostu aynı bileşeni kullanır.
- **Bölüm sonu modalı (tüm oyunlar, 2026-12-01):** tek bileşen
  `apps/games/src/shared/LevelEndModal` — **başarı** altın çerçeve + zümrüt/amber
  üst şerit + yıldız rozet; **başarısızlık** kırmızı çerçeve + close rozet; kart
  `#0f172a`, giriş 260ms `scale .92→1`, `prefers-reduced-motion`'da animasyonsuz.
  Modal faz değişiminden **700 ms sonra** iner (`useEndDelay`) — kullanıcı önce
  oyun sonucunu (patlama/son tahta/ölüm) görür, sonra sonuç kartı gelir.
- **Seviye göstergesi:** profil modalında SVG halkalı (ilerleme oranı) glow'lu madalyon +
  "Sonraki seviyeye Z puan" mikro bar; ana ekran header'ında aynı madalyonun kompakt hali
  (`Seviye` + `X / Y`; ≤420px'te yalnız madalyon).
- **Raylar (≥1500):** sol bilgi/stat, sağ aksiyon; 1400–1499'da statlar ikon+değer
  (etiket gizli), aksiyonlar etiketli; <1400'de her şey header'da ikon-only.

## 4. Yapma / Yap

- ❌ İki seçenek için geniş segment/tab şeridi — ✅ kompakt ikon toggle.
- ❌ Düz siyah başlık + gri açıklama — ✅ hero (ikon kutusu, kart zemini, hiyerarşi).
- ❌ Emoji ikon — ✅ `packages/ui/icons` seti (el çizimi SVG).
- ❌ Inline hex/px — ✅ token.
- ❌ Canvas üstüne binen HUD — ✅ ayrı header + çerçeve.
- ❌ Her şeyi eşit boyutta kutu içine alma — ✅ hiyerarşi: hero > kart > chip.
- ❌ Hub'larda inline style / `#999999` / varsayılan Ionic köşeli buton — ✅ `recipes.css` pill CTA + outline tier chip + borderlı kart.
- ❌ Farklı radius/renkli butonlar (8px kare, 10px, daire karışık) — ✅ pill (aksiyon) / md tile (ikon) ailesi; `game-btn` tek reçete.

## 5. Erişilebilirlik

- İkon-only butonlarda `aria-label`; seçimlerde `aria-pressed`.
- Kontrast: metin/zemin token'ları; oyun canvas'ında `#eeeeec` üzeri.
- `:focus-visible` outline `packages/ui/base.css`'te tanımlı.

## 6. Süreç

1. Yeni yüzey/bileşen → önce bu dokümandaki reçeteye bakılır.
2. Yeni reçete gerekiyorsa: token + reçete buraya eklenir, sonra SPEC yazılır.
3. SPEC'ler bu dokümana referans verir; çelişki varsa bu doküman revize edilir.

## 7. Açık konular

- İkon seti genişletme kuralı (hangi durumda yeni ikon çizilir).
- Oyun içi sahnelerde (HUD dışı) tipografi/renk standardı.
- Animasyon dili (geçiş süreleri, hangi durumlarda).
