/** Denkilit ipucu sözleşmesi (SPEC K7 + K28.6): tek tür, 1 coin. */
import { isSolved, type Puzzle } from "./puzzle";
import type { DenkOp } from "./types";

export type DenkHintType = "ipucu";

export const HINT_COSTS: Record<DenkHintType, number> = {
  ipucu: 1,
};

/** Çözüm dönüşünde olmayan ilk kadran; hepsi çözümdeyse null. */
export function hintRing(puzzle: Puzzle, rotations: readonly number[]): number | null {
  for (let r = 0; r < puzzle.rings; r++) {
    if ((rotations[r] ?? 0) !== puzzle.solution[r]) return r;
  }
  return null;
}

/** Çözüm işaretiyle uyuşmayan ilk işaret (denklem); yoksa null. */
export function hintOp(puzzle: Puzzle, ops: readonly DenkOp[]): number | null {
  for (let i = 0; i < puzzle.solutionOps.length; i++) {
    if ((ops[i] ?? "+") !== puzzle.solutionOps[i]) return i;
  }
  return null;
}

export function canHint(
  puzzle: Puzzle,
  rotations: readonly number[],
  ops: readonly DenkOp[] = [],
): boolean {
  return (
    !isSolved(puzzle, rotations, ops) &&
    (hintRing(puzzle, rotations) !== null || hintOp(puzzle, ops) !== null)
  );
}

/** İlk yanlış kadranı (yoksa ilk yanlış işareti) çözüme getirir; yoksa null. */
export function applyHint(
  puzzle: Puzzle,
  rotations: readonly number[],
  ops: readonly DenkOp[] = [],
): { rotations: number[]; ops: DenkOp[] } | null {
  const ring = hintRing(puzzle, rotations);
  if (ring !== null) {
    const next = [...rotations];
    next[ring] = puzzle.solution[ring]!;
    return { rotations: next, ops: [...ops] };
  }
  const opIndex = hintOp(puzzle, ops);
  if (opIndex !== null) {
    const nextOps = [...ops];
    nextOps[opIndex] = puzzle.solutionOps[opIndex]!;
    return { rotations: [...rotations], ops: nextOps };
  }
  return null;
}
