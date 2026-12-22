/**
 * economy — tek gelir/ödül kaynağı (FAZ-ODEME-ENTEGRASYONU K1/K9/K10/K14).
 *
 * - Bölüm bitirme ödülü kademeye göre (K9): kolay 2 bölümde 1 · orta 1'de 1 ·
 *   zor/uzman 1'de 2 coin. Modüller coin yaymaz; shell bu tablodan krediler.
 * - Ödüllü reklam (K10): 1 izleme = 1 coin, günlük tavan 8.
 * - Günlük ücretsiz ipucu (K14): abonelik kalktı — herkese 2.
 * - Coin paketleri (K1): 20/100/500/1000 coin = 10/40/150/250 TL (başlangıç).
 */

export type EconomyTier = "kolay" | "orta" | "zor" | "uzman";

export interface TierCoinRule {
  /** Kaç bölümde bir ödül verilir. */
  every: number;
  /** Ödül miktarı (coin). */
  coins: number;
}

export const LEVEL_COIN_REWARD: Record<EconomyTier, TierCoinRule> = {
  kolay: { every: 2, coins: 1 },
  orta: { every: 1, coins: 1 },
  zor: { every: 1, coins: 2 },
  uzman: { every: 1, coins: 2 },
};

/**
 * Bölüm bitirme coin ödülü.
 * @param tier kademe adı (`kolay`/`orta`/`zor`/`uzman`)
 * @param completedLevelNo Tamamlanan bölüm sayısı (1 tabanlı; payload.levelNo)
 */
export function levelCoinReward(tier: string, completedLevelNo: number): number {
  const rule = LEVEL_COIN_REWARD[tier as EconomyTier];
  if (!rule || !Number.isFinite(completedLevelNo) || completedLevelNo <= 0) {
    return 0;
  }
  return completedLevelNo % rule.every === 0 ? rule.coins : 0;
}

/** Shapetris günlük puzzle büyük ödülü (K9 istisnası — tek seferlik mod). */
export const DAILY_COIN_REWARD = 5;

/** Ödüllü reklam: izleme başına coin (K10). */
export const AD_COIN_REWARD = 1;
/** Günlük ödüllü reklam tavanı (K10 / README §7.5). */
export const AD_DAILY_CAP = 8;
/** Günlük ücretsiz ipucu (K14 — herkese). */
export const DAILY_FREE_HINTS = 2;

export interface CoinPack {
  id: string;
  coins: number;
  priceTry: number;
}

/** Coin paketleri — fiyatlar "başlangıç" (K1; Play fiyat kademesiyle uyumlu). */
export const COIN_PACKS: readonly CoinPack[] = [
  { id: "coins-20", coins: 20, priceTry: 10 },
  { id: "coins-100", coins: 100, priceTry: 40 },
  { id: "coins-500", coins: 500, priceTry: 150 },
  { id: "coins-1000", coins: 1000, priceTry: 250 },
];
