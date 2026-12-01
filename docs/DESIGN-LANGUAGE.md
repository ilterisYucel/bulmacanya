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
| Köşe | `--bc-radius-{sm,md,lg}`; pill'ler `999px`, ikon butonları daire. |
| Genişlik | İçerik `--bc-layout-max` (1180) ortalanır (`.bc-container`). |
| Motion | 150–300ms ease; abartılı bounce yok. |

## 3. Reçeteler

- **Hero (oyun detay):** renkli ikon kutusu + büyük ad + soluk açıklama + metin
  linki ("Nasıl Oynanır?") + sağda Geri; sağ kolonda küçük yardımcı seçimler.
- **Oyun ekranı (GameScreen):** üst header (ikon + başlık + stat chip'leri + ikonlu
  aksiyonlar) → ayrı çerçeveli canvas. Header ile canvas **kesişmez**.
- **Stat chip:** küçük uppercase etiket + tabular değer; pill zemin + tema border.
- **Aksiyon butonu:** pill; dar alanda **ikon-only**. Seçili durum = primary dolgu.
- **Tema seçici:** 2 küçük ikon butonu; **seçili tam opak/primary, diğeri %40**.
  Sekme/segment yerine ikon tercih edilir (ikincil seçimler için).
- **Modal:** dar kart (`min(92%,480px)`), renkli ikon kutulu başlık, kart bölümler.
- **Bölüm sonu modalı (tüm oyunlar, 2026-12-01):** tek bileşen
  `apps/games/src/shared/LevelEndModal` — **başarı** altın çerçeve + zümrüt/amber
  üst şerit + yıldız rozet; **başarısızlık** kırmızı çerçeve + close rozet; kart
  `#0f172a`, giriş 260ms `scale .92→1`, `prefers-reduced-motion`'da animasyonsuz.
  Modal faz değişiminden **700 ms sonra** iner (`useEndDelay`) — kullanıcı önce
  oyun sonucunu (patlama/son tahta/ölüm) görür, sonra sonuç kartı gelir.
- **Seviye rozeti:** küçük "Seviye" etiketi + büyük sayı; primary pill.
- **Raylar (≥1500):** sol bilgi/stat, sağ aksiyon; 1400–1499'da statlar ikon+değer
  (etiket gizli), aksiyonlar etiketli; <1400'de her şey header'da ikon-only.

## 4. Yapma / Yap

- ❌ İki seçenek için geniş segment/tab şeridi — ✅ kompakt ikon toggle.
- ❌ Düz siyah başlık + gri açıklama — ✅ hero (ikon kutusu, kart zemini, hiyerarşi).
- ❌ Emoji ikon — ✅ `packages/ui/icons` seti (el çizimi SVG).
- ❌ Inline hex/px — ✅ token.
- ❌ Canvas üstüne binen HUD — ✅ ayrı header + çerçeve.
- ❌ Her şeyi eşit boyutta kutu içine alma — ✅ hiyerarşi: hero > kart > chip.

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
