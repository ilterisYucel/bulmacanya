/**
 * termColors — Denkilit halka→terim renk eşlemesi (SPEC K29, UI).
 *
 * Okunan yuvadaki sayı ile HUD ifadesindeki terim aynı renk kenarlığı taşır;
 * renkler operatör dolgularından (mor +, amber −) ayrı kanaldır.
 */
import type { DenkSnapshot } from "../model/types";

/** Terim renkleri: cyan · pembe · limon · mavi · turuncu (op renkleriyle çakışmaz). */
export const TERM_COLORS: readonly string[] = [
  "#22d3ee",
  "#f472b6",
  "#a3e635",
  "#60a5fa",
  "#fb923c",
];

export function termColor(index: number): string {
  return TERM_COLORS[index % TERM_COLORS.length]!;
}

/**
 * Halkanın denklemdeki terim sırası (yalnız sayı halkası terimdir; `cark`ta
 * işaret halkaları atlanır; `denklem`de halka sırası = terim sırası).
 */
export function termIndexForRing(
  snapshot: Pick<DenkSnapshot, "cells">,
  ring: number,
): number | null {
  if (snapshot.cells[ring]?.[0]?.kind !== "number") return null;
  let index = 0;
  for (let r = 0; r < ring; r++) {
    if (snapshot.cells[r]?.[0]?.kind === "number") index += 1;
  }
  return index;
}
