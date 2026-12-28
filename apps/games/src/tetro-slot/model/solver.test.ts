import { describe, expect, test } from "bun:test";
import { solveTarget } from "./solver";
import { TETRO_VARIANTS, variantCells } from "./pieces";
import type { TetroVariant } from "./types";

/** Test tahtası: 5×5, hedef = sol üst 4×4 blok (16 hücre). */
function blockTarget(size = 5): number[][] {
  const t = Array.from({ length: size }, () => Array<number>(size).fill(0));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) t[r]![c] = 1;
  return t;
}

describe("tetro-slot solver — exact-cover DFS (K10/K18)", () => {
  test("4×4 dolu blok hedefi: en az 1 çözüm yolu, her yol 4 yerleşim × 4 hücre", () => {
    const res = solveTarget(blockTarget(), 99);
    expect(res).not.toBeNull();
    expect(res!.paths.length).toBeGreaterThanOrEqual(1);
    for (const path of res!.paths) {
      expect(path).toHaveLength(4);
      // Her yol 16 farklı hücreyi tam kaplar.
      const cells = new Set<string>();
      for (const p of path) {
        for (const [r, c] of variantCells(p.variant)) {
          cells.add(`${p.row + r},${p.col + c}`);
        }
      }
      expect(cells.size).toBe(16);
    }
  });

  test("maxPaths erken çıkış: maxPaths=1 tek yol döner", () => {
    const res = solveTarget(blockTarget(), 1);
    expect(res!.paths).toHaveLength(1);
  });

  test("çözümsüz hedef → null", () => {
    // Tek köşe: 4 hücrelik parça sığmaz.
    const t = Array.from({ length: 5 }, () => Array<number>(5).fill(0));
    t[0]![0] = 1;
    expect(solveTarget(t, 5)).toBeNull();
  });

  test("yollar benzersiz: aynı (variant, row, col) çokluğu iki yol olmaz", () => {
    const res = solveTarget(blockTarget(), 99)!;
    const keys = new Set<string>();
    for (const path of res.paths) {
      const k = path
        .map((p) => `${p.variant.piece}${p.variant.rotation}:${p.row},${p.col}`)
        .sort()
        .join("|");
      expect(keys.has(k)).toBe(false);
      keys.add(k);
    }
  });

  test("yol yerleşimleri hedef hücrelerinde: her hücre target=1", () => {
    const target = blockTarget();
    const res = solveTarget(target, 99)!;
    for (const path of res.paths) {
      for (const p of path) {
        for (const [r, c] of variantCells(p.variant)) {
          expect(target[p.row + r]![p.col + c]).toBe(1);
        }
      }
    }
  });

  test("determinizm: aynı hedef aynı yolları verir", () => {
    const a = solveTarget(blockTarget(), 99);
    const b = solveTarget(blockTarget(), 99);
    expect(a).toEqual(b);
  });
});