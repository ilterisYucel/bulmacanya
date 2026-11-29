/** scoring — Çilingir bölüm puanı (başlangıç değeri, tune edilir). SAF. */

/** Az hamle + bonus kelime = yüksek puan; taban 100. */
export function levelScore(length: number, moves: number, bonuses: number): number {
  return Math.max(100, length * 120 - moves * 5 + bonuses * 30);
}
