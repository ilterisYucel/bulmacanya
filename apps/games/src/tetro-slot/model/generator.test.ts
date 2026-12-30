import { describe, expect, test } from "bun:test";
import { generateLevel } from "./generator";
import { tileWith } from "./solver";
import { variantCells, variantKey } from "./pieces";
import { mulberry32 } from "./rng";
import { TETRO_TIER_RULES } from "./tiers";
import type { TetroLevel, TetroSolutionPath, TetroTier } from "./types";

const SEEDS = Array.from({ length: 30 }, (_, i) => 100 + i * 37);

/** Yolun toplam kol adımı (başlangıç indekslerinden, dairesel). */
function pathSteps(level: TetroLevel, path: TetroSolutionPath): number {
  let steps = 0;
  for (const step of path.steps) {
    const reel = level.reels[step.reel]!;
    const d = Math.abs(step.candidateIndex - reel.index) % reel.size;
    steps += Math.min(d, reel.size - d);
  }
  return steps;
}

describe("tetro-slot generator — makara garantisi + çözüm yolları (K17/K18-rev, SC-2)", () => {
  for (const tier of ["kolay", "orta", "zor"] as const) {
    test(`${tier}: 30 tohum — %100 üretim, yollar ∈ {1,2}, makara garantisi`, () => {
      const rule = TETRO_TIER_RULES[tier];
      for (const seed of SEEDS) {
        const level = generateLevel(tier, mulberry32(seed));
        expect(level, `tier=${tier} seed=${seed}`).not.toBeNull();
        const lvl = level!;
        expect(lvl.boardSize).toBe(rule.boardSize);
        expect(lvl.solutionPaths.length).toBeGreaterThanOrEqual(1);
        expect(lvl.solutionPaths.length).toBeLessThanOrEqual(2);
        expect(lvl.reels).toHaveLength(4);
        expect(lvl.par).toBeGreaterThanOrEqual(2);

        // Target: 16 hücre.
        const cells = lvl.target.flat().filter((v) => v === 1);
        expect(cells).toHaveLength(16);

        // Makara: boyut kurala eşit, adaylar benzersiz.
        for (const reel of lvl.reels) {
          expect(reel.size).toBe(rule.candidates);
          expect(reel.candidates).toHaveLength(rule.candidates);
          expect(reel.index).toBeGreaterThanOrEqual(0);
          expect(reel.index).toBeLessThan(reel.size);
          const keys = new Set(reel.candidates.map(variantKey));
          expect(keys.size).toBe(rule.candidates);
        }

        // Her yol: 4 adım, reel 0..3, aday indeksi geçerli, yollar hedefi TAM kaplar.
        for (const path of lvl.solutionPaths) {
          expect(path.steps).toHaveLength(4);
          const covered = new Set<string>();
          for (let r = 0; r < 4; r++) {
            const step = path.steps[r]!;
            expect(step.reel).toBe(r);
            expect(step.candidateIndex).toBeGreaterThanOrEqual(0);
            expect(step.candidateIndex).toBeLessThan(lvl.reels[r]!.size);
            const variant = lvl.reels[r]!.candidates[step.candidateIndex]!;
            for (const [cr, cc] of variantCells(variant)) {
              const key = `${step.row + cr},${step.col + cc}`;
              expect(covered.has(key), `çakışma ${key}`).toBe(false);
              covered.add(key);
              expect(lvl.target[step.row + cr]![step.col + cc]).toBe(1);
            }
          }
          expect(covered.size).toBe(16);
        }

        // K18-rev: ilk yolun varyantları runtime tileWith ile gerçekten taranabiliyor.
        const first = lvl.solutionPaths[0]!;
        expect(
          tileWith(
            lvl.target,
            first.steps.map((s) => lvl.reels[s.reel]!.candidates[s.candidateIndex]!),
          ),
        ).not.toBeNull();
      }
    });
  }

  test("par = solutionPaths[0] adımları + 1 (siluet/sayim) / + 4 (sira)", () => {
    for (const seed of SEEDS) {
      const a = generateLevel("orta", mulberry32(seed))!;
      const c = generateLevel("orta", mulberry32(seed), "sira")!;
      const steps = pathSteps(a, a.solutionPaths[0]!);
      expect(a.par, `seed=${seed}`).toBe(steps + 1);
      expect(c.par, `seed=${seed}`).toBe(steps + 4);
      expect(a.reels).toEqual(c.reels); // makara yapısı moddan bağımsız
    }
  });

  test("determinizm: aynı tohum aynı seviye", () => {
    for (const tier of ["kolay", "orta", "zor"] as TetroTier[]) {
      expect(generateLevel(tier, mulberry32(42))).toEqual(generateLevel(tier, mulberry32(42)));
    }
  });

  test("K22: her yol soldan sağa (bant: cx farkı ≤ 1), bant içi yukarıdan aşağıya", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (const seed of SEEDS) {
        const level = generateLevel(tier, mulberry32(seed))!;
        for (const path of level.solutionPaths) {
          const boxes = path.steps.map((step) => {
            const reel = level.reels[step.reel]!;
            const variant = reel.candidates[step.candidateIndex]!;
            const cells = variantCells(variant);
            const maxR = Math.max(...cells.map((c) => c[0]));
            const maxC = Math.max(...cells.map((c) => c[1]));
            return { cx: 2 * step.col + maxC, cy: 2 * step.row + maxR };
          });
          // Bant kuralı: parçalar soldan sağa dizilir — bant cx'ten sıralanır;
          // bant içi cx ≤ 1 azalabilir (bant ilk elemandan ≤ 1 farkla genişler).
          for (const box of boxes) {
            expect(box.cx).toBeGreaterThanOrEqual(0);
            expect(box.cx - boxes[0]!.cx).toBeGreaterThanOrEqual(-1);
          }
          for (let i = 1; i < boxes.length; i++) {
            const prev = boxes[i - 1]!;
            const cur = boxes[i]!;
            // Bant içi sıra (cx ≤ 1 fark) → yukarıdan aşağıya.
            if (cur.cx - prev.cx <= 1) {
              expect(cur.cy, `tier=${tier} seed=${seed}`).toBeGreaterThanOrEqual(prev.cy);
            }
          }
        }
      }
    }
  });

  test("K22: uzamsal eşleme sonrası yollar tekil (aynı tiling iki kez yok)", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (const seed of SEEDS) {
        const level = generateLevel(tier, mulberry32(seed))!;
        const keys = new Set<string>();
        for (const path of level.solutionPaths) {
          const key = path.steps
            .map((s) => {
              const v = level.reels[s.reel]!.candidates[s.candidateIndex]!;
              return `${variantKey(v)}:${s.row},${s.col}`;
            })
            .join("|");
          expect(keys.has(key), `tier=${tier} seed=${seed} kopya yol`).toBe(false);
          keys.add(key);
        }
      }
    }
  });
});
