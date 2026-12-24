/** DenklemKurdu skor/yıldız hesabı (SPEC K8). */

/** Her doğru hamle puanı (harf açma / işaret çevirme). */
export const MERGE_GAIN = 10;

/** Kelime Avı: kelime tamamlanınca bonus. */
export const WORD_BONUS = 20;

/** Tıklama bütçeli modlar: par → 3★, par+1 → 2★, par+2+ → 1★. */
export function starsForClicks(clicks: number, par: number): number {
  if (clicks <= par) return 3;
  if (clicks === par + 1) return 2;
  return 1;
}

/** Zafer bonusu: kalan tık × 5. */
export function clickBonus(clicks: number, clickLimit: number): number {
  return Math.max(0, clickLimit - clicks) * 5;
}

/** Kelime Avı: kalan yanlış hakkı 3/2/1 → 3★/2★/1★. */
export function starsForWrongs(wrongsLeft: number): number {
  if (wrongsLeft >= 3) return 3;
  if (wrongsLeft === 2) return 2;
  return 1;
}
