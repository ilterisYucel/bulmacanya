/**
 * recipes — Aç Taş reçete üretimi ve çözüm çifti (SAF).
 * Reçete, tahtadaki aç taş `af` ve seçilebilir bir taş `v` üzerinden üretilir:
 * add: af + v = N (her kademe) · sub: af − v = N (Zor, `hungrySubChance`).
 * Böylece geçerli çift her zaman tahtada vardır (K7/FR-1.3).
 */
import { pickIndex, Rng } from "./rng";
import type { Recipe, Stone } from "./types";

function selectableValues(board: readonly (Stone | null)[], skipHungry: boolean): number[] {
  const values: number[] = [];
  for (const stone of board) {
    if (!stone) continue;
    if (skipHungry && stone.hungry) continue;
    values.push(stone.value);
  }
  return values;
}

/** Aç Taş için yeni reçete (mevcut tahtadan garantili çözülebilir). */
export function pickHungryRecipe(
  board: readonly (Stone | null)[],
  hungrySubChance: number,
  rng: Rng,
): Recipe {
  const hungry = board.find((stone) => stone?.hungry);
  const af = hungry?.value ?? 1;
  const values = selectableValues(board, true);
  if (values.length === 0) return { kind: "add", target: af + 1 };

  if (hungrySubChance > 0 && af > 2 && rng.next() < hungrySubChance) {
    const smaller = values.filter((value) => value < af);
    if (smaller.length > 0) {
      const v = smaller[pickIndex(rng, smaller.length)]!;
      return { kind: "sub", target: af - v };
    }
  }
  const v = values[pickIndex(rng, values.length)]!;
  return { kind: "add", target: af + v };
}

/**
 * Aç Taş reçetesini tamamlayan çift: [aç taş indeksi, eş taş indeksi].
 * Reçete üretim garantisi nedeniyle her zaman bulunur (donuk/silinmiş hâller hariç).
 */
export function findRecipePair(
  board: readonly (Stone | null)[],
  recipe: Recipe,
): [number, number] | null {
  const hungryIndex = board.findIndex((stone) => stone?.hungry);
  const af = board[hungryIndex]?.value;
  if (hungryIndex < 0 || af === undefined) return null;
  for (let i = 0; i < board.length; i++) {
    if (i === hungryIndex) continue;
    const stone = board[i];
    if (!stone) continue;
    const ok =
      recipe.kind === "add"
        ? af + stone.value === recipe.target
        : af > stone.value && af - stone.value === recipe.target;
    if (ok) return [hungryIndex, i];
  }
  return null;
}

/** Aç Taş reçetesinin seçim kontrolü (sıra serbest; eş taş mutlaka aç taş olmalı). */
export function recipeAccepts(
  recipe: Recipe,
  hungryValue: number,
  otherValue: number,
): boolean {
  if (recipe.kind === "add") return hungryValue + otherValue === recipe.target;
  return hungryValue > otherValue && hungryValue - otherValue === recipe.target;
}
