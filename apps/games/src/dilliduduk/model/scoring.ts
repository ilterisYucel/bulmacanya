/** DilliDüdük skor/yıldız hesabı (SPEC K9). */

export const MOVE_PENALTY = 5;

/** Yıldız: moves ≤ par → 3★, ≤ par+2 → 2★, değilse 1★. */
export function starsForMoves(moves: number, par: number): number {
  if (moves <= par) return 3;
  if (moves <= par + 2) return 2;
  return 1;
}

/** Skor: max(100, çark başına kelime × çark × 15 − hamle × 5). */
export function levelScore(words: number, reels: number, moves: number): number {
  return Math.max(100, words * reels * 15 - moves * MOVE_PENALTY);
}
