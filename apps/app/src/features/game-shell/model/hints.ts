/**
 * hints — coin ile ipucu onayı (READM §7.3.2). Modül maliyet BİLMEZ (K10):
 * oyun `hintHost.grant(type)` çağırır, cüzdan burada düşer.
 *
 * Yetersiz bakiye → false (ipucu verilmez). Günlük ücretsiz kota / ödüllü
 * reklam FAZ-1: aynı host'un içine eklenecek.
 */
import { spendCoins } from "../../../entities/profile";

export interface CoinHintHost<T extends string> {
  grant(hintType: T): Promise<boolean>;
}

/** Fiyat listesi tek kaynaktan gelir (oyunun `HINT_COSTS`'u). */
export function coinHintHost<T extends string>(
  costs: Record<T, number>,
): CoinHintHost<T> {
  return {
    grant: async (hintType) => spendCoins(costs[hintType] ?? 1),
  };
}
