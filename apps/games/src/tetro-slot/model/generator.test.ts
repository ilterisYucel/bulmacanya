import { describe, expect, test } from "bun:test";
import { generateLevel } from "./generator";
import { variantCells, variantKey } from "./pieces";
import { mulberry32 } from "./rng";
import { TETRO_TIER_RULES } from "./tiers";
import type { TetroTier } from "./types";

const SEEDS = Array.from({ length: 30 }, (_, i) => 100 + i * 37);

describe("tetro-slot generator — makara garantisi + 1–2 çözüm yolu (K17/K18, SC-2)", () => {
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
      }
    });
  }

  test("par = min(toplam kol adımı) + 1 (tüm yollar arasında tutarlı)", () => {
    for (const seed of SEEDS) {
      const level = generateLevel("orta", mulberry32(seed))!;
      let minSteps = Infinity;
      for (const path of level.solutionPaths) {
        let steps = 0;
        for (const step of path.steps) {
          const reel = level.reels[step.reel]!;
          const d = Math.abs(step.candidateIndex - reel.index) % reel.size;
          steps += Math.min(d, reel.size - d);
        }
        minSteps = Math.min(minSteps, steps);
      }
      expect(level.par, `seed=${seed}`).toBe(minSteps + 1);
    }
  });

  test("determinizm: aynı tohum aynı seviye", () => {
    for (const tier of ["kolay", "orta", "zor"] as TetroTier[]) {
      expect(generateLevel(tier, mulberry32(42))).toEqual(generateLevel(tier, mulberry32(42)));
    }
  });
});