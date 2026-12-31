// Sprite üretim spesifikasyonları — generate-sprite.mjs normalizasyonunda kullanılır.
//
// - canvas: nihai PNG boyutu (Pixi texture boyutu; tüm frame'ler aynı canvas'a oturur)
// - margin: içerik bbox'ına eklenen şeffaf boşluk (px)
// - bg: true → arka plan silme ve bbox kırpma YOK (full-bleed arka plan katmanı)
//
// Player kareleri aynı canvas'ta: idle ↔ swing geçişinde sprite kaymaz.
export const SPRITE_SPECS = {
  "player-idle": { canvas: { width: 128, height: 128 }, margin: 0 },
  "player-swing": { canvas: { width: 128, height: 128 }, margin: 0 },
  brick: { canvas: { width: 96, height: 96 }, margin: 0 },
  "rotor-cw": { canvas: { width: 96, height: 96 }, margin: 0 },
  "rotor-ccw": { canvas: { width: 96, height: 96 }, margin: 0 },
  breaker: { canvas: { width: 96, height: 96 }, margin: 6 },
  chest: { canvas: { width: 96, height: 96 }, margin: 6 },
  coin: { canvas: { width: 64, height: 64 }, margin: 4 },
  hook: { canvas: { width: 64, height: 64 }, margin: 4 },
  // 64×16 — dikey/yatay tiling için ince bant; ip sprite'ı gerilerek çizilir
  rope: { canvas: { width: 64, height: 16 }, margin: 2 },
  "bg-cave": { canvas: { width: 1024, height: 1024 }, bg: true },
  "bg-mid": { canvas: { width: 1024, height: 1024 }, bg: true },
  "bg-sky": { canvas: { width: 1024, height: 1024 }, bg: true },
  "hud-ip": { canvas: { width: 48, height: 48 }, margin: 3 },

  // --- robo-kod (RoboKod) — 8 sprite; robot 128 tek sprite (yön runtime rotation) ---
  robot: { canvas: { width: 128, height: 128 }, margin: 4 },
  wall: { canvas: { width: 96, height: 96 }, margin: 0 },
  floor: { canvas: { width: 96, height: 96 }, margin: 0 },
  chip: { canvas: { width: 64, height: 64 }, margin: 4 },
  flag: { canvas: { width: 64, height: 64 }, margin: 4 },
  "tile-repeat": { canvas: { width: 64, height: 64 }, margin: 4 },
  "tile-when": { canvas: { width: 64, height: 64 }, margin: 4 },
  "bg-board": { canvas: { width: 1024, height: 1024 }, bg: true },
  "hud-coin": { canvas: { width: 48, height: 48 }, margin: 3 },
  "hud-chain": { canvas: { width: 48, height: 48 }, margin: 3 },

  // --- game7 (HarfGüder) — tek balon dokusu + 3 mod arka planı (2026-11-29) ---
  balloon: { canvas: { width: 256, height: 256 }, margin: 8 },
  "bg-0": { canvas: { width: 1024, height: 1024 }, bg: true },
  "bg-1": { canvas: { width: 1024, height: 1024 }, bg: true },
  "bg-2": { canvas: { width: 1024, height: 1024 }, bg: true },

  // --- shapetris (Tetrovizyon) — eski game3-cordova formatı BİREBİR ---
  // Karolar 243×244 (tam kare dolgu; full-bleed), token hücresi 256×256.
  red_on: { canvas: { width: 243, height: 244 } },
  red_off: { canvas: { width: 243, height: 244 } },
  green_on: { canvas: { width: 243, height: 244 } },
  green_off: { canvas: { width: 243, height: 244 } },
  blue_on: { canvas: { width: 243, height: 244 } },
  blue_off: { canvas: { width: 243, height: 244 } },
  cell: { canvas: { width: 256, height: 256 }, margin: 4 },
  // Sahne dekoru (2026-11-11): arka plan + kaide + tahta çerçevesi
  background: { canvas: { width: 1024, height: 1024 } },
  pedestal: { canvas: { width: 512, height: 160 }, margin: 6 },
};
