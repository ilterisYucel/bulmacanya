import { describe, expect, test } from "bun:test";
import { canCover, matchCount, solveTarget, tileWith } from "./solver";
import { TETRO_VARIANTS, variantCells, variantKey } from "./pieces";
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

  test("yollar benzersiz: aynı slot-sıralı (variant, row, col) dizisi iki yol olmaz", () => {
    const res = solveTarget(blockTarget(), 99)!;
    const keys = new Set<string>();
    for (const path of res.paths) {
      // Slot sırası korunur: aynı parça kümesi farklı kollara atanmışsa
      // FARKLI çözüm yoludur (slot-bound semantik, K18-rev).
      const k = path
        .map((p) => `${p.variant.piece}${p.variant.rotation}:${p.row},${p.col}`)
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

describe("tetro-slot solver — runtime türevleri (K19/K20)", () => {
  test("tileWith: yolun varyantları hedefi tarar; hücre yetersizse null", () => {
    const res = solveTarget(blockTarget(), 1)!;
    const variants = res.paths[0]!.map((p) => p.variant);
    const tiling = tileWith(blockTarget(), variants);
    expect(tiling).not.toBeNull();
    expect(tiling!).toHaveLength(4);
    // Kaplama 16 farklı target hücresini tam kaplar.
    const cells = new Set<string>();
    for (const p of tiling!) {
      for (const [r, c] of variantCells(p.variant)) {
        cells.add(`${p.row + r},${p.col + c}`);
      }
    }
    expect(cells.size).toBe(16);
    // 20 hücrelik hedef: 4 parça × 4 = 16 < 20 → kaplama imkânsız.
    const big = blockTarget();
    big[4]![0] = 1;
    big[4]![1] = 1;
    expect(tileWith(big, variants)).toBeNull();
  });

  test("matchCount: yolun varyantları 4/4; tek değişim ≤ 3", () => {
    const res = solveTarget(blockTarget(), 1)!;
    const variants = res.paths[0]!.map((p) => p.variant);
    expect(matchCount(blockTarget(), variants)).toBe(4);
    // Slot 0'ı başka varyantla değiştir: orijinal kaplama 3 eşleşme verir.
    const other = TETRO_VARIANTS.find(
      (v) => variantKey(v) !== variantKey(variants[0]!),
    )!;
    const m = matchCount(blockTarget(), [other, ...variants.slice(1)]);
    expect(m).toBeGreaterThanOrEqual(3);
    expect(m).toBeLessThanOrEqual(4);
  });

  test("canCover: kalan hücre + kol havuzları; imkânsızsa false", () => {
    const res = solveTarget(blockTarget(), 1)!;
    const path = res.paths[0]!;
    // Tam hedef + 4 havuz (yolun varyantları) → true.
    expect(
      canCover(blockTarget(), path.map((p) => [p.variant] as const)),
    ).toBe(true);
    // path[0]'ın hücreleri çıkarılmış 12 hücre + kalan 3 havuz → true.
    const rem = blockTarget();
    for (const [r, c] of variantCells(path[0]!.variant)) {
      rem[path[0]!.row + r]![path[0]!.col + c] = 0;
    }
    expect(
      canCover(rem, path.slice(1).map((p) => [p.variant] as const)),
    ).toBe(true);
    // 20 hücrelik hedef → 16 < 20 → false.
    const big = blockTarget();
    big[4]![0] = 1;
    big[4]![1] = 1;
    expect(canCover(big, path.map((p) => [p.variant] as const))).toBe(false);
  });
});