/**
 * i18n baseline — UI metinleri şu an TÜRKÇEDİR (FR-3.4 / ANA-EKRAN K5).
 * Dil seçimi (tr/en/ru) ayarlarda tutulur; sözlük yalnız TR — en/ru seçiliyken
 * metinler TR kalır (gerçek çeviri A1). Kontrat `t(key)` kalır.
 */
const TR = {
  "home.title": "Bulmacanya",
  "home.games": "Oyunlar",
  "home.noGames": "Henüz oyun yok.",
  "common.coin": "İpucu",
  "common.back": "Geri",
  "home.howToPlay": "Nasıl Oynanır?",
  "profile.level": "Seviye",
  "profile.zeka": "Zeka",
  "profile.hafiza": "Hafıza",
  "profile.dikkat": "Dikkat",
  "profile.refleks": "Refleks",
  "profile.hesaplama": "Hesaplama",
  "profile.details": "Detaylar",
  "profile.hide": "Gizle",
  "settings.title": "Ayarlar",
  "settings.close": "Kapat",
  "settings.language": "Dil",
  "settings.theme": "Tema",
  "settings.theme.system": "Sistem",
  "settings.theme.light": "Açık",
  "settings.theme.dark": "Koyu",
  "settings.sound": "Ses",
  "games.shapetris.title": "TetroVizyon",
  "games.shapetris.description": "Şekil tamamlama · Zeka & dikkat",
  "games.game7.title": "HarfGüder",
  "games.game7.description": "Kelime balonları · Zeka & hafıza",
  "games.dusenin-dostu.title": "Düşenin Dostu",
  "games.dusenin-dostu.description": "İp at, sallan, tırman · Refleks & rota bulmacası",
  "games.isinci.title": "YolGezer",
  "games.isinci.description": "Linkleri takip et, ışınlan · Zeka & planlama",
  "games.cilingir.title": "Çilingir",
  "games.cilingir.description": "Halkaları çevir, kelimeyi kilitle · Zeka & kelime",
} as const;

export type TrKey = keyof typeof TR;

export function t(key: TrKey): string {
  return TR[key] ?? key;
}
