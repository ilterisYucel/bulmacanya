/**
 * rings — SözKilit çekirdeği: tam dolu iç içe harf kadranları (SAF).
 *
 * - Halka i (0 = iç) yarıçapı `token·(r0+i)`; harf boyutu token; harf aralığı
 *   `0.95·token` → halka başına harf sayısı `slots[i] = floor(2π(r0+i)/0.95)`.
 *   İç halka 6, dışa doğru ~39 (L=6) — boşluksuz kadran görünümü.
 * - Okuma penceresi (12 yönü): her halkadan bir harf, içten dışa `windowWord`.
 * - Çözüm: hedef kelimenin i. harfi halka i'de rastgele bir yuvada; o yuvayı
 *   pencereye getirmek yeterli. Bonus: pencerede oluşan geçerli kelime (hedef hariç).
 *
 * Sözlük `@bulmacanya/shared` (tr-words) — Game7 ile ortak.
 */
import { wordsFor, type Language } from "@bulmacanya/shared";

export type CilingirMode = "anahtar" | "bilmece" | "turbo";
export type CilingirTier = "kolay" | "orta" | "zor" | "uzman";

/** İç halka yarıçapı / token (layout ile aynı). */
export const INNER_UNITS = 1.0;
/** Harf merkezleri arası hedef aralık (token cinsinden). */
export const LETTER_SPAN = 0.95;

export interface TierRules {
  /** Kelime uzunluğu aralığı = halka sayısı (bölüm başına rng ile seçilir). */
  min: number;
  max: number;
}

export const TIER_RULES: Record<CilingirTier, TierRules> = {
  kolay: { min: 3, max: 4 },
  orta: { min: 4, max: 5 },
  zor: { min: 5, max: 6 },
  uzman: { min: 7, max: 8 },
};

/** Halka `ring` için harf sayısı (boşluksuz kadran). */
export function ringSlots(ring: number): number {
  return Math.max(4, Math.floor((Math.PI * 2 * (INNER_UNITS + ring)) / LETTER_SPAN));
}

export interface Puzzle {
  length: number;
  /** Halka başına harf sayısı (farklı olabilir). */
  slots: number[];
  /** [halka][yuva] — TR büyük harf. */
  rings: string[][];
  /** Hedef harfin yuvası (çözüm rotasyonu). */
  solution: number[];
  /** Başlangıç rotasyonları (çözüm değil). */
  initial: number[];
  word: string;
  category: string | null;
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

/** Harf frekansı (dil sözlüğünden) — dolgu harfleri. */
const LETTERS_BY_LANG = new Map<Language, { entries: [string, number][]; total: number }>();

function lettersFor(language: Language) {
  const hit = LETTERS_BY_LANG.get(language);
  if (hit) return hit;
  const counts = new Map<string, number>();
  for (const entry of wordsFor(language)) {
    for (const ch of entry.word) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  const entries = [...counts.entries()];
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const value = { entries, total };
  LETTERS_BY_LANG.set(language, value);
  return value;
}

function randomLetter(rng: () => number, language: Language): string {
  const letters = lettersFor(language);
  let r = rng() * letters.total;
  for (const [letter, count] of letters.entries) {
    r -= count;
    if (r < 0) return letter;
  }
  return letters.entries[letters.entries.length - 1]![0];
}

const DICTS = new Map<string, Set<string>>();

export function dictionaryFor(length: number, language: Language = "tr"): Set<string> {
  const key = `${language}:${length}`;
  const hit = DICTS.get(key);
  if (hit) return hit;
  const set = new Set(
    wordsFor(language)
      .filter((entry) => entry.word.length === length)
      .map((entry) => entry.word),
  );
  DICTS.set(key, set);
  return set;
}

export function categoryOf(word: string, language: Language = "tr"): string | null {
  return wordsFor(language).find((entry) => entry.word === word)?.category ?? null;
}

/** `tier` + `mode` + rng ile deterministik bulmaca (hedef her zaman çözülebilir).
 *
 * Bilmece modu kategori ipucu verdiği için yalnız **kategorili** kelimelerden seçer;
 * anahtar/turbo hedef kelimeyi zaten gösterdiğinden uzunlukla eşleşen TÜM
 * kelimelerden seçer (kategorisiz genişletme partisi de havuza girer).
 */
export function generatePuzzle(
  tier: CilingirTier,
  rng: () => number,
  mode: CilingirMode = "bilmece",
  language: Language = "tr",
): Puzzle {
  const rules = TIER_RULES[tier];
  const length = rules.min + Math.floor(rng() * (rules.max - rules.min + 1));
  const pool = wordsFor(language).filter(
    (entry) =>
      entry.word.length === length &&
      (mode === "bilmece" ? entry.category !== undefined : true),
  );
  if (pool.length === 0) {
    throw new Error(`LEVEL_DATA_EMPTY: ${length} harflik kelime yok`);
  }
  const entry = pool[Math.floor(rng() * pool.length)]!;
  const word = entry.word;
  const slots = Array.from({ length }, (_, i) => ringSlots(i));

  const rings: string[][] = [];
  const solution: number[] = [];
  for (let i = 0; i < length; i++) {
    const count = slots[i]!;
    const ring = Array.from({ length: count }, () => randomLetter(rng, language));
    const slot = Math.floor(rng() * count);
    ring[slot] = word[i]!;
    rings.push(ring);
    solution.push(slot);
  }

  const initial = slots.map((count) => Math.floor(rng() * count));
  if (initial.every((r, i) => r === solution[i])) {
    initial[0] = (initial[0]! + 1) % slots[0]!;
  }
  return {
    length,
    slots,
    rings,
    solution,
    initial,
    word,
    category: entry.category ?? null,
  };
}

/** Okuma penceresindeki (12 yönü) kelime: içten dışa bir harf. */
export function windowWord(puzzle: Puzzle, rotations: readonly number[]): string {
  let out = "";
  for (let i = 0; i < puzzle.length; i++) {
    const count = puzzle.slots[i]!;
    const rot = rotations[i] ?? 0;
    out += puzzle.rings[i]![((rot % count) + count) % count]!;
  }
  return out;
}

export function isSolved(puzzle: Puzzle, rotations: readonly number[]): boolean {
  return windowWord(puzzle, rotations) === puzzle.word;
}

export function solutionRotations(puzzle: Puzzle): number[] {
  return [...puzzle.solution];
}

/** Halkayı adım adım döndür (kendi harf sayısına göre mod). */
export function rotate(
  rotations: readonly number[],
  ring: number,
  delta: number,
  slots: number,
): number[] {
  const next = [...rotations];
  next[ring] = (((next[ring] ?? 0) + delta) % slots + slots) % slots;
  return next;
}

/** İpucu: yanlış durumdaki ilk halka; çözüldüyse null. */
export function hintRing(
  puzzle: Puzzle,
  rotations: readonly number[],
): number | null {
  for (let i = 0; i < puzzle.length; i++) {
    if (rotations[i] !== puzzle.solution[i]) return i;
  }
  return null;
}
