import { describe, expect, test } from "bun:test";
import { acTasBonus, acTasStars, clickBonus, MERGE_GAIN, starsForClicks } from "./scoring";

describe("Denktaş — skor/yıldız (K17–K19)", () => {
  test("tıklama yıldızı: par → 3, par+1 → 2, par+2 → 1", () => {
    expect(starsForClicks(3, 3)).toBe(3);
    expect(starsForClicks(4, 3)).toBe(2);
    expect(starsForClicks(5, 3)).toBe(1);
    expect(starsForClicks(2, 3)).toBe(3);
  });

  test("tıklama bonusu: kalan tık × 5", () => {
    expect(clickBonus(3, 5)).toBe(10);
    expect(clickBonus(5, 5)).toBe(0);
    expect(clickBonus(4, 5)).toBe(5);
    expect(MERGE_GAIN).toBe(10);
  });

  test("Aç Taş: yıldız/bonus kalan açlığa göre", () => {
    expect(acTasStars(100)).toBe(3);
    expect(acTasStars(75)).toBe(3);
    expect(acTasStars(50)).toBe(2);
    expect(acTasStars(25)).toBe(1);
    expect(acTasBonus(100)).toBe(20);
    expect(acTasBonus(75)).toBe(15);
  });
});
