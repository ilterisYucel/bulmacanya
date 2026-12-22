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
  CANDIDATE_COUNT,
  TIER_RULES,
  WORDS_PER_LEVEL,
  anagramKey,
  mulberry32,
  openBudget,
  pickCandidates,
  pickCandidatesFrom,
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

describe("açma bütçesi — K6/K12", () => {
  test("tavan = L − k (kolay 1, orta/zor 2) ve her zaman L'den küçük", () => {
    expect(openBudget("kolay", 4)).toBe(3);
    expect(openBudget("kolay", 5)).toBe(4);
    expect(openBudget("orta", 5)).toBe(3);
    expect(openBudget("orta", 6)).toBe(4);
    expect(openBudget("zor", 6)).toBe(4);
    expect(openBudget("zor", 8)).toBe(6);
    for (const tier of TIERS) {
      const rule = TIER_RULES[tier];
      for (let len = rule.minLen; len <= rule.maxLen; len++) {
        expect(openBudget(tier, len)).toBeLessThan(len);
      }
    }
  });
});

describe("aday üretimi — AK-1.1 / K7 / K14", () => {
  for (const tier of TIERS) {
    test(`${tier}: 100 seed — 4 aday, aynı uzunluk, çeldiriciler ortak harfli`, () => {
      for (let seed = 1; seed <= 100; seed++) {
        const words = pickLevelWords(tier, mulberry32(seed), "tr");
        for (const target of words) {
          const cands = pickCandidates(target, tier, mulberry32(seed), "tr");
          expect(cands).toHaveLength(CANDIDATE_COUNT);
          expect(new Set(cands).size).toBe(CANDIDATE_COUNT);
          expect(cands).toContain(target);
          for (const c of cands) expect(c.length).toBe(target.length);
          const targetLetters = new Set([...target]);
          for (const c of cands) {
            if (c === target) continue;
            expect([...c].some((ch) => targetLetters.has(ch))).toBe(true);
          }
        }
      }
    });
  }

  test("deterministik: aynı seed aynı aday listesi", () => {
    const a = pickCandidates("KEDİ", "kolay", mulberry32(7));
    const b = pickCandidates("KEDİ", "kolay", mulberry32(7));
    expect(a).toEqual(b);
  });

  test("fallback: ortak harf yetmezse aynı uzunluk havuzundan tamamlanır", () => {
    const pool = ["EFGH", "EFGI", "EFGJ", "EFGK"];
    const cands = pickCandidatesFrom("ABCD", pool, mulberry32(3));
    expect(cands).toHaveLength(4);
    expect(cands).toContain("ABCD");
    for (const c of cands) expect(c.length).toBe(4);
  });

  test("havuz yetersizse LEVEL_DATA_EMPTY", () => {
    expect(() => pickCandidatesFrom("ABCD", ["EFGH"], mulberry32(1))).toThrow(
      /LEVEL_DATA_EMPTY/,
    );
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
