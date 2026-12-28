/**
 * pieces — TetroSlot parça kütüphanesi (SPEC K17; K16 kopya — Shapetris import yok).
 *
 * 7 tetromino matrisi + rotateCW + benzersiz rotasyon varyantları (19 adet:
 * O 1, S/Z/I 2, T/J/L 4). Varyantlar normalize hücre listeleri olarak saklanır.
 */
import type { PieceId, Rotation, TetroVariant } from "./types";

/** Parça başına 0/1 doluluk matrisi (satır-majör). */
export type PieceMatrix = number[][];

/** Normalized hücre listesi (sol üst 0,0'ya kaydırılmış, sıralı). */
export type PieceCells = ReadonlyArray<readonly [number, number]>;

/** Parça tanımı (SPEC §4): id + normalize hücreler + sprite çapası. */
export interface PieceDefinition {
  id: PieceId;
  cells: PieceCells;
  anchor: readonly [number, number];
}

const PIECE_MATRICES: ReadonlyArray<readonly [PieceId, PieceMatrix]> = [
  ["S", [[1, 1, 0], [0, 1, 1]]],
  ["Z", [[0, 1, 1], [1, 1, 0]]],
  ["O", [[1, 1], [1, 1]]],
  ["I", [[1, 1, 1, 1]]],
  ["T", [[0, 1, 0], [1, 1, 1]]],
  ["J", [[1, 0, 0], [1, 1, 1]]],
  ["L", [[0, 0, 1], [1, 1, 1]]],
];

/** Saat yönünde 90° rotasyon (yeni matris; Shapetris rotateCW kopyası). */
export function rotateCW(piece: PieceMatrix): PieceMatrix {
  const result: PieceMatrix = [];
  for (let i = 0; i < (piece[0]?.length ?? 0); i++) {
    result.push([]);
    for (let j = 0; j < piece.length; j++) {
      result[i]![j] = piece[piece.length - 1 - j]![i]!;
    }
  }
  return result;
}

function matrixCells(piece: PieceMatrix): [number, number][] {
  const cells: [number, number][] = [];
  for (let r = 0; r < piece.length; r++) {
    for (let c = 0; c < (piece[r]?.length ?? 0); c++) {
      if (piece[r]![c]) cells.push([r, c]);
    }
  }
  return cells;
}

/** Hücreleri sol üst köşeye normalize et (sıralı). */
export function normalizeCells(cells: [number, number][]): [number, number][] {
  const minR = Math.min(...cells.map((c) => c[0]));
  const minC = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([r, c]) => [r - minR, c - minC] as [number, number])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

/** 7 parça tanımı (normalize hücreler; DOM çapası sol üst). */
export const TETRO_PIECES: readonly PieceDefinition[] = PIECE_MATRICES.map(
  ([id, matrix]) => ({
    id,
    cells: normalizeCells(matrixCells(matrix)),
    anchor: [0, 0] as const,
  }),
);

function baseMatrix(piece: PieceId): PieceMatrix {
  return PIECE_MATRICES.find(([id]) => id === piece)![1]!;
}

/** Varyant hücre ızgarası: parça + rotation'ın normalize hücreleri. */
export function variantCells(variant: TetroVariant): PieceCells {
  let current = baseMatrix(variant.piece);
  for (let i = 0; i < variant.rotation; i++) current = rotateCW(current);
  return normalizeCells(matrixCells(current));
}

/** Varyant benzersizlik anahtarı. */
export function variantKey(variant: TetroVariant): string {
  return variantCells(variant)
    .map(([r, c]) => `${r},${c}`)
    .join(";");
}

/** 19 benzersiz rotasyon varyantı (sıra: parça tanımı, rotation artan). */
export const TETRO_VARIANTS: readonly TetroVariant[] = (() => {
  const out: TetroVariant[] = [];
  for (const [id, matrix] of PIECE_MATRICES) {
    let current = matrix;
    const seen = new Set<string>();
    for (let rot = 0; rot < 4; rot++) {
      const key = normalizeCells(matrixCells(current))
        .map(([r, c]) => `${r},${c}`)
        .join(";");
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ piece: id, rotation: rot as Rotation });
      }
      current = rotateCW(current);
    }
  }
  return out;
})();

/** Varyant sayısı (test sabiti): 19. */
export const VARIANT_COUNT = 19;