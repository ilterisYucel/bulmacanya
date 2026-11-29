// Sprite üretim teması: SHAPETRIS / TetroVizyon — NEON ARCADE (2026-11-28).
//
// Eski game3-cordova formatı BİREBİR korunur (dosya adları + boyutlar):
//   assets/tiles/{red,green,blue}_{on,off}.png — 243×244 tam kare karo
//   assets/tiles/tile_0..6.png — 500×500 tetromino token'ı (4×4 hücre grid'i)
//
// Tema klasörleri: `tiles/neon/` (bu üretim) ve `tiles/casual/` (eski akvaryum seti).
//
// `cell` tek hücre dokusudur; token'lar `tools/compose-tetromino.mjs` ile
// eski grid yerleşimine programatik dizilir (AI şekil kaydırması imkânsız).
//
// Kullanım:
//   FAL_KEY=... bun run sprites shapetris --all
//   bun tools/compose-tetromino.mjs apps/games/src/shapetris/assets/tiles/cell.png apps/games/src/shapetris/assets/tiles

export const OUT_DIR = "apps/games/src/shapetris/assets/tiles/neon";

export const BASE_PROMPT =
  "Game sprite for a 2D neon arcade puzzle game: crisp flat vector style, dark smoked glass with " +
  "luminous neon edges, subtle inner glow, centered, filling the whole frame edge-to-edge. " +
  "No text, no watermark, no logo, no border decoration, no scenery, no drop shadow. " +
  "Clean sharp edges suitable for a sprite atlas.";

export const BG_BASE_PROMPT =
  "Fully painted 2D mobile game background: edge-to-edge illustration, no border, no frame, no text.";

// full: true → kırpma/şeffaflık yok; görsel karo boyutuna cover-resize edilir.
export const ELEMENTS = {
  red_on: {
    full: true,
    out: "red_on.png",
    describe:
      "a PERFECTLY SQUARE game board tile with sharp 90-degree corners, absolutely NO rounded corners, filling the whole frame edge-to-edge: opaque dark smoked-glass tile glowing with hot neon red, THICK bright red-white neon rim, high contrast, " +
      "bright red neon rim light along the inner edges, strong edge definition, soft red inner glow, thin diagonal glass shine, flat 2D arcade style",
  },
  red_off: {
    full: true,
    out: "red_off.png",
    describe:
      "a PERFECTLY SQUARE game board tile with sharp 90-degree corners, absolutely NO rounded corners, filling the whole frame edge-to-edge: opaque dark charcoal smoked-glass tile with a dim but crisp red neon rim outline (off state), clearly readable edges, " +
      "flat 2D arcade style, same shape as the on state",
  },
  green_on: {
    full: true,
    out: "green_on.png",
    describe:
      "a PERFECTLY SQUARE game board tile with sharp 90-degree corners, absolutely NO rounded corners, filling the whole frame edge-to-edge: opaque dark smoked-glass tile glowing with electric neon green, THICK bright green-white neon rim, high contrast, " +
      "bright green neon rim light along the inner edges, strong edge definition, soft green inner glow, thin diagonal glass shine, flat 2D arcade style",
  },
  green_off: {
    full: true,
    out: "green_off.png",
    describe:
      "a PERFECTLY SQUARE game board tile with sharp 90-degree corners, absolutely NO rounded corners, filling the whole frame edge-to-edge: opaque dark charcoal smoked-glass tile with a dim but crisp green neon rim outline (off state), clearly readable edges, " +
      "flat 2D arcade style, same shape as the on state",
  },
  blue_on: {
    full: true,
    out: "blue_on.png",
    describe:
      "a PERFECTLY SQUARE game board tile with sharp 90-degree corners, absolutely NO rounded corners, filling the whole frame edge-to-edge: opaque dark smoked-glass tile glowing with electric neon blue-cyan, THICK bright cyan-white neon rim, high contrast, " +
      "bright cyan neon rim light along the inner edges, strong edge definition, soft blue inner glow, thin diagonal glass shine, flat 2D arcade style",
  },
  blue_off: {
    full: true,
    out: "blue_off.png",
    describe:
      "a PERFECTLY SQUARE game board tile with sharp 90-degree corners, absolutely NO rounded corners, filling the whole frame edge-to-edge: opaque dark charcoal smoked-glass tile with a dim but crisp blue neon rim outline (off state), clearly readable edges, " +
      "flat 2D arcade style, same shape as the on state",
  },
  cell: {
    out: "cell.png",
    describe:
      "a single small square token tile used inside a tetromino piece: OPAQUE frosted smoked glass with a THICK bright white-cyan neon outline, " +
      "strong edge contrast, thin diagonal light streak, flat 2D neon arcade style, crisp at small sizes",
  },
  background: {
    bg: true,
    out: "bg.png",
    describe:
      "a vertical mobile puzzle game background: deep navy-to-black gradient, very subtle neon grid lines, " +
      "minimal soft magenta and cyan glow in the corners, subtle vignette, empty uncluttered center area for gameplay, " +
      "NO text, NO characters, NO objects",
  },
  pedestal: {
    out: "pedestal.png",
    brightness: 0.45,
    tint: "#1b2440",
    describe:
      "a wide display shelf made of DARK SMOKED GLASS with bright cyan neon edge lighting along the top and bottom edges: " +
      "semi translucent futuristic shelf, subtle reflections, flat 2D arcade style, thin luminous outline only at the edges, " +
      "centered, empty top, no objects on it",
  },
};
