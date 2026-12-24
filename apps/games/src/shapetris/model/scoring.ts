/**
 * scoring — Shapetris skor formülü (UC-5, K15 + K36). SAF.
 *
 * Bölüm skoru = max(1, 10 − ipucu kullanımı) + süre bonusu (kampanya/günlük).
 * Süre bonusu: `par` referans süreye göre hızlı çözüm ödülü — hızlı çözen çok,
 * yavaş çözen az (0 taban) puan alır. Sonsuz modda süre bonusu yok (geri sayım).
 */

/** Bölüm skoru: max(1, 10 − ipucu kullanımı). */
export function levelScore(hintsUsed: number): number {
  return Math.max(1, 10 - hintsUsed);
}

/** Açık sayaçlı modlarda (kampanya/günlük) süre bonusu — 0 taban. */
export function timeBonus(elapsedSeconds: number, parSeconds: number): number {
  return Math.max(0, Math.round((parSeconds - elapsedSeconds) / 10));
}

/** Toplam skor birikimi. */
export function addScore(total: number, gained: number): number {
  return total + gained;
}
