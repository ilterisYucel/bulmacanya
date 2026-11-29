import { describe, expect, test } from "bun:test";
import {
  TIER_RULES,
  categoryOf,
  dictionaryFor,
  generatePuzzle,
  hintRing,
  isSolved,
  mulberry32,
  ringSlots,
  rotate,
  solutionRotations,
  windowWord,
} from "./rings";

describe("Çilingir üretim — tam dolu kadranlar", () => {
  for (const tier of ["kolay", "orta", "zor", "uzman"] as const) {
    test(`${tier}: L∈[${TIER_RULES[tier].min},${TIER_RULES[tier].max}], boşluksuz halka sayıları, çözüm var`, () => {
      for (let seed = 1; seed <= 30; seed++) {
        const p = generatePuzzle(tier, mulberry32(seed));
        expect(p.length).toBeGreaterThanOrEqual(TIER_RULES[tier].min);
        expect(p.length).toBeLessThanOrEqual(TIER_RULES[tier].max);
        expect(p.slots).toHaveLength(p.length);
        expect(p.slots).toEqual(
          Array.from({ length: p.length }, (_, i) => ringSlots(i)),
        );
        expect(p.slots[0]).toBe(6);
        expect(p.rings.every((r, i) => r.length === p.slots[i])).toBe(true);
        expect(p.word).toHaveLength(p.length);
        expect(isSolved(p, p.initial)).toBe(false);
        expect(solutionRotations(p)).toEqual(p.solution);

        for (let i = 0; i < p.length; i++) {
          expect(p.rings[i]![p.solution[i]!]).toBe(p.word[i]!);
        }
        expect(windowWord(p, p.solution)).toBe(p.word);
        expect(isSolved(p, p.solution)).toBe(true);
        expect(p.category).toBe(categoryOf(p.word));
      }
    });
  }

  test("deterministik: aynı seed aynı bulmaca", () => {
    const a = generatePuzzle("orta", mulberry32(42));
    const b = generatePuzzle("orta", mulberry32(42));
    expect(a).toEqual(b);
  });

  test("halka harf sayıları dışa doğru artar (L=6 ve L=8)", () => {
    expect(Array.from({ length: 6 }, (_, i) => ringSlots(i))).toEqual([
      6, 13, 19, 26, 33, 39,
    ]);
    expect(Array.from({ length: 8 }, (_, i) => ringSlots(i))).toEqual([
      6, 13, 19, 26, 33, 39, 46, 52,
    ]);
  });

  test("kademe aralıkları: 3-4 / 4-5 / 5-6 / 7-8", () => {
    expect(TIER_RULES.kolay).toEqual({ min: 3, max: 4 });
    expect(TIER_RULES.orta).toEqual({ min: 4, max: 5 });
    expect(TIER_RULES.zor).toEqual({ min: 5, max: 6 });
    expect(TIER_RULES.uzman).toEqual({ min: 7, max: 8 });
  });
});

describe("Çilingir doğrulama — dönüş + pencere kelimesi", () => {
  test("rotate halka sayısına göre sarar", () => {
    expect(rotate([0, 0], 0, -1, 6)).toEqual([5, 0]);
    expect(rotate([5, 0], 0, 1, 6)).toEqual([0, 0]);
    expect(rotate([0, 11], 1, 1, 12)).toEqual([0, 0]);
    expect(rotate([0, 0], 1, 13, 12)).toEqual([0, 1]);
  });

  test("windowWord içten dışa okur", () => {
    const p = generatePuzzle("kolay", mulberry32(3));
    expect(windowWord(p, p.solution)).toBe(p.word);
    for (let i = 0; i < p.length; i++) {
      expect(windowWord(p, p.solution)[i]).toBe(p.word[i]!);
    }
  });

  test("dictionaryFor 4/5/6 dolu", () => {
    expect(dictionaryFor(4).size).toBeGreaterThan(5);
    expect(dictionaryFor(5).size).toBeGreaterThan(10);
    expect(dictionaryFor(6).size).toBeGreaterThan(10);
  });

  test("hintRing yanlış halkayı verir, çözümde null", () => {
    const p = generatePuzzle("zor", mulberry32(9));
    const ring = hintRing(p, p.initial);
    expect(ring).not.toBeNull();
    expect(p.initial[ring!]).not.toBe(p.solution[ring!]);
    expect(hintRing(p, p.solution)).toBeNull();
  });
});
