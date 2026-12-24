import { describe, expect, test } from "bun:test";
import { applyHint, canHint } from "./hints";
import { generatePuzzle, isSolved, mulberry32 } from "./puzzle";
import type { DenkMode, DenkOp, DenkTier } from "./types";

const MODES: readonly DenkMode[] = ["denklem", "cark", "isin"];
const TIERS: readonly DenkTier[] = ["kolay", "orta", "zor"];
const SEEDS = Array.from({ length: 20 }, (_, i) => 100 + i * 37);

describe("Denkilit — çözülebilirlik + fuzz (SC-2, K28)", () => {
  test("3 mod × 3 kademe × 20 tohum: çözüm → zafer + ipucu döngüsü hedefe götürür", () => {
    for (const mode of MODES) {
      for (const tier of TIERS) {
        for (const seed of SEEDS) {
          const puzzle = generatePuzzle(mode, tier, mulberry32(seed));
          const tag = `${mode}/${tier}/${seed}`;
          expect(isSolved(puzzle, puzzle.solution, puzzle.solutionOps), tag).toBe(true);

          let rotations = puzzle.initial.map(() => 0);
          let ops: DenkOp[] = puzzle.initialOps.map(() => "+");
          const steps = puzzle.rings + puzzle.solutionOps.length + 2;
          for (let step = 0; step < steps && !isSolved(puzzle, rotations, ops); step++) {
            expect(canHint(puzzle, rotations, ops), tag).toBe(true);
            const next = applyHint(puzzle, rotations, ops);
            expect(next, tag).not.toBeNull();
            rotations = next!.rotations;
            ops = next!.ops;
          }
          expect(isSolved(puzzle, rotations, ops), tag).toBe(true);
        }
      }
    }
  });

  test("fuzz: 200 tohum rastgele dönüş + işaret değişimi sonrası ipucu döngüsü daima çözer", () => {
    for (const mode of MODES) {
      for (const tier of TIERS) {
        for (let i = 0; i < 200; i++) {
          const seed = 1000 + i * 31;
          const puzzle = generatePuzzle(mode, tier, mulberry32(seed));
          const playRng = mulberry32((seed ^ 0x5a17c0de) >>> 0);
          let rotations = puzzle.initial.map((_, r) =>
            Math.floor(playRng() * puzzle.slots[r]!),
          );
          let ops: DenkOp[] = puzzle.initialOps.map(() =>
            playRng() < 0.5 ? "+" : "-",
          );
          const tag = `${mode}/${tier}/${seed}`;
          if (isSolved(puzzle, rotations, ops)) continue;
          expect(canHint(puzzle, rotations, ops), tag).toBe(true);
          const steps = puzzle.rings + puzzle.solutionOps.length;
          for (let step = 0; step < steps && !isSolved(puzzle, rotations, ops); step++) {
            const next = applyHint(puzzle, rotations, ops);
            expect(next, tag).not.toBeNull();
            rotations = next!.rotations;
            ops = next!.ops;
          }
          expect(isSolved(puzzle, rotations, ops), tag).toBe(true);
        }
      }
    }
  });
});
