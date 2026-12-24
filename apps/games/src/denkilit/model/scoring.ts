/** Denkilit bölüm puanı (SPEC K6; başlangıç değeri, tune edilir). SAF. */

/** Az hamle = yüksek puan; taban 100. `readers` = kısıt (pencere/ışın) sayısı. */
export function levelScore(rings: number, readers: number, moves: number): number {
  return Math.max(100, rings * readers * 80 - moves * 5);
}
