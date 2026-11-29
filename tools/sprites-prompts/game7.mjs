// Sprite üretim teması: HARFGÜDER / Game7 — PARLAK BALON (2026-11-29).
//
// Tek nötr balon dokusu AI ile üretilir (`balloon.png`); 29 TR harfi + `?`
// `tools/compose-letter-balloons.mjs` ile programatik basılır (mevcut dosya
// adları korunur — atlas.ts değişmez).
//
// Kullanım:
//   FAL_KEY=... bun run sprites game7 --all
//   bun tools/compose-letter-balloons.mjs apps/games/src/game7/assets/balloon.png

export const OUT_DIR = "apps/games/src/game7/assets";

export const BASE_PROMPT =
  "Game sprite for a cheerful 2D Turkish word puzzle mobile game: glossy polished vector-cartoon " +
  "style, soft studio highlight, clean bold silhouette, centered, filling most of the frame. " +
  "No text, no watermark, no logo, no scenery, no drop shadow. Transparent background.";

export const BG_BASE_PROMPT =
  "Fully painted 2D mobile game background for a Turkish word puzzle game: edge-to-edge illustration, " +
  "no border, no frame, no text, no letters, no characters, uncluttered center area for gameplay.";

// Dosya adları mevcut kodla aynı kalmalı (K33/K40).
export const ELEMENTS = {
  balloon: {
    out: "balloon.png",
    describe:
      "a single glossy pearl-white party balloon, round oval shape, smooth soft highlight, thin subtle warm-grey outline, " +
      "no string, no knot detail, no letters, plain inanimate object",
  },
  "bg-0": {
    bg: true,
    out: "bg-0.png",
    describe:
      "warm sunny daytime sky with soft fluffy clouds and a faint festive bunting far in the distance, gentle pastel blue and cream palette, " +
      "bright cheerful mood, soft depth of field",
  },
  "bg-1": {
    bg: true,
    out: "bg-1.png",
    describe:
      "cozy night-time detective office wall with a cork clue board and soft warm desk lamps, deep navy and purple ambient light, " +
      "mysterious but friendly mood, soft bokeh, dark uncluttered center",
  },
  "bg-2": {
    bg: true,
    out: "bg-2.png",
    describe:
      "warm wooden classroom wall with a deep green chalkboard, soft chalk dust and a few paper notes, amber and forest-green palette, " +
      "calm study mood, soft vignette, uncluttered center",
  },
};
