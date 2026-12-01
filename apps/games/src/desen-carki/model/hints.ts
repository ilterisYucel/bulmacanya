/**
 * hints — DesenÇarkı ipuçları (SAF).
 *
 * - `halka-goster` (1 coin): bir eksik halkayı çözüm dönüşüne getirir (uygulanır).
 * - `eksen-goster` (2 coin): çözüm dönüşlerini önizletir (modül `preview` açar;
 *   bir sonraki dönüşte temizlenir).
 */
import {
  isRayComplete,
  hintRing,
  type Puzzle,
  type RayKind,
} from "./puzzle";

export type DesenHintType = "halka-goster" | "eksen-goster";

/** README §7.3.2 kelime sınıfı: halka 1 / eksen 2. */
export const HINT_COSTS: Record<DesenHintType, number> = {
  "halka-goster": 1,
  "eksen-goster": 2,
};

export function canHalkaGoster(
  puzzle: Puzzle,
  rotations: readonly number[],
): boolean {
  return hintRing(puzzle, rotations) !== null;
}

export function canEksenGoster(
  puzzle: Puzzle,
  rotations: readonly number[],
): boolean {
  return puzzle.rays.some((ray) => !isRayComplete(puzzle, rotations, ray));
}

/** İlk tamamlanmamış ışın (önizleme hedefi); yoksa null. */
export function hintAxis(
  puzzle: Puzzle,
  rotations: readonly number[],
): RayKind | null {
  for (const ray of puzzle.rays) {
    if (!isRayComplete(puzzle, rotations, ray)) return ray;
  }
  return null;
}

/** Bir eksik halkayı çözüm dönüşüne getirir; yoksa null. */
export function applyHalkaGoster(
  puzzle: Puzzle,
  rotations: readonly number[],
): number[] | null {
  const ring = hintRing(puzzle, rotations);
  if (ring === null) return null;
  const next = [...rotations];
  next[ring] = puzzle.solution[ring]!;
  return next;
}
