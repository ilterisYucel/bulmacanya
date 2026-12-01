/**
 * words — Ezberci kelime seçimi ve karıştırma (SAF).
 *
 * Kademe profili (SPEC K6): uzunluk aralığı + sis penceresi `m`.
 * Üretim (K7): küratörlü `WORD_LIST` → uzunluk + **anagram sınıfı 1** filtresi →
 * 5 farklı kelime. Anagram tekilliği, oyuncunun harfleri dizdiğinde tek geçerli
 * kelime olmasını garanti eder (kilit adil).
 */
import { wordsFor, type Language } from "@bulmacanya/shared";

export type EzberMode = "sirali" | "karisik" | "firtina";
export type EzberTier = "kolay" | "orta" | "zor";

export interface TierRule {
  minLen: number;
  maxLen: number;
  /** Aynı anda açık kalabilecek harf sayısı. */
  m: number;
}

export const TIER_RULES: Record<EzberTier, TierRule> = {
  kolay: { minLen: 4, maxLen: 5, m: 3 },
  orta: { minLen: 5, maxLen: 6, m: 2 },
  zor: { minLen: 6, maxLen: 8, m: 1 },
};

export const WORDS_PER_LEVEL = 5;

/** Harf çokluğunun kanonik anahtarı (anagram sınıfı). */
export function anagramKey(word: string): string {
  return [...word].sort().join("");
}

interface LangIndex {
  anagram: Map<string, number>;
  pools: Record<EzberTier, string[]>;
}

const INDEX = new Map<Language, LangIndex>();

function indexFor(language: Language): LangIndex {
  const hit = INDEX.get(language);
  if (hit) return hit;
  const list = wordsFor(language);
  const anagram = new Map<string, number>();
  for (const entry of list) {
    const key = anagramKey(entry.word);
    anagram.set(key, (anagram.get(key) ?? 0) + 1);
  }
  const pools: Record<EzberTier, string[]> = { kolay: [], orta: [], zor: [] };
  for (const tier of ["kolay", "orta", "zor"] as const) {
    const { minLen, maxLen } = TIER_RULES[tier];
    pools[tier] = list
      .map((entry) => entry.word)
      .filter(
        (word) =>
          word.length >= minLen &&
          word.length <= maxLen &&
          anagram.get(anagramKey(word)) === 1,
      );
  }
  const index = { anagram, pools };
  INDEX.set(language, index);
  return index;
}

/** Deterministik RNG (diğer oyunlarla aynı desen). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Kademe profilinden 5 farklı kelime (seed'li). */
export function pickLevelWords(
  tier: EzberTier,
  rng: () => number,
  language: Language = "tr",
): string[] {
  const pool = [...indexFor(language).pools[tier]];
  if (pool.length < WORDS_PER_LEVEL) {
    throw new Error(
      `LEVEL_DATA_EMPTY: ${tier} için ${WORDS_PER_LEVEL} farklı kelime yok (havuz ${pool.length})`,
    );
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, WORDS_PER_LEVEL);
}

/** Kelimenin harflerini deterministik karıştır (orijinalden farklı). */
export function scramble(word: string, rng: () => number): string[] {
  const letters = [...word];
  if (letters.length < 2) return letters;
  for (let attempt = 0; attempt < 8; attempt++) {
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [letters[i], letters[j]] = [letters[j]!, letters[i]!];
    }
    if (letters.join("") !== word) return letters;
  }
  // Aynı harfli kelimelerde (ör. "ABBA") karışık sonuç orijinal olabilir;
  // en az bir farklı permütasyonu zorla.
  for (let i = 0; i < letters.length - 1; i++) {
    if (letters[i] !== letters[i + 1]) {
      [letters[i], letters[i + 1]] = [letters[i + 1]!, letters[i]!];
      break;
    }
  }
  return letters;
}
