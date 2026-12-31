/**
 * scoring — RoboKod yıldız/skor hesabı (SPEC K7).
 */

/** Yıldız: tiles ≤ par → 3★, ≤ par+2 → 2★, değilse 1★ (DilliDüdük kalıbı). */
export function starsForTiles(tiles: number, par: number): number {
  if (tiles <= par) return 3;
  if (tiles <= par + 2) return 2;
  return 1;
}

/**
 * Skor: max(100, 240 − par×5 − tiles×5). Başlangıç değeri (TetroSlot kalıbı).
 */
export function levelScore(tiles: number, par: number): number {
  return Math.max(100, 240 - par * 5 - tiles * 5);
}