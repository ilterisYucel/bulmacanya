#!/usr/bin/env bun
// compose-letter-balloons — AI'ın ürettiği tek balon dokusuna TR harflerini
// programatik basar (K40). Çıktı adları atlas.ts ile aynıdır:
// A.png..Z.png + Ç/Ğ/İ/Ö/Ş/Ü + question.png (29 harf + ?).
//
// Neden: 29 ayrı AI üretiminde diakritikler (Ç/Ğ/İ/Ö/Ş/Ü) bozuluyor ve stil
// tutmuyor; ayrıca tint (sinyal/ipucu/kilit) için açık renk taban gerekir.
//
// Kullanım:
//   bun tools/compose-letter-balloons.mjs apps/games/src/game7/assets/balloon.png
//   bun tools/compose-letter-balloons.mjs <balloon.png> <outDir>
import { writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/** words.ts#TR_ALPHABET ile birebir (29 harf). */
const TR_ALPHABET = [
  "A", "B", "C", "Ç", "D", "E", "F", "G", "Ğ", "H",
  "I", "İ", "J", "K", "L", "M", "N", "O", "Ö", "P",
  "R", "S", "Ş", "T", "U", "Ü", "V", "Y", "Z",
];

const SIZE = 256;
const FONT = "DejaVu Sans";

const balloonPath = process.argv[2] ?? "apps/games/src/game7/assets/balloon.png";
const outDir = process.argv[3] ?? path.dirname(balloonPath);

const letters = [...TR_ALPHABET, "?"];

for (const letter of letters) {
  const glyph = letter === "?" ? "?" : letter;
  // Beyaz dış çizgi koyu harfi hem balonda hem tint'li hâlde okunur tutar.
  const svg = `<svg width="${SIZE}" height="${SIZE}" xmlns="http://www.w3.org/2000/svg">
  <text x="50%" y="50%" dy="0.35em" text-anchor="middle"
        font-family="${FONT}" font-weight="700" font-size="118"
        fill="#263238" stroke="#ffffff" stroke-width="3" paint-order="stroke">${glyph}</text>
</svg>`;

  const file = letter === "?" ? "question.png" : `${letter}.png`;
  const out = await sharp(balloonPath)
    .resize(SIZE, SIZE, { fit: "fill" })
    .composite([{ input: Buffer.from(svg) }])
    .png()
    .toBuffer();
  await writeFile(path.join(outDir, file), out);
  console.log(`[letters] ${path.relative(process.cwd(), path.join(outDir, file))}`);
}

console.log(`[letters] ${letters.length} dosya -> ${outDir}`);
