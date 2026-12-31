// Sprite üretim teması: ROBO-KOD (RoboKod) — KOYU ARCADE ROBOT (ROBO-KOD-SPEC K15/UC-7).
//
// Kullanım:
//   FAL_KEY=... bun run sprites robo-kod --all
//
// Model: fal-ai/nano-banana (2026-11-10 notu — recraft-v3 prop'lara sahne ekliyordu).
// Stil kiti: koyu arcade + soft cel, kalın kontur, tek seri (koyu zemin, parlak vurgular).
//
// Palet (prompt'larda renk adıyla geçer):
//   robot gövdesi #3D4A63 · robot vizörü #7CF2D8 (turkuaz) · robot detay altını #F2B632
//   duvar #2A3140 · zemin #1B2233 · çip altın #F2B632 · bayrak kırmızı #D94F4F
//   tahta koyu #101423 · karolar cam mavisi #4A7BD9
//
// Robot tek sprite (yukarıdan görünüm, tepe noktası yukarı) — 4 yön runtime rotation
// ile (K15; yön-çizim riski yok). Yalnızca `robot` character: true (yüz/vizör serbest).
//
// TODO(build): bu dosya tools/sprites-prompts/robo-kod.mjs olarak kopyalanır.

export const OUT_DIR = "apps/games/src/robo-kod/assets";

export const BASE_PROMPT =
  "Game sprite for a cozy 2D mobile puzzle game with a dark arcade robot theme, thick dark outlines, " +
  "soft cel shading, warm rim light. Single isolated object, centered, on a plain solid WHITE background, " +
  "NO shadow, NO floor, NO scenery. No text, no watermark, no logo. Crisp edges, clean silhouette.";

export const BG_BASE_PROMPT =
  "Fully painted 2D mobile game background: edge-to-edge illustration, no border, no frame, no text. " +
  "Dark arcade style, soft painterly shading, calm uncluttered center for gameplay.";

export const ELEMENTS = {
  robot: {
    character: true,
    describe:
      "a cute round-headed exploration robot seen from directly above (top-down view, head points UP): " +
      "steel-blue body with thick dark outlines, a glowing turquoise visor band across the front, " +
      "two small gold side thrusters, soft cel shading, warm rim light. NO text, NO watermark",
  },
  wall: {
    full: true,
    describe:
      "a PERFECTLY SQUARE game board tile with sharp 90-degree corners, absolutely NO rounded corners, " +
      "filling the whole frame edge-to-edge: a chunky dark charcoal steel wall block with subtle panel " +
      "seams, thick dark outline, soft top highlight, flat 2D arcade style",
  },
  floor: {
    full: true,
    describe:
      "a PERFECTLY SQUARE game board tile with sharp 90-degree corners, absolutely NO rounded corners, " +
      "filling the whole frame edge-to-edge: a dark navy circuit board tile with one faint thin turquoise " +
      "circuit trace crossing it, soft inner shading, flat 2D arcade style",
  },
  chip: {
    describe:
      "a small golden computer chip seen face-on: round gold token with a square chip pattern and tiny " +
      "contact pins around the edge, embossed highlight. It is a lifeless object — no face, no eyes, " +
      "no character",
  },
  flag: {
    describe:
      "a small checkered finish flag: red-and-white checkered flag on a thin silver pole with a round base. " +
      "It is a lifeless object — no face, no character",
  },
  "tile-repeat": {
    describe:
      "a rounded square command tile icon: dark blue glass tile with a bold white circular loop arrow " +
      "(a circle with an arrowhead) in the center. It is a lifeless object — no face, no eyes, no character",
  },
  "tile-when": {
    describe:
      "a rounded square command tile icon: dark blue glass tile with a bold white eye-and-lightbulb sensor " +
      "symbol in the center. It is a lifeless object — no face, no eyes, no character",
  },
  "bg-board": {
    bg: true,
    describe:
      "a vertical mobile puzzle game background: deep navy-to-black gradient, very subtle circuit board " +
      "traces and faint grid lines, minimal soft turquoise and gold glow in the corners, subtle vignette, " +
      "empty uncluttered center area for gameplay, NO text, NO characters, NO objects",
  },
};
