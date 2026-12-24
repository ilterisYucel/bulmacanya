/**
 * Bölüm süresi tablosu (sn) — K24: bölüm ilerlemesi + seçilen kademe.
 * K36: Kampanya/günlükte geri sayım DEĞİL "par süre" (süre bonusu referansı);
 * geri sayım + süre kaybı yalnız Sonsuz modda.
 */
export const BASE_LEVEL_SECONDS = 120;
export const LEVEL_STEP_SECONDS = 10;
export const MIN_LEVEL_SECONDS = 30;

/** `levelNo` 10'da bir, `difficulty` 0/1/2 başına 10 sn kısalır; alt sınır 30. */
export function levelSeconds(levelNo: number, difficulty: 0 | 1 | 2): number {
  return Math.max(
    MIN_LEVEL_SECONDS,
    BASE_LEVEL_SECONDS -
      Math.floor(levelNo / 10) * LEVEL_STEP_SECONDS -
      Math.min(2, Math.max(0, Math.floor(difficulty))) * 10,
  );
}
