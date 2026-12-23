/**
 * layout — Denktaş step hesabı (SPEC K25, TetroVizyon deseni): SAF.
 *
 * Konteyner ölçüsünden ızgara taş kenarı `step`'i hesaplar; CSS'te sabit piksel
 * yoktur. Kırık Tablet'te hedefler tek yöndedir (K26): bir yatay (sol ya da
 * sağ) + bir dikey (üst ya da alt) guter, step'e oranlı büyür.
 * `valid=false` → oynanamaz (step < TAS_MIN_STEP).
 */
export interface TasLayoutInput {
  width: number;
  height: number;
  cols: number;
  rows: number;
  /** Kenar hedef guteri var mı (Kırık Tablet: tek yatay + tek dikey yan). */
  gutters?: boolean;
  /** Taş üst sınırı (px). */
  maxStep?: number;
}

export interface TasLayout {
  step: number;
  gap: number;
  pad: number;
  gutter: number;
  valid: boolean;
}

/** En küçük oynanabilir taş (px) — altında ızgara çizilmez. */
export const TAS_MIN_STEP = 28;
const MAX_STEP = 112;
const GAP = 4;
const PAD = 8;
const GUTTER_RATIO = 0.62;
const MIN_GUTTER = 22;

export function calculateTasLayout(input: TasLayoutInput): TasLayout {
  const { width, height, cols, rows, gutters = false, maxStep = MAX_STEP } = input;
  if (!(width > 0) || !(height > 0) || cols < 1 || rows < 1) {
    return { step: 0, gap: GAP, pad: PAD, gutter: 0, valid: false };
  }
  if (!gutters) {
    const stepW = (width - 2 * PAD - (cols - 1) * GAP) / cols;
    const stepH = (height - 2 * PAD - (rows - 1) * GAP) / rows;
    const step = Math.max(0, Math.floor(Math.min(stepW, stepH, maxStep)));
    return { step, gap: GAP, pad: PAD, gutter: 0, valid: step >= TAS_MIN_STEP };
  }
  // Guter step'e oranlıdır (min MIN_GUTTER) — sabit noktaya birkaç adımda yakınsar.
  // Izgara: cols taş + 1 guter (yatayda cols boşluk), rows taş + 1 guter (dikeyde rows boşluk).
  let s = Math.min(
    maxStep,
    (width - 2 * PAD - cols * GAP) / (cols + GUTTER_RATIO),
    (height - 2 * PAD - rows * GAP) / (rows + GUTTER_RATIO),
  );
  let gutter = MIN_GUTTER;
  for (let i = 0; i < 4; i++) {
    gutter = Math.max(MIN_GUTTER, Math.round(s * GUTTER_RATIO));
    s = Math.min(
      maxStep,
      (width - 2 * PAD - cols * GAP - gutter) / cols,
      (height - 2 * PAD - rows * GAP - gutter) / rows,
    );
  }
  const step = Math.max(0, Math.floor(s));
  return { step, gap: GAP, pad: PAD, gutter, valid: step >= TAS_MIN_STEP };
}
