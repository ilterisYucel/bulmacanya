/**
 * Ezberci kelime üretimi sözleşmesi (RED → GREEN).
 *
 * - Her kademe 5 farklı kelime üretir; uzunluk kademe aralığında.
 * - Kelimeler anagram sınıfı 1'dir (tek geçerli sıralama → kilit adil).
 * - Karışık board deterministik ve kelimenin permütasyonu (sıralıyla aynı DEĞİL).
 */
import { describe, expect, test } from "bun:test";
import { EN_ALPHABET, EN_WORDS, RU_ALPHABET, RU_WORDS, WORD_LIST } from "@bulmacanya/shared";
import {
  TIER_RULES,
  WORDS_PER_LEVEL,
  anagramKey,
  mulberry32,
  pickLevelWords,
  scramble,
  type EzberTier,
} from "./words";

const TIERS: EzberTier[] = ["kolay", "orta", "zor"];

function anagramClassSize(word: string): number {
  const key = anagramKey(word);
  return WORD_LIST.filter((e) => anagramKey(e.word) === key).length;
}

describe("Ezberci kelime üretimi — AK-1.1", () => {
  for (const tier of TIERS) {
    test(`${tier}: 1000 seed geçerli 5 kelime`, () => {
      const rule = TIER_RULES[tier];
      for (let seed = 1; seed <= 1000; seed++) {
        const words = pickLevelWords(tier, mulberry32(seed));
        expect(words).toHaveLength(WORDS_PER_LEVEL);
        expect(new Set(words).size).toBe(WORDS_PER_LEVEL);
        for (const word of words) {
          expect(word.length).toBeGreaterThanOrEqual(rule.minLen);
          expect(word.length).toBeLessThanOrEqual(rule.maxLen);
          expect(anagramClassSize(word)).toBe(1);
          for (const ch of word) expect(ch).toBe(ch.toUpperCase());
        }
      }
    });
  }

  test("aynı seed aynı kelimeleri üretir", () => {
    const a = pickLevelWords("orta", mulberry32(42));
    const b = pickLevelWords("orta", mulberry32(42));
    expect(a).toEqual(b);
  });
});

describe("karıştırma — AK-1.1", () => {
  test("deterministik permütasyon, orijinalden farklı", () => {
    for (const word of ["KEDİ", "MASAL", "KİRPİK"]) {
      const a = scramble(word, mulberry32(7));
      const b = scramble(word, mulberry32(7));
      expect(a).toEqual(b);
      expect([...a].sort()).toEqual([...word].sort());
      expect(a.join("")).not.toBe(word);
    }
  });

  test("tek harfli kelime olduğu gibi döner", () => {
    expect(scramble("A", mulberry32(1))).toEqual(["A"]);
  });
});

describe("dil parametresi — AK-1.1", () => {
  test("EN: seçilen kelimeler EN sözlüğünde ve A-Z", () => {
    const enSet = new Set(EN_WORDS.map((e) => e.word));
    const alpha = new Set<string>(EN_ALPHABET);
    for (const tier of TIERS) {
      const words = pickLevelWords(tier, mulberry32(7), "en");
      expect(words).toHaveLength(WORDS_PER_LEVEL);
      for (const w of words) {
        expect(enSet.has(w)).toBe(true);
        for (const ch of w) expect(alpha.has(ch)).toBe(true);
      }
    }
  });

  test("RU: seçilen kelimeler RU sözlüğünde ve Kiril (Ё dahil)", () => {
    const ruSet = new Set(RU_WORDS.map((e) => e.word));
    const alpha = new Set<string>(RU_ALPHABET);
    for (const tier of TIERS) {
      const words = pickLevelWords(tier, mulberry32(9), "ru");
      expect(words).toHaveLength(WORDS_PER_LEVEL);
      for (const w of words) {
        expect(ruSet.has(w)).toBe(true);
        for (const ch of w) expect(alpha.has(ch)).toBe(true);
      }
    }
  });
});
