/**
 * atlas — Shapetris grafik kaynakları (UC-9, K2/S10). PIXI katmanı.
 *
 * S10 (2026-11-05): Gemini sprite sheet bırakıldı; tüm grafikler eski
 * game3-cordova formatından gelir — karo a×a (243×244), tetromino token
 * 2a×2a (500×500, içinde 4 kare).
 * 2026-11-11: grafikler AI ile üretildi — karolar `tools/generate-sprite.mjs`
 * (tema: shapetris), token'lar `tools/compose-tetromino.mjs` ile eski grid'e
 * dizildi. Format değişmedi; yalnız bu klasördeki dosyalar yenilendi.
 * 2026-11-28: tema klasörleri — `assets/tiles/neon/` (yeni) ve
 * `assets/tiles/casual/` (eski akvaryum seti). `loadAtlas(theme)` seçer.
 * URL'ler statiktir (Vite asset pipeline); yalnız seçilen tema yüklenir.
 */

import { Assets, Texture } from "pixi.js";

export interface AtlasFrames {
  redOff: Texture;
  redOn: Texture;
  greenOff: Texture;
  greenOn: Texture;
  blueOff: Texture;
  blueOn: Texture;
  /** 7 parça token'ı — S, Z, O, I, T, J, L sırası (tile_0..6). */
  pieces: Texture[];
  /** Sahne dekoru (2026-11-11): arka plan + cam kaide. */
  background: Texture;
  pedestal: Texture;
}

/** Görsel tema klasörleri (ANA-EKRAN FR-4.11). */
export type ShapetrisTheme = "neon" | "casual";

type TileFile =
  | "red_off.png"
  | "red_on.png"
  | "green_off.png"
  | "green_on.png"
  | "blue_off.png"
  | "blue_on.png"
  | "bg.png"
  | "pedestal.png"
  | "tile_0.png"
  | "tile_1.png"
  | "tile_2.png"
  | "tile_3.png"
  | "tile_4.png"
  | "tile_5.png"
  | "tile_6.png";

const FILES: readonly TileFile[] = [
  "red_off.png",
  "red_on.png",
  "green_off.png",
  "green_on.png",
  "blue_off.png",
  "blue_on.png",
  "bg.png",
  "pedestal.png",
  "tile_0.png",
  "tile_1.png",
  "tile_2.png",
  "tile_3.png",
  "tile_4.png",
  "tile_5.png",
  "tile_6.png",
];

// Bilinçli olarak statik: dinamik `new URL(...)` şablonu Vite'ta tüm tema
// dosyalarını eager import ediyordu; yalnız seçilen temanın PNG'leri insin.
const TILE_URLS: Record<ShapetrisTheme, Record<TileFile, string>> = {
  neon: {
    "red_off.png": new URL("../assets/tiles/neon/red_off.png", import.meta.url).href,
    "red_on.png": new URL("../assets/tiles/neon/red_on.png", import.meta.url).href,
    "green_off.png": new URL("../assets/tiles/neon/green_off.png", import.meta.url).href,
    "green_on.png": new URL("../assets/tiles/neon/green_on.png", import.meta.url).href,
    "blue_off.png": new URL("../assets/tiles/neon/blue_off.png", import.meta.url).href,
    "blue_on.png": new URL("../assets/tiles/neon/blue_on.png", import.meta.url).href,
    "bg.png": new URL("../assets/tiles/neon/bg.png", import.meta.url).href,
    "pedestal.png": new URL("../assets/tiles/neon/pedestal.png", import.meta.url).href,
    "tile_0.png": new URL("../assets/tiles/neon/tile_0.png", import.meta.url).href,
    "tile_1.png": new URL("../assets/tiles/neon/tile_1.png", import.meta.url).href,
    "tile_2.png": new URL("../assets/tiles/neon/tile_2.png", import.meta.url).href,
    "tile_3.png": new URL("../assets/tiles/neon/tile_3.png", import.meta.url).href,
    "tile_4.png": new URL("../assets/tiles/neon/tile_4.png", import.meta.url).href,
    "tile_5.png": new URL("../assets/tiles/neon/tile_5.png", import.meta.url).href,
    "tile_6.png": new URL("../assets/tiles/neon/tile_6.png", import.meta.url).href,
  },
  casual: {
    "red_off.png": new URL("../assets/tiles/casual/red_off.png", import.meta.url).href,
    "red_on.png": new URL("../assets/tiles/casual/red_on.png", import.meta.url).href,
    "green_off.png": new URL("../assets/tiles/casual/green_off.png", import.meta.url).href,
    "green_on.png": new URL("../assets/tiles/casual/green_on.png", import.meta.url).href,
    "blue_off.png": new URL("../assets/tiles/casual/blue_off.png", import.meta.url).href,
    "blue_on.png": new URL("../assets/tiles/casual/blue_on.png", import.meta.url).href,
    "bg.png": new URL("../assets/tiles/casual/bg.png", import.meta.url).href,
    "pedestal.png": new URL("../assets/tiles/casual/pedestal.png", import.meta.url).href,
    "tile_0.png": new URL("../assets/tiles/casual/tile_0.png", import.meta.url).href,
    "tile_1.png": new URL("../assets/tiles/casual/tile_1.png", import.meta.url).href,
    "tile_2.png": new URL("../assets/tiles/casual/tile_2.png", import.meta.url).href,
    "tile_3.png": new URL("../assets/tiles/casual/tile_3.png", import.meta.url).href,
    "tile_4.png": new URL("../assets/tiles/casual/tile_4.png", import.meta.url).href,
    "tile_5.png": new URL("../assets/tiles/casual/tile_5.png", import.meta.url).href,
    "tile_6.png": new URL("../assets/tiles/casual/tile_6.png", import.meta.url).href,
  },
};

export async function loadAtlas(theme: ShapetrisTheme = "neon"): Promise<AtlasFrames> {
  const urls = TILE_URLS[theme];
  const [redOff, redOn, greenOff, greenOn, blueOff, blueOn, background, pedestal, ...pieces] =
    await Promise.all(FILES.map((name) => Assets.load(urls[name])));
  return { redOff, redOn, greenOff, greenOn, blueOff, blueOn, pieces, background, pedestal };
}
