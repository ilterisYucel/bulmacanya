export type * from "./contracts/game-module";
export type * from "./contracts/auth";
export { GameModuleError, GameModuleErrorCategory, GameModuleState } from "./contracts/game-module";
export {
  TR_ALPHABET,
  WORD_LIST,
  type WordEntry,
  type WordTier,
} from "./content/tr-words";

export { EN_ALPHABET, EN_WORDS } from "./content/en-words";
export { RU_ALPHABET, RU_WORDS } from "./content/ru-words";
export { LANGUAGES, type Language } from "./content/language";
export { CATEGORY_LABELS } from "./content/categories";
export {
  DILLIDUDUK_WORDS,
  type DilliWord,
  type DilliTier,
} from "./content/dilliduduk-words";
export {
  AD_COIN_REWARD,
  AD_DAILY_CAP,
  COIN_PACKS,
  DAILY_COIN_REWARD,
  DAILY_FREE_HINTS,
  LEVEL_COIN_REWARD,
  levelCoinReward,
  type CoinPack,
  type EconomyTier,
  type TierCoinRule,
} from "./content/economy";
export {
  CILINGIR_STRINGS,
  EZBER_STRINGS,
  type CilingirStrings,
  type EzberStrings,
} from "./content/ui-strings";

import { TR_ALPHABET } from "./content/tr-words";
import { WORD_LIST } from "./content/tr-words";
import { EN_ALPHABET, EN_WORDS } from "./content/en-words";
import { RU_ALPHABET, RU_WORDS } from "./content/ru-words";
import type { WordEntry } from "./content/tr-words";
import type { Language } from "./content/language";

/** Dil başına sözlük (tr = mevcut küratörlü liste). */
export const WORD_LISTS: Record<Language, readonly WordEntry[]> = {
  tr: WORD_LIST,
  en: EN_WORDS,
  ru: RU_WORDS,
};

/** Dil başına alfabe (TR 29, EN 26, RU 33 — Ё ayrı harf). */
export const ALPHABETS: Record<Language, readonly string[]> = {
  tr: TR_ALPHABET,
  en: EN_ALPHABET,
  ru: RU_ALPHABET,
};

export function wordsFor(lang: Language): readonly WordEntry[] {
  return WORD_LISTS[lang];
}
