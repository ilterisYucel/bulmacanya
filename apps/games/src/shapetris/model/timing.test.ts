import { describe, expect, test } from "bun:test";
import { MIN_LEVEL_SECONDS, levelSeconds } from "./timing";

describe("shapetris timing — K24 kademe etkisi", () => {
  test("bölüm 0: Kolay 120 / Orta 110 / Zor 100", () => {
    expect(levelSeconds(0, 0)).toBe(120);
    expect(levelSeconds(0, 1)).toBe(110);
    expect(levelSeconds(0, 2)).toBe(100);
  });

  test("her 10 bölümde 10 sn kısalır + kademe", () => {
    expect(levelSeconds(9, 0)).toBe(120);
    expect(levelSeconds(10, 0)).toBe(110);
    expect(levelSeconds(10, 2)).toBe(90);
    expect(levelSeconds(25, 1)).toBe(90);
  });

  test("alt sınır 30 sn", () => {
    expect(levelSeconds(1000, 2)).toBe(MIN_LEVEL_SECONDS);
    expect(levelSeconds(1000, 0)).toBe(MIN_LEVEL_SECONDS);
  });
});
