/** hints — SözKilit ipuçları (SAF). SPEC §8. */
import { hintRing, type Puzzle } from "./rings";

export type CilingirHintType = "harf-goster" | "kelime-goster";

/** README §7.3.2 Kelime sınıfı: harf 1, kelime 2. */
export const HINT_COSTS: Record<CilingirHintType, number> = {
  "harf-goster": 1,
  "kelime-goster": 2,
};

export function canHarfGoster(
  puzzle: Puzzle,
  rotations: readonly number[],
): boolean {
  return hintRing(puzzle, rotations) !== null;
}
