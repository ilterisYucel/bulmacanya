/** scoring — Ezberci bölüm puanı (başlangıç değeri, tune edilir). SAF. */

/** Kelime puanı: az açma = yüksek; ≤2 açma +30, ≤3 açma +10; taban 20. */
export function wordScore(opens: number): number {
  const bonus = opens <= 2 ? 30 : opens <= 3 ? 10 : 0;
  return Math.max(20, 100 - 10 * opens + bonus);
}

/** Fırtına modunda kilitlenen kelime başına sabit puan. */
export const FIRTINA_WORD_SCORE = 50;
