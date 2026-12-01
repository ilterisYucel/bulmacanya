/** scoring — DesenÇarkı bölüm puanı (başlangıç değeri, tune edilir). SAF. */

/** Az hamle = yüksek puan; taban 100. */
export function levelScore(rings: number, axes: number, moves: number): number {
  return Math.max(100, rings * axes * 80 - moves * 5);
}
