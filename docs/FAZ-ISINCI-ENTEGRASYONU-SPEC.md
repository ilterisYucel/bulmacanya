---
status: draft
space: games
tags: [oyun, isinci, mvlm, labirent, teleport, entegrasyon, spec]
review_date: 2026-11-29
---

# FAZ-ISINCI-ENTEGRASYONU — SPEC (YolGezer)

> **İş akışı aşaması:** 2/5 — sözleşme + test (SPEC onaylı: isim YolGezer, modlar Keşif/Sis/Net, kademeler 4/6/8).
> **Durum:** 🟡 Geliştirmede → build tamam (2026-11-29); reviewer turu bekliyor. Kapı: `check` 7/7, games **230 pass / 45 skip**, app **50 pass**, e2e **36/36**, build yeşil.
> **Kaynak (eski oyun):** `https://github.com/BIHENASO/js13ktry0` (MVLM, js13k 404 teması) — mekanik port, kod TAŞINMAZ.
> **İlişkili:** [SPEC-SABLONU](SPEC-SABLONU.md), [AGENTS-GAMES](../AGENTS-GAMES.md), [README §2/§7.3.2](../README.md)

## 1. Oyun Kimliği

**YolGezer** (modül ID: `isinci`; eski ad: Işıncı) — izometrik düğüm labirenti: her düğümün etiketinde bir **link** (`xy`) yazar; bitişik düğüme adım atınca o düğümün link'ine **ışınlanırsın**. Hedef sarı düğüme adım/ışınlanma ile ulaşmaktır. Bazı düğümler görünmez **404 tuzaklarıdır**; üzerine adım atmayı denersen kararır ve kalıcı kilitlenir.

- **Tür:** Labirent / rota planlama (zeka + dikkat)
- **Kontroller:** dokunmatik — yalnız oyuncunun 4 bitişik düğümüne dokunma
- **Süre:** yok; hamle sayısı skoru belirler
- **Kazanç:** bölüm +1 coin (Game7 emsali)

## 2. Kural Seti (orijinalden birebir)

| # | Kural |
| :-- | :---- |
| K1 | Tahta N×N düğüm; her düğümün `link = (x,y)` hedefi etiketinde iki rakamla yazılır (`23` → sütun 2, satır 3) |
| K2 | Hareket yalnız ortogonal komşuya: adım → girilen düğümün link'ine ışınlanma (tek hamlede 2 konum değişimi) |
| K3 | Hedef düğüm (`goal`) sarıdır; adım atarak **veya ışınlanarak** üstüne düşmek bölümü bitirir |
| K4 | `404` tuzakları dışarıdan normal görünür; üzerine **adım atmayı denemek** düğümü `BL` yapar, oyuncu yerinde kalır |
| K5 | `BL` düğüme adım atılamaz; o düğümün link'i bir daha kullanılamaz (kalıcı) |
| K6 | Işınlanma hedefi `404`/`BL` olabilir — ışınlanma engellenmez, yalnız adım atma engellenir |
| K7 | Her bölümde hedefe **tam N hamlede** götüren en az bir çözüm vardır; ana çözüm yolu `404` içermez |
| K8 | Tahta dışına adım yok; hedef dışında düğümlerin link'i rastgeledir |

**Mod farkları:**

| Mod | Etiketler | 404 davranışı |
| :-- | :---- | :---- |
| **Keşif** | Açık | Gizli; adım denemesinde `BL` (kalıcı) |
| **Sis** | Yalnız ziyaret edilen düğümlerde açık | Keşif gibi |
| **Net** | Açık | Baştan kırmızı işaretli; adım engellenir, `BL` olmaz |

**Kademeler:** Kolay 4×4 / %20 tuzak · Orta 6×6 / %30 · Zor 8×8 / %40 (başlangıç değerleri, tune edilir). **Boyut kademeye sabittir**; bölüm numarası yalnız yeni harita (seed) üretir.

## 3. Bölüm Üretim Formülü

1. N×N hücre: `{link:(x,y), control: empty}`.
2. `goal` = rastgele hücre.
3. Zincir, `prev = goal`, N kez:
   - boş komşusu olan boş hücrelerden rastgele `P` seç; `P.control = path`, `P.link = prev`;
   - `P`'nin boş komşularından rastgele `Nn` seç; `Nn.control = path`, `Nn.link = rastgele hücre`; `prev = Nn`.
4. `start = prev` (zincirin ucu).
5. Kalan boş hücreler: `link = rastgele hücre`; `rng() < trapRate` ise `404`, değilse `normal`.
6. **Çözüm:** `start → P_N → N_{N-1} → … → P_1 → goal`; tam N hamle, tüm `P/N` hücreleri `path` (asla 404 değil).

## 4. Responsive Formülü

- `step = min( w / (4N+4), h / (2N+4) )`
- Düğüm `(i,j)` kutusu: `x = xPad + (2.1 + 2i + 2j)·step`, `y = yPad + (1.6 + i + N − j)·step`
- Kutu `4·step × 2·step` elmas; çizgi `step/10`; etiket `≈1.2·step`
- `xPad = (w − (4N+4)·step)/2`, `yPad = (h − (2N+4)·step)/2`
  (dikey fazla 2·step: üstte oyuncu tetra'sı, altta eksen etiketi — içerik simetrik ortalanır, ön/alt kenar kırpılmaz)
- `step < 8 px` → oynanamaz (`LAYOUT_INVALID`)
- Eksen etiketleri: sütun `i` alt-sol kenarda, satır `j` üst-sol kenarda (orijinal formüller).

## 5. Grafikler

**Karar:** oyun vektörel — düğüm/hedef/oyuncu/404 Pixi **Graphics** ile çizilir; AI sprite zorunlu değil. İstenirse sonradan `node.png`/`goal.png`/`player.png`/`bg.png` ile değiştirilebilir (K-G1).

| Katman | Çizim |
| :-- | :---- |
| Harita çerçevesi | N×N elmas tahtanın 4 köşesini birleştiren kalın cyan dış çerçeve (ekrana bakan ön/alt kenarlar dâhil) |
| Düğüm | elmas kontur (cyan) + link etiketi (DOM overlay, `xy`) |
| Hedef | sarı elmas, yarı saydam dolgu |
| 404 (Net) | kırmızı kontur + `404` |
| BL | koyu gri dolgu + `404` |
| Oyuncu | orijinal `paintPlayer` birebir: düğüm üstünde (`y−2·step`) `4×4·step` kutu, 3 renkli tetra (sarı gövde + kırmızı sol + mor sağ) + nabız; **DOM/SVG**, etiketlerin üstünde |
| Arka plan | `#0b0f1a` (statik) |

## 6. FR / AK

| FR | Kural | AK |
| :-- | :---- | :-- |
| FR-1.1 | `generateMaze` deterministik (seed); tek goal; tüm link'ler sınır içinde | AK-1 |
| FR-1.2 | Çözüm tam N hamle ve son adım goal'e iner | AK-2 |
| FR-1.3 | `path` hücreleri asla `404` değil | AK-2 |
| FR-2.1 | `resolveMove`: sınır/tuzak/BL kuralları (K2–K6) | AK-3 |
| FR-2.2 | Keşif/Sis'te tuzak → `BL` + hamle sayılmaz; Net'te engel, `BL` yok | AK-3 |
| FR-2.3 | Işınlanma `404`/`BL` üstüne serbest; goal'e ışınlanma kazanır | AK-3 |
| FR-3.1 | Layout formülü §4; `step<8 → valid=false` | AK-4 |
| FR-4.1 | Bölüm bitince `saveRequested {mode,tier,levelNo+1,coins:1}` + `score` | AK-5 |
| FR-5.1 | Hub: 3 mod × 3 kademe; kilit Kolay→Orta→Zor; dev bypass | AK-6 |
| FR-5.2 | `isinci.checkpoint` + `isinci.progress` + `creditCoins` | AK-5/AK-6 |
| FR-6.1 | E2E: 3 mod × 3 kademe çözülür, coin +1; kilit akışı | AK-7 |

1. **AK-1 — GIVEN** `size ∈ {4,6,8}`, 100 seed **WHEN** üretilir **THEN** tek goal, link'ler sınırda, `start` path.
2. **AK-2 — GIVEN** üretilen bölüm **WHEN** `solution` izlenir **THEN** N adımda goal; path hücrelerinde 404 yok.
3. **AK-3 — GIVEN** tuzak komşu **WHEN** adım **THEN** Keşif/Sis `BL`, Net engel; BL engel; ışınlanma serbest; goal kazanır.
4. **AK-4 — GIVEN** viewport×N **WHEN** layout **THEN** §4 değerleri; küçükte `valid=false`.
5. **AK-5 — GIVEN** bölüm biter **WHEN** save **THEN** `creditCoins(1)`, checkpoint levelNo+1.
6. **AK-6 — GIVEN** ilerleme yok/var **WHEN** hub **THEN** Orta/Zor kilitli/açık; dev'de açık.
7. **AK-7 — GIVEN** `DD_E2E=1` **WHEN** 9 kombinasyon **THEN** victory + coin; kilit testi.

## 7. T Görevleri

- [x] T-1 `model/maze.ts` + `maze.test.ts` — üretim garantileri (3 boyut × 40 seed) + hareket kuralları (10 test)
- [x] T-2 `model/layout.ts` + `layout.test.ts` — §4 formülü, sınır, hit-test (5 test)
- [x] T-3 `model/scoring.ts` + test — hamle/kırık cezası, taban 100
- [x] T-4 `ui/IsinciStage.tsx` — Pixi Graphics elmaslar + DOM etiket/eksen + tap (komşu kontrolü)
- [x] T-5 `index.ts` IsinciModule — snapshot/subscribe/move/next/restart/exit + `window.__isinci`
- [x] T-6 `isinci-hub` — checkpoint/progress/cüzdan + Kolay→Orta→Zor kilidi + dev bypass (4 test)
- [x] T-7 katalog/i18n/App kaydı + README 0.6
- [x] T-8 `e2e/isinci.e2e.test.ts` — 9 kombinasyon + kilit + gerçek dokunma = **11/11**
- [x] T-9 Kapı: `bun run check` 7/7, games 230/45 skip, app 50, e2e 36/36, `nx build app` yeşil
- [x] T-10 Oyuncu tetra'sı orijinal geometriye çevrildi (DOM/SVG + SMIL nabız); e2e **11/11** (dokunma testi dahil)

## 8. İpuçları (coin ekonomisi)

| Tip | Etki | Coin | Uygulanabilirlik |
| :-- | :---- | :-- | :---- |
| `tuzak-goster` | Gizli bir 404'ü kalıcı kırmızı işaretler | **1** | Keşif/Sis; gizli tuzak varsa. Net'te kapalı |
| `rota-adim` | Mevcut konumdan hedefe BFS'in ilk adımını parlatır (harekette temizlenir) | **2** | Rota varsa (README Labirent sınıfı) |

**Akış:** Stage → `requestHint` → uygulanabilirlik kontrolü → `hintRequested` emit → `hintHost.grant` → `coinHintHost` → `spendCoins`. Yetersiz bakiye → ipucu verilmez + "coin yetersiz" mesajı. Modül maliyet BİLMEZ (K10).

**Para kazanma kancaları:** coin paketleri + abonelik günlük 15 ipucu + ödüllü reklam (`adRequested` kontratı hazır; yetersiz bakiyede teklif FAZ-1'de host'a eklenecek).

| FR | Kural | AK |
| :-- | :---- | :-- |
| FR-8.1 | `tuzak-goster` 1 coin; yalnız gizli 404 varken ve Net değilken | AK-8 |
| FR-8.2 | `rota-adim` 2 coin; BFS ilk adımı; hareket/restart ile temizlenir | AK-8 |
| FR-8.3 | Bakiye yetmezse coin düşmez, ipucu uygulanmaz | AK-9 |

1. **AK-8 — GIVEN** oyun içi ipucu **WHEN** satın alınır **THEN** bakiye 1/2 düşer, etki görünür (e2e).
2. **AK-9 — GIVEN** bakiye yetersiz **WHEN** ipucu istenir **THEN** `spendCoins=false`, coin değişmez (unit + mesaj).

- [x] T-11 `model/hints.ts` (BFS rota + tuzak seçimi) + testler
- [x] T-12 `spendCoins` + `coinHintHost` + YolGezer UI popover + e2e (12/12)

## 9. Kapsam Dışı

- Ses/müzik (game-fx ileride), günlük mod, AI sprite seti (K-G1).
- Günlük ücretsiz ipucu kotası (2/15) ve ödüllü reklam teklifi — host'a FAZ-1'de eklenecek.

