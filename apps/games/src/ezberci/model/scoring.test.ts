/** Ezberci skor sözleşmesi — AK-1.4/AK-1.5. */
import { describe, expect, test } from "bun:test";
import {
  FIRTINA_WORD_SCORE,
  WRONG_LOCK_PENALTY,
  wordGain,
  wordScore,
} from "./scoring";

describe("wordScore", () => {
  test("az açma = yüksek skor + çıkarım bonusu", () => {
    expect(wordScore(0)).toBe(130); // 100 + 30
    expect(wordScore(2)).toBe(110); // 100 - 20 + 30
    expect(wordScore(3)).toBe(80); // 100 - 30 + 10
    expect(wordScore(5)).toBe(50);
    expect(wordScore(8)).toBe(20); // 100 - 80 → taban
  });

  test("skor tabanı 20", () => {
    expect(wordScore(100)).toBe(20);
  });

  test("Fırtına kelime puanı sabit", () => {
    expect(FIRTINA_WORD_SCORE).toBe(50);
  });
});

describe("wordGain — yanlış kilit cezası (K4/K13)", () => {
  test("ceza 20; kazanç tabana göre düşer", () => {
    expect(WRONG_LOCK_PENALTY).toBe(20);
    expect(wordGain(wordScore(0), 0)).toBe(130);
    expect(wordGain(wordScore(0), 1)).toBe(110);
    expect(wordGain(wordScore(3), 2)).toBe(40); // 80 - 40
    expect(wordGain(FIRTINA_WORD_SCORE, 1)).toBe(30);
  });

  test("kazanç 0'ın altına düşmez", () => {
    expect(wordGain(20, 5)).toBe(0);
    expect(wordGain(FIRTINA_WORD_SCORE, 9)).toBe(0);
  });
});
