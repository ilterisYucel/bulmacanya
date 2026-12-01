/**
 * Paylaşılan kelime listesi değişmezleri (içerik kalite kapısı).
 *
 * Genişletme partileri bu testleri kırmadan eklenir; tier–uzunluk eşleşmesi
 * oyunların (HarfGüder/Ezberci) kademe filtreleriyle uyumludur.
 */
import { describe, expect, test } from "bun:test";
import {
  ALPHABETS,
  EN_ALPHABET,
  EN_WORDS,
  RU_ALPHABET,
  RU_WORDS,
  TR_ALPHABET,
  WORD_LIST,
  WORD_LISTS,
} from "@bulmacanya/shared";

const ALPHABET = new Set<string>([...TR_ALPHABET]);
const MIN_BY_LENGTH: Record<number, number> = { 3: 10, 4: 60, 5: 150, 6: 50, 7: 10, 8: 5 };

describe("WORD_LIST — içerik değişmezleri", () => {
  test("karakter seti: yalnız TR_ALPHABET, 3–8 harf", () => {
    for (const entry of WORD_LIST) {
      expect(entry.word.length).toBeGreaterThanOrEqual(3);
      expect(entry.word.length).toBeLessThanOrEqual(8);
      for (const ch of entry.word) expect(ALPHABET.has(ch)).toBe(true);
    }
  });

  test("çift kayıt yok", () => {
    const seen = new Set<string>();
    for (const entry of WORD_LIST) {
      expect(seen.has(entry.word)).toBe(false);
      seen.add(entry.word);
    }
  });

  test("tier–uzunluk tutarlı: kolay 3–4, orta 5, zor 5–8", () => {
    for (const entry of WORD_LIST) {
      const len = entry.word.length;
      if (entry.tier === "kolay") expect(len <= 4).toBe(true);
      else if (entry.tier === "orta") expect(len).toBe(5);
      else expect(len >= 5).toBe(true);
    }
  });

  test("kategori (varsa) boş değil", () => {
    for (const entry of WORD_LIST) {
      if (entry.category !== undefined) expect(entry.category.length).toBeGreaterThan(0);
    }
  });

  test("uzunluk başına asgari kelime sayısı", () => {
    for (const [len, min] of Object.entries(MIN_BY_LENGTH)) {
      const count = WORD_LIST.filter((e) => e.word.length === Number(len)).length;
      expect(count).toBeGreaterThanOrEqual(min);
    }
  });
});

describe("çok dilli sözlük — EN/RU değişmezleri", () => {
  test("alfabeler: TR 29, EN 26, RU 33 (Ё ayrı)", () => {
    expect(TR_ALPHABET).toHaveLength(29);
    expect(EN_ALPHABET).toHaveLength(26);
    expect(RU_ALPHABET).toHaveLength(33);
    expect(RU_ALPHABET).toContain("Ё");
    expect(WORD_LISTS.tr).toBe(WORD_LIST);
  });

  const checkList = (
    name: string,
    words: readonly { word: string; tier: string; category?: string }[],
    alphabet: readonly string[],
  ) => {
    test(`${name}: karakter/uzunluk/çift kayıt/kategori`, () => {
      const set = new Set(alphabet);
      const seen = new Set<string>();
      for (const entry of words) {
        expect(entry.word.length).toBeGreaterThanOrEqual(3);
        expect(entry.word.length).toBeLessThanOrEqual(8);
        for (const ch of entry.word) expect(set.has(ch)).toBe(true);
        expect(seen.has(entry.word)).toBe(false);
        seen.add(entry.word);
        if (entry.category !== undefined) expect(entry.category.length).toBeGreaterThan(0);
      }
    });
  };

  checkList("EN_WORDS", EN_WORDS, EN_ALPHABET);
  checkList("RU_WORDS", RU_WORDS, RU_ALPHABET);

  test("her uzunlukta asgari kelime (EN/RU)", () => {
    for (const list of [EN_WORDS, RU_WORDS]) {
      for (const len of [3, 4, 5, 6]) {
        expect(list.filter((e) => e.word.length === len).length).toBeGreaterThanOrEqual(10);
      }
    }
  });

  test("ALPHABETS dil anahtarları", () => {
    expect(Object.keys(ALPHABETS)).toEqual(["tr", "en", "ru"]);
  });
});
