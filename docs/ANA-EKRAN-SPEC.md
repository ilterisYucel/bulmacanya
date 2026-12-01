---
status: active
space: architecture
tags: [mimari, app, ana-ekran, profil, ayarlar, spec]
review_date: 2026-11-28
---

# ANA-EKRAN — SPEC

> **İş akışı aşaması:** 4/5 — IMPL tamam, REVIEW bekliyor (AGENTS.md "Geliştirme İş Akışı").
> **Durum:** 🟡 Geliştirmede — `bun run check` yeşil; reviewer §A/§B ekleyecek.
> **İlişkili:** [UI-TOKENS-SPEC.md](UI-TOKENS-SPEC.md), [README.md](../README.md) §4-5, §7.3, [AGENTS-APP.md](../AGENTS-APP.md)

## 1. Amaç ve Bağlam

Mevcut HomePage 3 sabit karttan ibaret; profil/ayar/coin yok. Yeni ana ekran: üstte profil özeti + coin rozeti + ayar butonu, altında responsive oyun grid'i. Ayar paneli: dil (TR/EN/RU — şimdilik yalnız TR içerik), tema (sistem/açık/koyu), ses (açık/kapalı). Profil kartı: 5 skill gelişimi + profil seviyesi (README §4-5). Coin: kullanıcı bakiyesi; adı İngilizce "hint", Türkçe "İpucu" (README §7.3).

| Dahil | Hariç |
|---|---|
| Profil varlığı (yerel kayıt), coin rozeti, ayarlar (dil/tema/ses), responsive oyun grid'i | EN/RU gerçek çeviriler, coin kazanma/satın alma, sesin oyunlara bağlanması, avatar/ad düzenleme |

## 2. Kararlar (kullanıcı onaylı, 2026-11-28)

| Kod | Karar | Sonuç |
| :-- | :---- | :---- |
| K1 | Profil yerel (localStorage `bc.profile`) — ücretsiz kullanıcı, cihaz içi (README §7.2.4) | Backend/sync YOK |
| K2 | Skill ağırlıkları başlangıç hepsi 1.0 (README formülü verir, ağırlık tablosu vermez) | A5 ile netleşir |
| K3 | Profil seviyesi README §5.1 eşik tablosu | Seviye türetimi |
| K4 | Coin adı: TR "İpucu", EN "hint" (RU sonra) | `common.coin` anahtarı |
| K5 | Dil seçimi TR/EN/RU seçilebilir + kalıcı; sözlük şu an yalnız TR | Gerçek çeviri A1 |
| K6 | Tema kontrolü AYARLAR panelinde segment (sistem/açık/koyu) | UI-TOKENS ThemeProvider controlled `mode` |
| K7 | Ses ayarı toggle + kalıcılık; **kapalıysa tüm oyun sesleri efektif sessiz** (2026-11-28) | Oyun modülleri `soundEnabled` alır; in-game mute'tan bağımsız |
| K8 | Oyun kataloğu app'te statik (`entities/game`); yalnız kayıtlı oyunlar render edilir (`listGames()`) | IGameModule değişmez |

## 3. Mimari (FSD)

```
app/providers/ThemeProvider.tsx        (UI-TOKENS'ten)
pages/home/ui/HomePage.tsx             — yeniden tasarım
  ├─ ui/HomeHeader.tsx                 — seviye rozeti + detay butonu + coin + ayar
  ├─ ui/ProfileModal.tsx               — seviye ilerlemesi + 5 skill barı (modal)
  ├─ ui/GamesGrid.tsx                  — responsive grid (1/2/3 sütun)
  ├─ ui/home.css                       — token tabanlı stiller
  └─ model/profile.ts                  — state, seviye türetimi, bc.profile
features/settings/                     — ayar modalı (dil/tema/ses) + model/persist
entities/game/                         — katalog (id, titleKey, descKey, icon)
shared/lib/i18n.ts                     — anahtar eklemesi (TR; en/ru fallback)
shared/ui/atoms/Icon.tsx               — UI-TOKENS'ten
```

> Uygulama notu (FSD lint `insignificant-slice`): tek referanslı `widgets/home-header`,
> `features/profile-card`, `features/games-grid` ve `entities/profile` sayfa slice'ına
> birleştirildi. Karar/gereksinimler değişmedi; yalnız dosya yerleşimi.

Grid breakpoint'leri: `<768px` 1 sütun, `768–1199px` 2, `≥1200px` 3. Tokenlar (`--bc-space-*`, `--bc-radius-*`, renkler) UI-TOKENS'ten.

## 4. Purity Kuralları

1. FSD import yönü: `pages → widgets → features → entities → shared`.
2. Renk/ikon tanımı UI-TOKENS'te; bu SPEC yeni inline hex/emoji-ikon eklemez.
3. Shell oyun-spesifik tip bilmez (mevcut kural korunur).

## 5. Use Case'ler

### 5.1 UC-1 — Profil varlığı

**Status:** ✅ Approved

- **FR-1.1** Tip: `SkillId` (zeka/hafiza/dikkat/refleks/hesaplama), `ProfileState { skills, coins, name }`; varsayılan 0/0/"Oyuncu".
- **FR-1.2** `profileScore = Σ(level × 1.0)`; `profileLevel` K3 tablosundan türetilir; "sonraki seviye" ilerlemesi hesaplanır.
- **FR-1.3** `bc.profile` JSON kalıcılık; bozuk veri → varsayılan.
- **FR-1.4** `useProfile` hook.

**Kabul Senaryoları (GWT):**

1. **AK-1.1 — GIVEN** tüm skill 0 **WHEN** türetim **THEN** Sv.1.
2. **AK-1.2 — GIVEN** puan 100 **WHEN** türetim **THEN** Sv.5; 999 → Sv.5; 1000 → Sv.20; 2000 → Sv.30 (unit).
3. **AK-1.3 — GIVEN** bozuk JSON **WHEN** yükleme **THEN** varsayılan (unit).

**T Görev Listesi:**

- [ ] T-1 `entities/profile` (tip + türetim + persist + hook) + RED testler

**Edge Cases:** Eşikler arası puan → alt seviye; Sv.50 üstü → 100% ilerleme.

**Involved Files:** `apps/app/src/pages/home/model/profile.ts`, `profile.test.ts`

### 5.2 UC-2 — Coin rozeti

**Status:** ✅ Approved

- **FR-2.1** Header'da icon + sayı + "İpucu" etiketi (`common.coin`).
- **FR-2.2** Değer `profile.coins`'ten.

**Kabul Senaryoları (GWT):**

1. **AK-2.1 — GIVEN** coins=12 **WHEN** render **THEN** "12" görünür (gözle).

**T Görev Listesi:**

- [ ] T-6 `widgets/home-header`

**Involved Files:** `apps/app/src/pages/home/ui/HomeHeader.tsx`

### 5.3 UC-3 — Ayarlar

**Status:** ✅ Approved

- **FR-3.1** `SettingsState { lang: "tr"|"en"|"ru", theme: "system"|"light"|"dark", sound: boolean }`, `bc.settings` kalıcılık; bozuk → varsayılan (`tr/system/true`).
- **FR-3.2** Ayar modalı (IonModal, gear ile açılır): Dil segment (TR/EN/RU), Tema segment (Sistem/Açık/Koyu), Ses toggle.
- **FR-3.3** Tema seçimi ThemeProvider'a iletilir (data-theme + ion-palette-dark).
- **FR-3.4** Lang kalıcı; sözlük yalnız TR — en/ru seçilse bile metinler TR (A1).

**Kabul Senaryoları (GWT):**

1. **AK-3.1 — GIVEN** tema "dark" seçilir **WHEN** uygulanır **THEN** `data-theme="dark"` (unit).
2. **AK-3.2 — GIVEN** dil EN seçilir **WHEN** reload **THEN** EN seçili kalır (unit).
3. **AK-3.3 — GIVEN** ses kapatılır **WHEN** reload **THEN** kapalı (unit).

**T Görev Listesi:**

- [ ] T-3 `features/settings` model + persist + RED testler
- [ ] T-5 `features/settings` UI

**Edge Cases:** Bozuk JSON → varsayılan; bilinmeyen lang/theme değeri → varsayılan.

**Involved Files:** `apps/app/src/features/settings/model/settings.ts`, `settings.test.ts`, `ui/SettingsModal.tsx`, `index.ts`

### 5.4 UC-4 — Ana ekran yerleşimi

**Status:** ✅ Approved

- **FR-4.1** Header: sol Seviye rozeti + icon-only profil detay butonu; sağ coin rozeti + ayar (gear). Kullanıcı adı gösterilmez (hesap sistemi sonrası — A3).
- **FR-4.2** Profil detayları (seviye ilerlemesi + 5 skill barı) header'daki icon-only butonla açılan modalda gösterilir. Modal görünümü oyun hissi verir: renkli ikon kutusu + başlık, büyük yuvarlak seviye rozeti + ilerleme barı, kart bölümlü 5 skill; dar kart (`min(92%, 480px)`). Ayarlar modalı aynı kabuğu kullanır.
- **FR-4.3** Grid: 1/2/3 sütun (K8 breakpoint'leri).
- **FR-4.4** Kart: icon + başlık + açıklama; tıkla → mevcut hub akışı.
- **FR-4.5** Katalog ∩ `listGames()` render edilir.
- **FR-4.6** Emoji ikonlar Icon setine taşınır: Game7Hub başlık 🎈→`balloon`; DuseninDostuHub başlık 🧗→`climber`, mod kartları 🧗/🧩/⏱️/📅→`climber`/`puzzle`/`timer`/`calendar`; ShapetrisHub başlığına `tetromino`; kilit/onay emoji'leri (🔒/✅)→`lock`/`check`; oyun sahnesi ses butonları (🔇/🔊)→`sound-off`/`sound-on`.
- **FR-4.7** Hub mod kartı kalıbı tek: mod başlığı → açıklama → [Başla/Devam Et] → moda ait Kolay/Orta/Zor butonları (kilit ikonlu) → ilerleme satırı (varsa). Üç oyun hub'ı da bu kalıbı kullanır; üstte ortak zorluk seçici YOK (referans: Game7Hub).
- **FR-4.8** Hub hero header'ı (ortak `GameHero`): renkli ikon kutusu + oyun adı + açıklama + açıklama altında "Nasıl Oynanır?" + sağa yaslı "Geri". Sayfa altında Geri/Nasıl Oynanır butonu YOK.
- **FR-4.11** TetroVizyon hub'ında Geri butonunun altında **2 küçük ikon butonlu** tema seçici (Casual=`fish`, Neon=`bolt`); seçili olan tam opak/primary, diğeri %40 opak. Seçim `shapetris.theme`'e yazılır ve **bir sonraki oyun başlatmada** uygulanır (atlas `assets/tiles/<tema>/`).
- **FR-4.10** Oyun ekranı kabuğu (`apps/games/src/shared/GameScreen`): yalnız oyun **canvas'ı koyu** (`--gs-bg`); **header, çerçeve dışı alan ve raylar app temasını izler** (light/dark bg, text, card, border token'ları). Header'da oyun ikonu + başlık + stat chip'leri + ikonlu eylem butonları; Eylem butonları **<1400px'te her zaman ikon-only** (yazılı halleri sığmıyor); ≥1400px'te sol istatistik rayı + sağ dikey eylem rayı açılır, header sadeleşir; **1400–1499px dar ray bandında** ray stat'larında yalnız etiket metni gizlenir — **ikon solda, değer sağda** (hizalama değişmez), ray eylemleri etiketli kalır; **≥1500px** tam etiketli; <768px header sarar — yatay taşma YOK.
- **FR-4.9** Oyun oynanırken üç oyun da ortak `GameScreen` kabuğunu kullanır: çerçeve `--bc-layout-max` genişlikte ve ortalanmış; header üstte, oyun canvas'ı `[data-canvas-area]` içinde ve **header ile kesişmez**. Oyunlar canvas alanını ölçer (`ResizeObserver`) ve layout'u buna göre yeniler.
- **FR-4.12** Bölüm sonu modalları TÜM oyunlarda ortak `apps/games/src/shared/LevelEndModal` bileşenini kullanır: **başarı** = altın çerçeve + zümrüt/amber üst şerit + yıldız rozet; **başarısızlık** = kırmızı çerçeve + close rozet; kart `#0f172a`, giriş 260ms `scale .92→1`, `prefers-reduced-motion`'da animasyonsuz. Modal **faz değişiminden 700 ms sonra** iner (`useEndDelay`) — sonuç önce sahnede görünür. Butonlar/içerik oyuna özgüdür (children).

**Kabul Senaryoları (GWT):**

1. **AK-4.1 — GIVEN** genişlik ≥1200 **WHEN** grid **THEN** 3 sütun (gözle).
2. **AK-4.2 — GIVEN** katalogda kayıtsız oyun **WHEN** render **THEN** gösterilmez (unit).
3. **AK-4.3 — GIVEN** kart tıklanır **WHEN** THEN hub'a geçilir (gözle).
4. **AK-4.4 — GIVEN** hub sayfaları ve oyun sahneleri **WHEN** render **THEN** emoji ikon yok, set ikonları görünür (gözle).
5. **AK-4.5 — GIVEN** üç oyun hub'ı **WHEN** render **THEN** her mod kartında kendi zorluk butonları + kilit ikonları vardır, üstte ortak seçici yoktur (DOM/gözle).
6. **AK-4.6 — GIVEN** header'daki detay butonu **WHEN** tıklanır **THEN** seviye + skill modalı açılır (DOM).
7. **AK-4.7 — GIVEN** üç oyun hub'ı **WHEN** render **THEN** hero header'da oyun adı/açıklama + sağda Geri + açıklama altında Nasıl Oynanır? vardır; sayfa altında bu butonlar yoktur (DOM/gözle).
8. **AK-4.8 — GIVEN** profil/ayar butonu **WHEN** modal açılır **THEN** renkli ikon kutulu başlık + kart bölümler görünür ve modal dar kart olarak ortalanır (DOM/gözle).
9. **AK-4.9 — GIVEN** bir oyun başlatılır **WHEN** sahne açılır **THEN** çerçeve ≤ `--bc-layout-max` genişlikte ve ortalanmış, canvas alanı header'ın altından başlar (kesişme yok) — üç oyun için de (DOM).
10. **AK-4.10 — GIVEN** oyun ekranı **WHEN** 800 / 1300 / 1450 / 1600px genişlikte açılır **THEN** <1400'de eylemler ikon-only ve header tek satır kalır; 1450'de ray stat'larında ikon solda + değer sağda (etiket gizli), ray eylemleri etiketli ve kesilme yok; 1600'de tam etiketli raylar görünür (DOM). **GIVEN** tema light/dark **WHEN** oyun açılır **THEN** header, ray zeminleri/metinleri temaya uyar, yalnız oyun canvas'ı koyu kalır (DOM).
11. **AK-4.11 — GIVEN** TetroVizyon hub'ı **WHEN** tema ikonlarından Casual seçilir **THEN** `shapetris.theme=casual` yazılır, seçili ikon tam opak olur ve sonraki başlatmada `tiles/casual/` atlası yüklenir (DOM/network).
12. **AK-4.12 — GIVEN** bölüm başarı/başarısızlıkla biter **WHEN** 700 ms geçer **THEN** sonuç modalı (başarı altın / başarısızlık kırmızı) görünür ve butonlar çalışır (DOM/gözle).

**T Görev Listesi:**

- [ ] T-2 `entities/game` katalog
- [ ] T-4 i18n anahtarları
- [ ] T-7 `ProfileModal`
- [ ] T-8 `GamesGrid`
- [ ] T-9 HomePage birleşimi + App.tsx wiring
- [ ] T-10 Hub emoji migrasyonu (Game7Hub, DuseninDostuHub, ShapetrisHub)
- [ ] T-11 Hub mod kartı standardizasyonu (Shapetris/Dusenin; Game7 referans)

**Edge Cases:** Boş kayıt (hiç oyun yok) → "oyun yok" durumu; katalogda olup registry'de olmayan oyun → kart yok.

**Involved Files:** `apps/app/src/pages/home/ui/HomePage.tsx`, `HomeHeader.tsx`, `ProfileModal.tsx`, `GamesGrid.tsx`, `home.css`, `shared/ui/GameHero.tsx`, `shared/ui/GameHero.css`, `pages/home/model/profile.ts`, `entities/game/**`, `features/settings/**`, `pages/*-hub/ui/*.tsx`, `apps/games/src/shared/GameScreen.tsx`, `game-screen.css`, `apps/games/src/shared/LevelEndModal.tsx`, `level-end.css`, `apps/games/src/*/ui/*Stage.tsx`, `apps/games/src/*/index.ts`

### 5.5 UC-5 — i18n anahtarları

**Status:** ✅ Approved

- **FR-5.1** Yeni anahtarlar: `settings.*`, `profile.*`, `common.coin`, `games.*`.
- **FR-5.2** Katalog `titleKey/descKey` üzerinden çalışır.
- **FR-5.3** Bilinmeyen anahtar → anahtarın kendisi döner (mevcut davranış korunur).

**Kabul Senaryoları (GWT):**

1. **AK-5.1 — GIVEN** bilinmeyen key **WHEN** `t(key)` **THEN** key döner (unit).

**T Görev Listesi:**

- [ ] T-4 i18n anahtar eklemesi

**Involved Files:** `apps/app/src/shared/lib/i18n.ts`

## 6. Yaşam Döngüsü ve Hata Kategorileri

| Durum | Davranış |
| :---- | :------- |
| `bc.profile` / `bc.settings` bozuk | varsayılana düşer |
| Kayıtsız oyun id'si katalogda | kart render edilmez |
| en/ru seçili | arayüz TR gösterir, seçim korunur (A1) |
| Eşikler arası puan | alt eşiğin seviyesi geçerli |

## 7. Başarı Kriterleri (SC-x)

| Kod | Kriter | Ölçüm |
| :-- | :----- | :---- |
| SC-1 | Ana ekranda profil, coin, ayarlar ve oyunlar tek ekranda | gözle |
| SC-2 | Grid 1/2/3 sütun responsive | gözle (3 breakpoint) |
| SC-3 | Ayar seçimleri reload'da kalıcı | unit test |
| SC-4 | `bun run check` yeşil | komut çıktısı |

## 8. Aşama Eşlemesi

| Aşama | Ürün |
| :---- | :--- |
| 1. SPEC | Bu doküman ✅ |
| 2. JSDoc | UC-1..UC-5 sözleşmeleri |
| 3. TEST | profile/settings/catalog/i18n testleri (RED) |
| 4. IMPL | entity/feature/widget/page (GREEN) |
| 5. KAPANIŞ | Bu dokümanın §A/§B güncellemesi |

## 9. Açık Kararlar

| # | Konu | Durum |
| :-- | :--- | :---- |
| A1 | EN/RU gerçek çeviriler | İleri iş (içerik) |
| A2 | Ses ayarının oyun sesine bağlanması | ✅ Kapandı (2026-11-28) — global ses kapalıyken oyunlar sessiz |
| A3 | Profil adı düzenleme / avatar | İleri iş |
| A4 | Coin kazanma / satın alma akışı | FAZ-1+ |
| A5 | Skill ağırlıkları gerçek değerler (şimdilik 1.0) | README/denge ile netleşir |
| A6 | Oyun alanı refactor'ü: TetroVizyon sahnesinin geniş ekran yerleşimi | ✅ Tamam (2026-11-28, S14 revizyonu — telefon kolonu kaldırıldı, tam canvas) |

## 10. İleri İş (bu SPEC'te YAPILMAZ)

1. Backend sync/abonelik (README §7.2.4).
2. Achievement/rozet gösterimi (README §6).
