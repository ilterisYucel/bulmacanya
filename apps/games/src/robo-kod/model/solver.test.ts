import { describe, expect, test } from "bun:test";
import { solvePar } from "./solver";
import type { RoboLevel } from "./types";

function board(
  walls: number[][] | null = null,
  chips: ReadonlyArray<readonly [number, number]> = [],
  flag: readonly [number, number] | null = null,
): RoboLevel {
  const gridN = 5;
  return {
    gridN,
    walls:
      walls ??
      Array.from({ length: gridN }, () => Array.from({ length: gridN }, () => 0)),
    chips,
    flag,
    start: { row: 2, col: 2, facing: 1 },
    budget: 10,
    par: 0,
  };
}

describe("solver — par (K7)", () => {
  test("1 karo: tek İLERİ çipi toplar", () => {
    const level = board(null, [[2, 3]]);
    const r = solvePar(level, 4);
    expect(r).not.toBeNull();
    expect(r!.par).toBe(1);
    expect(r!.program).toHaveLength(1);
  });

  test("2 karo: duvarın ardındaki çip (dön + yürü)", () => {
    const level = board(null, [[3, 2]]);
    // Başlangıç (2,2)→doğu; çip (3,2) güneyde. DÖN SAĞ → facing 2; İLERİ → (3,2).
    const r = solvePar(level, 4);
    expect(r).not.toBeNull();
    expect(r!.par).toBe(2);
  });

  test("duvar önünde koşullu adım: par 1 (when path + fwd)", () => {
    // Duvar (2,3)'te; çip (2,3) DEĞİL — (2,4)? 5×5: (2,4) col 4.
    // Düz: İLERİ ×2 → 2→3 (duvar!) → 2,2. Yoldönüş gerekmez:
    // çip (2,4): İLERİ 2→3, 3→4. Tek karo İLERİ yetmez (1 adım).
    // TEKRAR(2,[fwd]) = 1 karo → 2 adımda 2→3→4. par 1!
    const level = board(null, [[2, 4]]);
    const r = solvePar(level, 4);
    expect(r).not.toBeNull();
    expect(r!.par).toBe(1);
    // Program: TEKRAR(2) ya da 2×fwd (2 karo) — minimal 1: TEKRAR(2,[fwd]).
    expect(r!.program).toHaveLength(1);
  });

  test("bayrak: çipsiz, 3 karo yürüyüş", () => {
    const level = board(null, [], [2, 4]);
    // (2,2)→(2,4): 2 adım. TEKRAR(2,[fwd]) 1 karo → par 1? TEKRAR 2 tur
    // 2 adım → col 4 ✓. par 1.
    const r = solvePar(level, 4);
    expect(r).not.toBeNull();
    expect(r!.par).toBe(1);
  });

  test("çözülemez: çip duvarın arkasında kapalı", () => {
    // Çip (0,0); duvar çevresi: (1,0)(1,1)(0,1)(1,2)(2,1)(2,0)... 
    // Basit: 3×3 kapalı oda? 5×5'te (2,2) etrafında duvar halkası:
    const walls = Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);
    walls[1]![1] = 1;
    walls[1]![2] = 1;
    walls[1]![3] = 1;
    walls[2]![1] = 1;
    walls[2]![3] = 1;
    walls[3]![1] = 1;
    walls[3]![2] = 1;
    walls[3]![3] = 1;
    // (2,2) kapalı oda — çıkmaz yok.
    const level: RoboLevel = {
      gridN: 5,
      walls,
      chips: [[0, 0]],
      flag: null,
      start: { row: 2, col: 2, facing: 1 },
      budget: 10,
      par: 0,
    };
    const r = solvePar(level, 6);
    expect(r).toBeNull();
  });

  test("derinlik tavanı: maxDepth aşılırsa null", () => {
    const level = board(null, [[4, 4]]);
    // (2,2)→(4,4): 4+4=8? Yol: sağ 2 + aşağı 2 = 4 adım. maxDepth 2 → TEKRAR(3) ile 3 adım...
    // 4 adım: TEKRAR(2)×2 root karo = 2 root karo. maxDepth 1 → TEKRAR(3) 3 adım yetmez → null.
    const r = solvePar(level, 1);
    expect(r).toBeNull();
  });
});