/**
 * Bulmacanya marka görsellerini mevcut banner'dan deterministik üretir.
 *
 * Kaynak: apps/app/src/pages/home/assets/bulmacanya-header.png (884×167, şeffaf PNG wordmark).
 * Çıktılar:
 *   - apps/app/src/pages/home/assets/bulmacanya-header-dark.png  (dark tema: açık harf + ışıma)
 *   - apps/app/assets/bulmacanya-logo.png                        (1024×1024 uygulama logosu — kare "B")
 *   - apps/app/public/favicon.png                                (512×512 yuvarlatılmış köşe)
 *   - android mipmap-*: ic_launcher.png / ic_launcher_round.png / ic_launcher_foreground.png
 *     + values/ic_launcher_background.xml
 *
 * Kullanım: bun run tools/build-brand-assets.mjs
 */
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const BANNER = join(ROOT, "apps/app/src/pages/home/assets/bulmacanya-header.png");
const BANNER_DARK = join(ROOT, "apps/app/src/pages/home/assets/bulmacanya-header-dark.png");
const LOGO = join(ROOT, "apps/app/assets/bulmacanya-logo.png");
const FAVICON = join(ROOT, "apps/app/public/favicon.png");
const PWA_192 = join(ROOT, "apps/app/public/icon-192.png");
const PWA_512 = join(ROOT, "apps/app/public/icon-512.png");
const RES = join(ROOT, "apps/app/android/app/src/main/res");

const DENSITIES = [
  { dir: "mdpi", legacy: 48, fg: 108 },
  { dir: "hdpi", legacy: 72, fg: 162 },
  { dir: "xhdpi", legacy: 96, fg: 216 },
  { dir: "xxhdpi", legacy: 144, fg: 324 },
  { dir: "xxxhdpi", legacy: 192, fg: 432 },
];

/** Banner'ın "mürekkep" (harf) pikselleri: doygun veya koyu. Krem/beyaz = gölge/çerçeve. */
function isInk(r, g, b) {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const sat = mx === 0 ? 0 : (mx - mn) / mx;
  return sat > 0.25 || mx < 165;
}

function hex(r, g, b) {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}

/** HSL ışık yükseltme (hue korunur): L' = L + (1−L)·amount. */
function lift(r, g, b, amount) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const mx = Math.max(rn, gn, bn), mn = Math.min(rn, gn, bn);
  const l = (mx + mn) / 2;
  const l2 = Math.min(1, l + (1 - l) * amount);
  const d = mx - mn;
  if (d === 0) return [l2 * 255, l2 * 255, l2 * 255];
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h =
    mx === rn
      ? ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6
      : mx === gn
        ? ((bn - rn) / d + 2) / 6
        : ((rn - gn) / d + 4) / 6;
  const q = l2 < 0.5 ? l2 * (1 + s) : l2 + s - l2 * s;
  const p = 2 * l2 - q;
  const c = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [c(h + 1 / 3) * 255, c(h) * 255, c(h - 1 / 3) * 255];
}

function medianColor(pixels) {
  if (pixels.length === 0) return [0, 0, 0];
  const ch = [0, 1, 2].map((k) => {
    const arr = pixels.map((p) => p[k]).sort((a, b) => a - b);
    return arr[Math.floor(arr.length / 2)];
  });
  return ch;
}

/** Dark tema banner: krem gölge → yumuşak mavi ışıma; harfler açılır; orange canlı kalır. */
async function buildDarkBanner() {
  const { data, info } = await sharp(BANNER).raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  const soft = Buffer.alloc(n * 4);
  const ink = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const [r, g, b, a] = [data[o], data[o + 1], data[o + 2], data[o + 3]];
    if (a < 8) continue;
    if (isInk(r, g, b)) {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const orangeHue = r > g && g > b && r > 150;
      const [nr, ng, nb] = lift(r, g, b, orangeHue ? 0.12 : 0.45);
      ink[o] = nr; ink[o + 1] = ng; ink[o + 2] = nb; ink[o + 3] = a;
      void mx; void mn;
    } else {
      // Krem/gölge → soğuk ışıma (#a5b4fc), yarı saydam.
      soft[o] = 165; soft[o + 1] = 180; soft[o + 2] = 252; soft[o + 3] = Math.round(a * 0.55);
    }
  }
  const glow = await sharp(soft, { raw: { width: info.width, height: info.height, channels: 4 } })
    .blur(2.2)
    .png()
    .toBuffer();
  await sharp(glow)
    .composite([{ input: ink, raw: { width: info.width, height: info.height, channels: 4 } }])
    .png()
    .toFile(BANNER_DARK);
  console.log("dark banner →", BANNER_DARK);
}

/** Banner'dan "B" glifini şeffaf, krem renkli maske olarak çıkarır. */
async function extractB() {
  const { data, info } = await sharp(BANNER).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  // İlk harf sütun aralığı (ölçüm: 29..109) + antialias payı; U 116'da başlıyor.
  const x0 = 22, x1 = 113, y0 = 0, y1 = 132;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const out = Buffer.alloc(w * h * 4);
  const navyPixels = [];
  const creamPixels = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = ((y + y0) * W + (x + x0)) * 4;
      const [r, g, b, a] = [data[o], data[o + 1], data[o + 2], data[o + 3]];
      if (a < 8) continue;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (isInk(r, g, b)) {
        navyPixels.push([r, g, b]);
        // Kenar yumuşatma: parlaklık→alfa rampası (krem zemin şeffaf kalır).
        const alpha = Math.max(0, Math.min(1, (0.74 - lum) / 0.34)) * (a / 255);
        const d = (y * w + x) * 4;
        out[d] = 240; out[d + 1] = 238; out[d + 2] = 224; out[d + 3] = Math.round(alpha * 255);
      } else {
        creamPixels.push([r, g, b]);
      }
    }
  }
  const navy = medianColor(navyPixels);
  const cream = medianColor(creamPixels);
  const glyph = await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .trim({ threshold: 8 })
    .png()
    .toBuffer();
  const meta = await sharp(glyph).metadata();
  return { glyph, glyphW: meta.width, glyphH: meta.height, navy, cream };
}

async function roundedMask(size, radius) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">` +
      `<rect width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`,
  );
}

function circleMask(size) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">` +
      `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
  );
}

async function main() {
  for (const p of [LOGO, FAVICON, PWA_192, PWA_512]) await mkdir(dirname(p), { recursive: true });
  await buildDarkBanner();
  const { glyph, glyphW, glyphH, navy, cream } = await extractB();
  const navyHex = hex(...navy);
  const creamHex = hex(...cream);
  console.log("palette: navy", navyHex, "cream", creamHex, "| B glyph", glyphW + "x" + glyphH);

  // 1024 logo: lacivert zemin + ortada krem "B".
  const LOGO_SIZE = 1024;
  const targetH = Math.round(LOGO_SIZE * 0.56);
  const bScaled = await sharp(glyph).resize({ height: targetH }).png().toBuffer();
  const bMeta = await sharp(bScaled).metadata();
  await sharp({
    create: { width: LOGO_SIZE, height: LOGO_SIZE, channels: 4, background: hex(...navy) },
  })
    .composite([
      {
        input: bScaled,
        left: Math.round((LOGO_SIZE - bMeta.width) / 2),
        top: Math.round((LOGO_SIZE - bMeta.height) / 2),
      },
    ])
    .png()
    .toFile(LOGO);
  console.log("logo →", LOGO, "bg", navyHex, "glyph", creamHex);

  // Favicon: 512 yuvarlatılmış köşe badge.
  const favSize = 512;
  await sharp(LOGO)
    .resize(favSize, favSize)
    .composite([{ input: await roundedMask(favSize, Math.round(favSize * 0.22)), blend: "dest-in" }])
    .png()
    .toFile(FAVICON);
  console.log("favicon →", FAVICON);

  // PWA manifest ikonları (yuvarlatılmış köşe badge, 192/512).
  for (const [size, dest] of [
    [192, PWA_192],
    [512, PWA_512],
  ]) {
    await sharp(LOGO)
      .resize(size, size)
      .composite([{ input: await roundedMask(size, Math.round(size * 0.22)), blend: "dest-in" }])
      .png()
      .toFile(dest);
  }
  console.log("pwa icons →", PWA_192, PWA_512);

  // Android ikonları.
  for (const { dir, legacy, fg } of DENSITIES) {
    const target = join(RES, `mipmap-${dir}`);
    const legacyBuf = await sharp(LOGO).resize(legacy, legacy).png().toBuffer();
    await sharp(legacyBuf)
      .composite([{ input: await roundedMask(legacy, Math.round(legacy * 0.22)), blend: "dest-in" }])
      .png()
      .toFile(join(target, "ic_launcher.png"));
    await sharp(legacyBuf)
      .composite([{ input: circleMask(legacy), blend: "dest-in" }])
      .png()
      .toFile(join(target, "ic_launcher_round.png"));
    // Adaptif foreground: güvenli alan (72/108) içinde krem "B", zemin şeffaf.
    const glyphH = Math.round(fg * 0.5);
    const glyphResized = await sharp(glyph).resize({ height: glyphH }).png().toBuffer();
    const gMeta = await sharp(glyphResized).metadata();
    await sharp({
      create: { width: fg, height: fg, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        {
          input: glyphResized,
          left: Math.round((fg - gMeta.width) / 2),
          top: Math.round((fg - gMeta.height) / 2),
        },
      ])
      .png()
      .toFile(join(target, "ic_launcher_foreground.png"));
  }
  // Adaptif arka plan rengi = logonun lacivert zemini.
  await writeFile(
    join(RES, "values/ic_launcher_background.xml"),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${navyHex}</color>
</resources>
`,
  );
  console.log("android mipmaps + ic_launcher_background.xml →", navyHex);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
