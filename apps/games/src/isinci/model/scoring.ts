/** scoring — YolGezer bölüm puanı (başlangıç değeri, tune edilir). SAF. */

/** Az hamle + az kırık düğüm = yüksek puan; taban 100. */
export function levelScore(moves: number, broken: number, size: number): number {
  return Math.max(100, size * size * 20 - moves * 10 - broken * 40);
}
