/**
 * layout — SözKilit responsive halka yerleşimi (SAF).
 *
 * Token çapı = iç içe halkaların kullanılabilir en küçük boyutudur:
 * - harf aralığı `0.95·token`; iç halka yarıçapı `1.00·token` (6 harf);
 * - halkalar arası boşluk = token; dış yarıçap = r0 + (L−1)·token.
 * `token < 18px` → oynanamaz.
 */

export interface Viewport {
  width: number;
  height: number;
}

export interface CilingirLayout {
  token: number;
  font: number;
  cx: number;
  cy: number;
  /** Üstte hedef şeridi + açı belirteci için ayrılan boşluk (px). */
  topGap: number;
  /** İç halka yarıçapı / token (K'ya bağlı). */
  innerUnits: number;
  valid: boolean;
}

export const MIN_TOKEN = 18;

export function calculateLayout(viewport: Viewport, length: number): CilingirLayout {
  const { width, height } = viewport;
  // rings.ts#INNER_UNITS ile aynı: iç halka yarıçapı 1.00 token (6 harf).
  const innerUnits = 1.0;
  const denom = 2 * (innerUnits + length - 0.5);
  // Üst bant: hedef şeridi + açı belirteci halkaya değmeden sığsın.
  const topGap = Math.min(
    Math.max(64, Math.min(width, height) * 0.14),
    height * 0.26,
  );
  const availH = Math.max(1, height - topGap);

  // Pencere şeridi bindirme (overlay) — halkaları küçültmeyiz.
  const token = Math.min(width, availH) / denom;
  return {
    token,
    font: Math.max(8, token * 0.55),
    cx: width / 2,
    cy: topGap + availH / 2,
    topGap,
    innerUnits,
    valid: width > 0 && height > 0 && token >= MIN_TOKEN,
  };
}

export function ringRadius(layout: CilingirLayout, ring: number): number {
  return layout.token * (layout.innerUnits + ring);
}

/** Halka `ring` üzerindeki `slot` harfinin ekran konumu (pencere = 12 yönü). */
export function letterPos(
  layout: CilingirLayout,
  ring: number,
  slot: number,
  rotation: number,
  slots: number,
): { x: number; y: number } {
  const angle = ((slot - rotation) / slots) * Math.PI * 2 - Math.PI / 2;
  const r = ringRadius(layout, ring);
  return {
    x: layout.cx + Math.cos(angle) * r,
    y: layout.cy + Math.sin(angle) * r,
  };
}

/** Dokunulan noktanın halkası (token yarıçapı toleransı) veya null. */
export function ringAt(
  layout: CilingirLayout,
  px: number,
  py: number,
  length: number,
): number | null {
  const d = Math.hypot(px - layout.cx, py - layout.cy);
  for (let i = 0; i < length; i++) {
    if (Math.abs(d - ringRadius(layout, i)) <= layout.token * 0.55) return i;
  }
  return null;
}

/** Merkeze göre açı (rad) — sürükleme yönü. */
export function angleAt(layout: CilingirLayout, px: number, py: number): number {
  return Math.atan2(py - layout.cy, px - layout.cx);
}
