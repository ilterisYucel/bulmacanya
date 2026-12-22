/** Ekonomi tek kaynak sözleşmesi — FAZ-ODEME-ENTEGRASYONU K1/K9/K10/K14. */
import { describe, expect, test } from "bun:test";
import {
  AD_COIN_REWARD,
  AD_DAILY_CAP,
  COIN_PACKS,
  DAILY_COIN_REWARD,
  DAILY_FREE_HINTS,
  levelCoinReward,
} from "@bulmacanya/shared";

describe("levelCoinReward — kademe tablosu (K9)", () => {
  test("kolay: her 2 bölümde 1 coin", () => {
    expect(levelCoinReward("kolay", 1)).toBe(0);
    expect(levelCoinReward("kolay", 2)).toBe(1);
    expect(levelCoinReward("kolay", 3)).toBe(0);
    expect(levelCoinReward("kolay", 4)).toBe(1);
  });

  test("orta 1/1 · zor 2/1 · uzman 2/1", () => {
    expect(levelCoinReward("orta", 1)).toBe(1);
    expect(levelCoinReward("zor", 1)).toBe(2);
    expect(levelCoinReward("uzman", 3)).toBe(2);
  });

  test("bilinmeyen kademe / geçersiz sayı → 0", () => {
    expect(levelCoinReward("yok", 2)).toBe(0);
    expect(levelCoinReward("kolay", 0)).toBe(0);
    expect(levelCoinReward("kolay", Number.NaN)).toBe(0);
  });
});

describe("ekonomi sabitleri", () => {
  test("reklam: 1 izleme = 1 coin, günlük tavan 8", () => {
    expect(AD_COIN_REWARD).toBe(1);
    expect(AD_DAILY_CAP).toBe(8);
    expect(DAILY_COIN_REWARD).toBe(5);
    expect(DAILY_FREE_HINTS).toBe(2);
  });

  test("coin paketleri: 20/100/500/1000 → 10/40/150/250 TL; ipucu başına azalan", () => {
    expect(COIN_PACKS.map((p) => [p.coins, p.priceTry])).toEqual([
      [20, 10],
      [100, 40],
      [500, 150],
      [1000, 250],
    ]);
    const perCoin = COIN_PACKS.map((p) => p.priceTry / p.coins);
    for (let i = 1; i < perCoin.length; i++) {
      expect(perCoin[i]!).toBeLessThanOrEqual(perCoin[i - 1]!);
    }
    expect(perCoin[0]).toBe(0.5); // "tanesi 50 kuruştan başlar"
  });
});
