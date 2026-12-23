/** Denktaş skor/yıldız hesabı (SPEC K17/K18/K19). */

/** Her geçerli hamle (çökertme / operatör çevirme / besleme) puanı. */
export const MERGE_GAIN = 10;

/** Tıklama bütçeli modlar: par → 3★, par+1 → 2★, par+2 → 1★. */
export function starsForClicks(clicks: number, par: number): number {
  if (clicks <= par) return 3;
  if (clicks === par + 1) return 2;
  return 1;
}

/** Zafer bonusu: kalan tık × 5. */
export function clickBonus(clicks: number, clickLimit: number): number {
  return Math.max(0, clickLimit - clicks) * 5;
}

/** Aç Taş: yıldız kalan açlığa göre, bonus açlık ÷ 5. */
export function acTasStars(hunger: number): number {
  if (hunger >= 75) return 3;
  if (hunger >= 50) return 2;
  return 1;
}

export function acTasBonus(hunger: number): number {
  return Math.floor(hunger / 5);
}
