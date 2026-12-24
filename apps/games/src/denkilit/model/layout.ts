/**
 * layout — Denkilit responsive kadran yerleşimi (SAF, K28).
 *
 * Bant-tabanlı: sayı bandı 1.0 token, `cark` operatör bandı 0.55 token;
 * halka merkezleri bant genişliklerinden kümülatif hesaplanır (`centers`).
 * İç halka yarıçapı `innerUnits(mode)·token` (denklem/cark 1.0; isin 1.28).
 * Üstte HUD, altta kontroller için boşluk ayrılır. `token < 18px` → oynanamaz.
 */
import { bandWidth, outerUnitsFor, ringCenterUnits } from "./tiers";
import type { DenkMode } from "./types";

export interface Viewport {
  width: number;
  height: number;
}

export interface DenkLayout {
  token: number;
  cx: number;
  cy: number;
  /** Üstte HUD/okuyucu panelleri için ayrılan boşluk (px). */
  topGap: number;
  /** Altta kontroller (halka çipleri + butonlar) için ayrılan boşluk (px). */
  bottomGap: number;
  /** Halka merkezleri — token cinsinden. */
  centers: number[];
  /** Halka bant genişlikleri — token cinsinden. */
  widths: number[];
  valid: boolean;
}

export const MIN_TOKEN = 18;
const BOTTOM_GAP = 64;

export function calculateLayout(
  viewport: Viewport,
  mode: DenkMode,
  rings: number,
): DenkLayout {
  const { width, height } = viewport;
  const centers = Array.from({ length: rings }, (_, r) => ringCenterUnits(mode, r));
  const widths = Array.from({ length: rings }, (_, r) => bandWidth(mode, r));
  const topGap = Math.min(
    Math.max(96, Math.min(width, height) * 0.18),
    height * 0.3,
  );
  const availH = Math.max(1, height - topGap - BOTTOM_GAP);
  const token = Math.min(width, availH) / (2 * outerUnitsFor(mode, rings));
  return {
    token,
    cx: width / 2,
    cy: topGap + availH / 2,
    topGap,
    bottomGap: BOTTOM_GAP,
    centers,
    widths,
    valid: width > 0 && height > 0 && token >= MIN_TOKEN,
  };
}

export function ringRadius(layout: DenkLayout, ring: number): number {
  return layout.token * (layout.centers[ring] ?? ringCenterUnits("denklem", 0));
}

/** Dokunulan noktanın halkası (kendi bant aralığında) veya null. */
export function ringAt(
  layout: DenkLayout,
  px: number,
  py: number,
  rings: number,
): number | null {
  const d = Math.hypot(px - layout.cx, py - layout.cy);
  for (let i = 0; i < rings; i++) {
    const r = ringRadius(layout, i);
    const half = layout.token * (layout.widths[i] ?? 1) * 0.5;
    if (Math.abs(d - r) <= half) return i;
  }
  return null;
}

/** Merkeze göre açı (rad) — sürükleme yönü. */
export function angleAt(layout: DenkLayout, px: number, py: number): number {
  return Math.atan2(py - layout.cy, px - layout.cx);
}

/** Çip çapı (px): token ve yuva aralığı sınırında; sayı 0.85, cark op 0.6 token. */
export function chipSize(
  mode: DenkMode,
  slots: number,
  ring: number,
  token: number,
): number {
  const centerUnits = ringCenterUnits(mode, ring);
  const spacing = (2 * Math.PI * centerUnits * token) / slots;
  const base = mode === "cark" && ring % 2 === 1 ? 0.6 : 0.85;
  return Math.min(token * base, spacing * 0.85);
}
