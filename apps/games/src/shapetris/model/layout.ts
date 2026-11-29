/**
 * layout — Shapetris responsive yerleşim hesabı (UC-7, K12, S14). SAF.
 *
 * 2026-11-28 (S14 revizyonu): telefon kolonu (≤480px) kaldırıldı — oyun tam
 * canvas alanına çizilir. `calculateLayout`:
 * - PORTRE (width < height): eski p matematiği aynen korunur (B8):
 *   step = min(kısaKenar / 12, 0.85 · uzunKenar / coef); coef = oran ≤ 3/2 ? 18 : 12
 * - PEYZAJ/KARE (width ≥ height): S17 — banner (reklam/başlık bandı) kalktı;
 *   tahta ekranın tepesine sabitlenir (TOP_ANCHOR) ve dikey bütçe genişletilir:
 *   12·step + TOP_ANCHOR + 3·step (tepsi üstü) + TRAY_GAP ≤ height
 * - tahta yatayda ortalanır (indent).
 *
 * Edge cases:
 * - `valid = false` — sıfır/negatif boyut veya step < 8px (oynanamaz — SC-3).
 * - `snapPiece`/`ghostAnchorPos` eski onDragEnd matematiğidir (kare token + çapa,
 *   round-trip test pimli).
 */

import { PIECE_ORIGINS } from "./pieces";

export interface Viewport {
  width: number;
  height: number;
}

export interface LayoutMetrics {
  /** Hücre kenarı (px). */
  step: number;
  /** Kısa eksende tahta merkezleme payı. */
  indent: number;
  /** Banner (tepsi bandı) kalınlığı. */
  bannerSize: number;
  /** Tahta sol-üst köşesi (px). */
  xStart: number;
  /** Tahta sol-üst köşesi (px). */
  yStart: number;
  /** Başlık (buton) alanı başlangıcı. */
  headerStartX: number;
  headerStartY: number;
  /** Oynanabilir boyut mu (step ≥ 8px). */
  valid: boolean;
}

/** Peyzaj/karede tahtanın üst boşluğu (px) — S17. */
const TOP_ANCHOR = 2;

/** Tahta ile alt tepsi arası minimum boşluk (px) — S17. */
const TRAY_GAP = 12;

export function calculateLayout(v: Viewport): LayoutMetrics {
  const { width, height } = v;
  const ratio = width / height;
  const coef = ratio <= 3 / 2 ? 18 : 12;
  const ref = 0.85 * height;
  const ref1 = width / 12;

  const portrait = width < height;
  // Portre: eski formül (banner payı korunur). Peyzaj/kare: S17 dikey bütçe.
  const portraitStep = Math.min(ref1, ref / coef);
  const landscapeStep = Math.max(0, (height - TOP_ANCHOR - TRAY_GAP) / 15);
  const step = portrait ? portraitStep : Math.min(ref1, landscapeStep);

  const indent = (width - 12 * step) / 2;
  const bannerSize = width * 0.15;
  const xStart = indent;
  const yStart = portrait ? bannerSize + 2.5 * step : TOP_ANCHOR;
  const headerStartX = indent;
  const headerStartY = portrait ? bannerSize + step : TOP_ANCHOR;
  return {
    step,
    indent,
    bannerSize,
    xStart,
    yStart,
    headerStartX,
    headerStartY,
    valid: width > 0 && height > 0 && step >= 8,
  };
}

/**
 * Sürükleme bırakma noktasından tahta hücresine snap (S10: eski onDragEnd).
 * Kare token (2×2 hücre) PIECE_ORIGINS çapasıyla render edilir; bu fonksiyon
 * token'ın yerleşeceği matris hücresini döner — eski game.js matematiği BİREBİR.
 */
export function snapPiece(
  dropX: number,
  dropY: number,
  tileId: number,
  countRotate: number,
  layout: LayoutMetrics,
): { x: number; y: number } {
  const origin = PIECE_ORIGINS[tileId]!;
  const pads = [tileId === 3 ? 0 : 1, 1, tileId === 2 ? 1 : 0, tileId === 3 ? 2 : 1];
  const mod = (n: number) => ((n % 4) + 4) % 4;
  const pad_x = pads[mod(0 - countRotate)]!;
  const pad_y = pads[mod(1 - countRotate)]!;
  const anchors = [
    4 * origin.x - 0.5,
    4 * (1 - origin.y) - 0.5,
    4 * (1 - origin.x) - 0.5,
    4 * origin.y - 0.5,
  ];
  const anchor_x = anchors[mod(countRotate)]!;
  const anchor_y = anchors[mod(3 + countRotate)]!;
  const square_x =
    Math.floor((dropX - (layout.xStart + anchor_x * layout.step)) / layout.step) + pad_x;
  const square_y =
    Math.floor((dropY - (layout.yStart + anchor_y * layout.step)) / layout.step) + pad_y - 1;
  return { x: square_x, y: square_y };
}

/**
 * Ghost önizleme: `snapPiece`'in tersi — hedef hücreye oturacak token'ın
 * çapa noktası (sprite konumu). Özellik: snapPiece(ghostAnchorPos(hücre)) === hücre
 * (round-trip testi ile pimlenir).
 */
export function ghostAnchorPos(
  cell: { x: number; y: number },
  tileId: number,
  countRotate: number,
  layout: LayoutMetrics,
): { x: number; y: number } {
  const origin = PIECE_ORIGINS[tileId]!;
  const pads = [tileId === 3 ? 0 : 1, 1, tileId === 2 ? 1 : 0, tileId === 3 ? 2 : 1];
  const mod = (n: number) => ((n % 4) + 4) % 4;
  const pad_x = pads[mod(0 - countRotate)]!;
  const pad_y = pads[mod(1 - countRotate)]!;
  const anchors = [
    4 * origin.x - 0.5,
    4 * (1 - origin.y) - 0.5,
    4 * (1 - origin.x) - 0.5,
    4 * origin.y - 0.5,
  ];
  const anchor_x = anchors[mod(countRotate)]!;
  const anchor_y = anchors[mod(3 + countRotate)]!;
  const x = layout.xStart + anchor_x * layout.step + (cell.x - pad_x) * layout.step + layout.step / 2;
  const y = layout.yStart + anchor_y * layout.step + (cell.y - pad_y + 1) * layout.step + layout.step / 2;
  return { x, y };
}
