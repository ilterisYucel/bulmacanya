---
status: active
space: architecture
tags: [mimari, ui, tema, icon, spec, app]
review_date: 2026-11-28
---

# UI-TOKENS — SPEC

> **İş akışı aşaması:** 4/5 — IMPL tamam, REVIEW bekliyor (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** 🟡 Geliştirmede — `bun run check` yeşil; reviewer §A/§B ekleyecek.
> **İlişkili:** [ANA-EKRAN-SPEC.md](ANA-EKRAN-SPEC.md), [AGENTS-APP.md](../AGENTS-APP.md)

## 1. Amaç ve Bağlam

App'te ortak tasarım katmanı yok: Ionic `core.css` dışında palette yüklenmiyor (dark mod çalışmıyor), renkler inline, ikonlar emoji. `packages/ui` altında light/dark renk tokenları, kendi SVG icon seti ve temel stiller tanımlanır; app buradan tüketir.

| Dahil | Hariç |
|---|---|
| Renk tokenları (CSS), icon seti, base stiller | Bileşen kütüphanesi (atomlar app'te kalır — K1) |
| ThemeProvider altyapısı (app) | Tema kontrol UI'ı (ANA-EKRAN, K6) |

## 2. Kararlar (kullanıcı onaylı, 2026-11-27/28)

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K1 | `@bulmacanya/ui` zero-dep; bileşenler app'te | Icon seti pakette, Icon atomu app'te |
| K2 | Önerilen palet (başlangıç değerleri) | §7 palet tablosu |
| K3 | Dark: sistem varsayılan + manuel override | `data-theme` + `.ion-palette-dark` |
| K4 | Kendi SVG seti: **orijinal el çizimi** path'ler — hazır ikon seti KULLANILMAZ | `icons.ts`; `{ fill?, stroke? }` girdisi, 24×24, currentColor; Material Icons/Symbols path'leri ve NOTICE kaldırıldı |
| K5 | Renkler tek kaynak: CSS custom properties | TS renk sabiti YOK (oyunlar grafik) |
| K6 | Ionic eşlemesi: 6 renk tam set + bg/text/card | Ionic bileşenleri token kullanır |

## 3. Mimari

### packages/ui

- `src/tokens.css` — `:root` (light) + `:root[data-theme="dark"]`; `--bc-color-*`, `--bc-rgb-*`, `--bc-contrast-*`, `--bc-shade-*`, `--bc-tint-*`; `--ion-*` eşlemesi.
- `src/base.css` — font stack, typography ölçeği, spacing (4px grid), radius, focus-visible.
- `src/icons.ts` — semantic ad → `{ fill?, stroke? }`; `IconName` union.
- `src/index.ts` — icons re-export.

### app

- `app/providers/ThemeProvider.tsx` — `mode` prop'u (system/light/dark) + matchMedia; `data-theme` ve `ion-palette-dark` senkronu.
- `shared/ui/atoms/Icon.tsx` — fill + stroke path render (24×24, currentColor).
- `main.tsx` — Ionic CSS'leri → tokens.css → base.css sırası.

## 4. Purity Kuralları

1. `packages/ui` hiçbir 3. parti/React importu içermez (`scripts/check-purity.ts`).
2. Renk/icon verisi yalnız bu pakette yaşar; yeni app kodunda inline hex/emoji-ikon yok.

## 5. Use Case'ler

### 5.1 UC-1 — Paket + TS sözleşmesi

**Status:** ✅ Approved

- **FR-1.1** package.json: `@bulmacanya/ui`; exports `.`, `./tokens.css`, `./base.css`; nx hedefleri (typecheck/lint/test).
- **FR-1.2** `icons.ts`: set + `IconName`.
- **FR-1.3** Zero-dep; purity lint.

**Kabul Senaryoları (GWT):**

1. **AK-1.1 — GIVEN** paket kurulu **WHEN** `bun run typecheck` **THEN** hata yok.
2. **AK-1.2 — GIVEN** `src/` **WHEN** 3. parti import eklenirse **THEN** purity lint kırmızı.

**T Görev Listesi:**

- [ ] T-1 packages/ui iskeleti (package.json, tsconfig, check-purity)

**Edge Cases:** —

**Involved Files:** `packages/ui/package.json`, `packages/ui/tsconfig.json`, `packages/ui/scripts/check-purity.ts`

### 5.2 UC-2 — tokens.css

**Status:** ✅ Approved

- **FR-2.1** `:root` light, `:root[data-theme="dark"]` dark (+ `color-scheme`).
- **FR-2.2** Ionic eşleme: primary/secondary/tertiary/success/warning/danger tam set; `--ion-background-color/-text-color/-card-background`.
- **FR-2.3** Her `--bc-*` token iki temada da tanımlı.

**Kabul Senaryoları (GWT):**

1. **AK-2.1 — GIVEN** `data-theme="dark"` **WHEN** token okunur **THEN** `--bc-color-background` = `#12121a` (unit, css parse).
2. **AK-2.2 — GIVEN** tokens.css **WHEN** light/dark blokları karşılaştırılır **THEN** her `--bc-color-*` benzeri anahtar iki blokta da var (unit).

**T Görev Listesi:**

- [ ] T-2 tokens.css
- [ ] T-5 test/ (token bütünlüğü)

**Edge Cases:** Bilinmeyen `data-theme` değeri → light kalır (CSS varsayılanı).

**Involved Files:** `packages/ui/src/tokens.css`

### 5.3 UC-3 — Icon seti

**Status:** ✅ Approved

- **FR-3.1** 22 orijinal icon: tetromino (T-piece), balloon, climber, puzzle, timer, calendar, lock, check, settings, close, hint, sound-on, sound-off, person, back, refresh, star, heart, flag, rope, fish, bolt. Girdi `{ fill?, stroke? }` (en az biri dolu); hazır ikon seti KULLANILMAZ.
- **FR-3.2** `Icon` atomu (app `shared/ui/atoms/Icon.tsx`): `<svg viewBox="0 0 24 24">`; `fill` path'i `fill="currentColor"` + `fill-rule="evenodd"`, `stroke` path'i 2px `currentColor` yuvarlak uç; `name: IconName`, `size` (px, varsayılan 24).
- **FR-3.3** `shared/ui/index.ts` export.

**Kabul Senaryoları (GWT):**

1. **AK-3.1 — GIVEN** `icons` map **WHEN** test edilir **THEN** 11 ad tanımlı, her girdide en az bir fill/stroke path var ve path sözleşmesine uyar (unit).
2. **AK-3.2 — GIVEN** `<Icon name="tetromino" />` **WHEN** render **THEN** T-piece tetromino çizilir (önizleme + gözle).
3. **AK-3.3 — GIVEN** ikon önizlemesi **WHEN** light/dark zeminde bakılır **THEN** tüm ikonlar okunaklı (gözle).

**T Görev Listesi:**

- [ ] T-4 icons.ts (11 orijinal çizim + önizleme SVG'inde light/dark gözle kontrol)
- [ ] T-5 test/ (icon invariant)
- [ ] T-7 Icon atomu

**Edge Cases:** Geçersiz ad → TS derleme hatası (union).

**Involved Files:** `packages/ui/src/icons.ts`, `apps/app/src/shared/ui/atoms/Icon.tsx`

### 5.4 UC-4 — base.css

**Status:** ✅ Approved

- **FR-4.1** Font stack + `--bc-font-size-{sm,md,lg,xl}`.
- **FR-4.2** Spacing `--bc-space-{1..8}` (4px grid), radius `--bc-radius-{sm,md,lg}`.
- **FR-4.3** `--ion-font-family` token'a bağlanır; `:focus-visible` outline.
- **FR-4.4** `--bc-layout-max` token'ı + `.bc-container` yardımcı sınıfı (geniş ekranda içerik ortalanır; ana ekran ve hub sayfaları aynı hizada).

**Kabul Senaryoları (GWT):**

1. **AK-4.1 — GIVEN** base.css yüklü **WHEN** body render **THEN** bg/text token'lardan gelir (gözle).
2. **AK-4.2 — GIVEN** css **WHEN** parse edilir **THEN** tüm ölçek var'ları tanımlı (unit).

**T Görev Listesi:**

- [ ] T-3 base.css
- [ ] T-5 test/ (base var bütünlüğü)

**Involved Files:** `packages/ui/src/base.css`

### 5.5 UC-5 — ThemeProvider (app)

**Status:** ✅ Approved (ANA-EKRAN K6 ile revize: controlled `mode` prop'u)

- **FR-5.1** `resolveTheme(mode, systemDark)` pure: `"system"|"light"|"dark"` → `"light"|"dark"`.
- **FR-5.2** `ThemeProvider` (`app/providers/ThemeProvider.tsx`): effective temayı `document.documentElement`'e `data-theme` + dark'ta `ion-palette-dark` class olarak uygular; `system` modunda `matchMedia` dinler; cleanup'li.
- **FR-5.3** Kalıcılık Settings'tedir (ANA-EKRAN); ThemeProvider store sahibi DEĞİLDİR.

**Kabul Senaryoları (GWT):**

1. **AK-5.1 — GIVEN** mode `system`, sistem dark **WHEN** resolve **THEN** dark (unit).
2. **AK-5.2 — GIVEN** mode `light`, sistem dark **WHEN** resolve **THEN** light (unit).

**T Görev Listesi:**

- [ ] T-8 ThemeProvider + resolveTheme test

**Edge Cases:** `system` modunda sistem teması değişir → efekt güncellenir.

**Involved Files:** `apps/app/src/app/providers/ThemeProvider.tsx`, `apps/app/src/app/providers/theme.ts`

## 6. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| `data-theme` yok | light tokenlar geçerli |
| `data-theme="dark"` | dark tokenlar + `ion-palette-dark` |
| Sistem teması değişir | yalnız `system` modunda güncellenir |
| Geçersiz icon adı | TS derleme hatası |

## 7. Palet (başlangıç değerleri)

| Semantic | Light | Dark |
| :-- | :-- | :-- |
| primary | `#4f46e5` | `#7c6cf0` |
| secondary | `#f59e0b` | `#fbbf24` |
| tertiary | `#14b8a6` | `#2dd4bf` |
| success | `#16a34a` | `#22c55e` |
| warning | `#eab308` | `#facc15` |
| danger | `#dc2626` | `#f87171` |
| background | `#fafafa` | `#12121a` |
| card | `#ffffff` | `#1e1e2a` |
| text | `#1c1b22` | `#f4f3f8` |
| border | `#e4e4ec` | `#2c2c3a` |

`-rgb`, `-contrast`, `-shade`, `-tint` değerleri tokens.css'te tema başına tanımlıdır.

## 8. Başarı Kriterleri (SC-x)

| Kod | Kriter | Ölçüm |
| :-- | :----- | :---- |
| SC-1 | Renk/icon/stil tek kaynaktan (`packages/ui`) | yeni kodda inline hex/emoji-ikon yok |
| SC-2 | Dark mod anında uygulanır | gözle + unit |
| SC-3 | `bun run check` yeşil | komut çıktısı |

## 9. Aşama Eşlemesi

| Aşama | Ürün |
| :---- | :--- |
| 1. SPEC | Bu doküman ✅ |
| 2. JSDoc | T-1..T-8 sözleşmeleri |
| 3. TEST | token/icon/resolveTheme testleri (RED) |
| 4. IMPL | paket + app entegrasyonu (GREEN) |
| 5. KAPANIŞ | Bu dokümanın §A/§B güncellemesi |

## 10. Açık Kararlar

| # | Konu | Durum |
| :-- | :--- | :---- |
| A1 | PWA `meta theme-color`'ın temaya göre güncellenmesi | İleri iş |
| A2 | Icon seti genişletme | İhtiyaç çıkınca |

## 11. İleri İş (bu pakette YAPILMAZ)

1. Bileşen kütüphanesi — atomlar app'te kalır (K1).
2. Oyunlar için renk API'si — oyunlar grafik/sprite kullanır.
