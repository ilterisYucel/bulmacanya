/**
 * scoring — TetroSlot yıldız/skor hesabı (SPEC K9/K11).
 */

/** Yıldız: moves ≤ par → 3★, ≤ par+2 → 2★, değilse 1★ (DilliDüdük kalıbı). */
export function starsForMoves(moves: number, par: number): number {
  if (moves <= par) return 3;
  if (moves <= par + 2) return 2;
  return 1;
}

/**
 * Skor: max(100, 16 hücre × 15 − hamle × 5). Başlangıç değeri (README §4.4).
 */
export function levelScore(moves: number): number {
  return Math.max(100, 16 * 15 - moves * 5);
}