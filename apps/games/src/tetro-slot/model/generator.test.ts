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

  test("K22: zincir bant — ardışık cx farkı ≤ 1 aynı bant, bant içi cy artan", () => {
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
          // Zincir bant (K22 rev): ardışık iki parçanın cx farkı ≤ 1 → aynı
          // bant; > 1 → yeni bant. Bantlar cx'ten monotom artar; bant içi
          // cy artan (yukarı→aşağı) ve cx farkı ≤ 1.
          let bandStart = 0;
          for (let i = 1; i <= boxes.length; i++) {
            const isBandStart = i === boxes.length || boxes[i]!.cx - boxes[i - 1]!.cx > 1;
            if (!isBandStart) continue;
            // Bant sonu: bant içi cx ≤ 1 + cy artan.
            for (let k = bandStart + 1; k < i; k++) {
              expect(boxes[k]!.cx - boxes[bandStart]!.cx).toBeLessThanOrEqual(1);
              expect(boxes[k]!.cy).toBeGreaterThanOrEqual(boxes[k - 1]!.cy);
            }
            bandStart = i;
          }
          // Bant başları cx'ten monotom artar (yeni bant öncekinin sağındadır).
          let prevBandCx = boxes[0]!.cx;
          for (let b = 1; b < boxes.length; b++) {
            if (boxes[b]!.cx - boxes[b - 1]!.cx > 1) {
              expect(boxes[b]!.cx).toBeGreaterThan(prevBandCx);
              prevBandCx = boxes[b]!.cx;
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

  test("K26: sayim revealCells — 4 hücre, target + çözüm kutusu üyeliği, 2-yol uyumu", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (const seed of SEEDS) {
        const level = generateLevel(tier, mulberry32(seed), "sayim")!;
        const reveal = level.revealCells;
        expect(reveal, `tier=${tier} seed=${seed}`).toHaveLength(4);
        const seen = new Set<string>();
        for (const [r, c] of reveal) {
          const key = `${r},${c}`;
          expect(seen.has(key), `tekrar hücre ${key}`).toBe(false);
          seen.add(key);
          expect(level.target[r]![c], `reveal ${key} target dışı`).toBe(1);
        }
        // Her hücre solutionPaths[0] adımının çözüm varyantı kutusundadır.
        for (let i = 0; i < 4; i++) {
          const step = level.solutionPaths[0]!.steps[i]!;
          const variant = level.reels[step.reel]!.candidates[step.candidateIndex]!;
          const box = new Set(
            variantCells(variant).map(([cr, cc]) => `${step.row + cr},${step.col + cc}`),
          );
          expect(box.has(`${reveal[i]![0]},${reveal[i]![1]}`), `adım ${i} kutu dışı`).toBe(true);
        }
        // 2-yol uyumu: her yolun parça bölgeleri en az bir reveal hücresi içerir.
        for (const path of level.solutionPaths) {
          const union = new Set<string>();
          for (const step of path.steps) {
            const variant = level.reels[step.reel]!.candidates[step.candidateIndex]!;
            for (const [cr, cc] of variantCells(variant)) {
              union.add(`${step.row + cr},${step.col + cc}`);
            }
          }
          const hit = reveal.some(([r, c]) => union.has(`${r},${c}`));
          expect(hit, `tier=${tier} seed=${seed} 2-yol uyumsuz`).toBe(true);
        }
      }
    }
  });

  test("K26: revealCells yalnız sayim'de — siluet/sira boş", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (const seed of SEEDS) {
        expect(generateLevel(tier, mulberry32(seed))!.revealCells, `siluet seed=${seed}`).toEqual([]);
        expect(generateLevel(tier, mulberry32(seed), "sira")!.revealCells, `sira seed=${seed}`).toEqual([]);
      }
    }
  });
});
