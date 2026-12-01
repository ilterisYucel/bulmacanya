/**
 * words — game7 TR kelime verisi ve sözlük sorguları (UC-1, K15/K16). SAF.
 *
 * Sözleşme:
 * - `TR_ALPHABET` 29 harf (A-Z + Ç,Ğ,İ,Ö,Ş,Ü) — oyunun tek karakter seti (AK-1.5).
 * - `pickWord`/`candidatesFor`/`wordsMatching`/`hasWord` hepsi deterministiktir
 *   (rng enjeksiyonlu) ve aday seti boşsa `LevelDataError` (LEVEL_DATA_EMPTY) fırlatır (FR-3.7).
 * - `tier: "uzman"` TÜM tier'ları kapsar (K15: filtreli tam liste).
 *
 * Veri `@bulmacanya/shared` içindedir (tr-words); game7 yalnız sorguları tutar.
 * Genişletme shared listesinde yapılır (şekil değişmez).
 */
import {
  WORD_LIST,
  wordsFor,
  type Language,
  type WordEntry,
  type WordTier,
} from "@bulmacanya/shared";
import { patternMatch } from "./patterns";

export type Game7Mode = "klasik" | "dedektif" | "sabit";

/** Game7 sözlük tier'ı — shared veri tipiyle birebir. */
export type Tier = WordTier;
export type { WordEntry };
export { TR_ALPHABET, WORD_LIST } from "@bulmacanya/shared";

/** LEVEL_DATA_EMPTY hata kategorisi (§7) — boş aday seti/desen eşleşmesi. */
export class LevelDataError extends Error {
  readonly category = "LEVEL_DATA_EMPTY";

  constructor(message: string) {
    super(message);
    this.name = "LevelDataError";
  }
}



function tierMatches(entry: WordEntry, tier: Tier): boolean {
  // shortcut: uzman tier = filtreli tam liste; v1'de tüm kürasyon seti geçerli (K15)
  return tier === "uzman" || entry.tier === tier;
}

/** Klasik: tier + uzunluk aralığında rastgele hedef kelime (rng deterministik). */
export function pickWord(
  tier: Tier,
  minLen: number,
  maxLen: number,
  rng: () => number,
  language: Language = "tr",
): string {
  const pool = wordsFor(language).filter(
    (w) => tierMatches(w, tier) && w.word.length >= minLen && w.word.length <= maxLen,
  );
  if (pool.length === 0) {
    throw new LevelDataError(`tier=${tier} uzunluk=${minLen}-${maxLen} için kelime yok`);
  }
  return pool[Math.floor(rng() * pool.length)]!.word;
}

/** Dedektif: kategori + uzunluk + tier filtreli aday seti (FR-3.7 boşsa fırlar). */
export function candidatesFor(
  category: string,
  length: number,
  tier: Tier,
  language: Language = "tr",
): string[] {
  const list = wordsFor(language).filter(
    (w) => tierMatches(w, tier) && w.category === category && w.word.length === length,
  ).map((w) => w.word);
  if (list.length === 0) {
    throw new LevelDataError(`kategori=${category} uzunluk=${length} tier=${tier} için aday yok`);
  }
  return list;
}

/** Sabit: desene uyan kelimeler (FR-3.7 boşsa fırlar). */
export function wordsMatching(
  pattern: readonly (string | null)[],
  tier: Tier,
  language: Language = "tr",
): string[] {
  const list = wordsFor(language).filter(
    (w) => tierMatches(w, tier) && patternMatch(w.word, pattern),
  ).map((w) => w.word);
  if (list.length === 0) {
    throw new LevelDataError(`desene uyan kelime yok (tier=${tier})`);
  }
  return list;
}

/** Sabit kazanç: tam kelime tier sözlüğünde geçerli mi (FR-3.3). */
export function hasWord(word: string, tier: Tier, language: Language = "tr"): boolean {
  return wordsFor(language).some((w) => tierMatches(w, tier) && w.word === word);
}
