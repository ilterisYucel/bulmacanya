/**
 * layout — YolGezer responsive yerleşim (SPEC §4). SAF (purity).
 *
 * Orijinal MVLM `paintPrep` formülünün birebir portu: 2:1 izometrik elmas ızgara.
 * Edge case: sıfır/negatif viewport veya `step < 8` → `valid=false` (oynanamaz).
 */

export interface Viewport {
  width: number;
  height: number;
}

export interface IsinciLayout {
  step: number;
  xPad: number;
  yPad: number;
  nodeWidth: number;
  nodeHeight: number;
  border: number;
  fontSize: number;
  valid: boolean;
}

export const MIN_STEP = 8;

export function calculateLayout(viewport: Viewport, size: number): IsinciLayout {
  const { width, height } = viewport;
  const span = size + size + 2; // 2N+2
  const step = Math.min(width / (span * 2), height / span);
  const xPad = (width - span * 2 * step) / 2;
  const yPad = (height - span * step) / 2;
  return {
    step,
    xPad,
    yPad,
    nodeWidth: 4 * step,
    nodeHeight: 2 * step,
    border: step / 10,
    fontSize: Math.max(8, step * 1.2),
    valid: width > 0 && height > 0 && step >= MIN_STEP,
  };
}

/** Düğüm (i,j) kutusunun sol-üst köşesi (elmas bounding box). */
export function nodePos(
  layout: IsinciLayout,
  size: number,
  i: number,
  j: number,
): { x: number; y: number } {
  return {
    x: layout.xPad + (2.1 + 2 * i + 2 * j) * layout.step,
    y: layout.yPad + (1.1 + i + size - j) * layout.step,
  };
}

/** Düğüm merkezi (hit-test + etiket). */
export function nodeCenter(
  layout: IsinciLayout,
  size: number,
  i: number,
  j: number,
): { x: number; y: number } {
  const p = nodePos(layout, size, i, j);
  return { x: p.x + 2 * layout.step, y: p.y + layout.step };
}

/** Sütun (i) eksen etiketi — alt-sol kenar (orijinal). */
export function axisIPos(
  layout: IsinciLayout,
  size: number,
  i: number,
): { x: number; y: number } {
  return {
    x: layout.xPad + (2.3 + 2 * i) * layout.step,
    y: layout.yPad + (3.4 + i + size) * layout.step,
  };
}

/** Satır (j) eksen etiketi — üst-sol kenar (orijinal). */
export function axisJPos(
  layout: IsinciLayout,
  size: number,
  j: number,
): { x: number; y: number } {
  return {
    x: layout.xPad + (2.1 + 2 * j) * layout.step,
    y: layout.yPad + (1.1 + size - j) * layout.step,
  };
}

/** Elmas içi nokta testi (kenar payı `border`). */
export function hitNode(
  layout: IsinciLayout,
  size: number,
  px: number,
  py: number,
): { x: number; y: number } | null {
  const halfW = 2 * layout.step - layout.border;
  const halfH = layout.step - layout.border;
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      const c = nodeCenter(layout, size, i, j);
      if (Math.abs(px - c.x) / halfW + Math.abs(py - c.y) / halfH <= 1) {
        return { x: i, y: j };
      }
    }
  }
  return null;
}
