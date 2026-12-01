/**
 * layout — DesenÇarkı responsive halka yerleşimi (SAF).
 *
 * Geometri (K5 revize): iç halka yarıçapı `2.04 token` (16 yuva çakışmadan sığsın),
 * halkalar arası 1.0 token. Dış yarıçap = `2.04 + (rings−1)` token; çevre payı
 * 0.5 token → token = min(genişlik, yükseklik−üstBant) / (2×(2.04+rings−0.5)).
 * `token < 18px` → oynanamaz.
 */
export interface Viewport {
  width: number;
  height: number;
}

export interface DesenLayout {
  token: number;
  cx: number;
  cy: number;
  /** Üstte lejant şeridi için ayrılan boşluk (px). */
  topGap: number;
  /** İç halka yarıçapı / token (puzzle.ts ile aynı). */
  innerUnits: number;
  valid: boolean;
}

export const MIN_TOKEN = 18;
/** 16 yuvalı iç halkanın sığması için: 16 × 0.8 / 2π ≈ 2.037. */
export const INNER_UNITS = 2.04;
const TOP_GAP = 12;

export function calculateLayout(viewport: Viewport, rings: number): DesenLayout {
  const { width, height } = viewport;
  const topGap = TOP_GAP;
  const availH = Math.max(1, height - topGap);
  const denom = 2 * (INNER_UNITS + rings - 0.5);
  const token = Math.min(width, availH) / denom;
  return {
    token,
    cx: width / 2,
    cy: topGap + availH / 2,
    topGap,
    innerUnits: INNER_UNITS,
    valid: width > 0 && height > 0 && token >= MIN_TOKEN,
  };
}

export function ringRadius(layout: DesenLayout, ring: number): number {
  return layout.token * (layout.innerUnits + ring);
}

/** Dokunulan noktanın halkası (token yarıçapı toleransı) veya null. */
export function ringAt(
  layout: DesenLayout,
  px: number,
  py: number,
  rings: number,
): number | null {
  const d = Math.hypot(px - layout.cx, py - layout.cy);
  for (let i = 0; i < rings; i++) {
    if (Math.abs(d - ringRadius(layout, i)) <= layout.token * 0.55) return i;
  }
  return null;
}

/** Merkeze göre açı (rad) — sürükleme yönü. */
export function angleAt(layout: DesenLayout, px: number, py: number): number {
  return Math.atan2(py - layout.cy, px - layout.cx);
}
