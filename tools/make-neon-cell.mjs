#!/usr/bin/env node
// make-neon-cell — TetroVizyon neon teması tek hücre dokusunu vektörden üretir.
//
// Eski AI `neon/cell.png` soluk/bulanık bir beyaz çizgiydi; küçük token
// ölçeğinde kenarlar silik kalıyordu. Bu SVG: koyu cam gövde + net beyaz neon
// çerçeve + ince cyan iç çizgi + yumuşak dış hale (tahta kareleriyle aynı dil).
//
// Kullanım (node — sharp bun altında asılı kalabiliyor):
//   node tools/make-neon-cell.mjs
//   node tools/compose-tetromino.mjs apps/games/src/shapetris/assets/tiles/neon/cell.png \
//     apps/games/src/shapetris/assets/tiles/neon
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const OUT = path.join(
  REPO_ROOT,
  "apps/games/src/shapetris/assets/tiles/neon/cell.png",
);

const CELL = 125;
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL * 4}" height="${CELL * 4}" viewBox="0 0 ${CELL} ${CELL}">
  <defs>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#16233a"/>
      <stop offset="0.55" stop-color="#0d1626"/>
      <stop offset="1" stop-color="#070b14"/>
    </linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.12"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.02"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <filter id="halo" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="2.2"/>
    </filter>
    <clipPath id="cellClip">
      <rect x="9" y="9" width="107" height="107" rx="22"/>
    </clipPath>
  </defs>
  <!-- tek yumuşak dış hale (net çizginin altında, ince) -->
  <rect x="9" y="9" width="107" height="107" rx="22"
        fill="none" stroke="#67e8f9" stroke-width="5" opacity="0.55" filter="url(#halo)"/>
  <!-- cam gövde -->
  <rect x="9" y="9" width="107" height="107" rx="22" fill="url(#glass)"/>
  <!-- cam parlaması -->
  <g clip-path="url(#cellClip)">
    <polygon points="9,9 92,9 9,92" fill="url(#shine)"/>
  </g>
  <!-- tek net beyaz neon çerçeve -->
  <rect x="9" y="9" width="107" height="107" rx="22"
        fill="none" stroke="#f2fdff" stroke-width="7"/>
</svg>`;

const png = await sharp(Buffer.from(SVG))
  .resize(CELL * 4, CELL * 4)
  .png()
  .toBuffer();
await writeFile(OUT, png);
console.log(`[neon-cell] yazıldı: ${path.relative(REPO_ROOT, OUT)}`);
