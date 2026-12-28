/**
 * board — hücre ızgarası geometrisi (SPEC UC-2, K4; SAF).
 *
 * Yerleştirme yalnız sınır + çakışma kontrolü yapar (hücre bazlı doğru/yanlış
 * ışığı YOK; onay mandalla). Rotasyon komutu yoktur — hücreler seçilen makara
 * adayının normalize ızgarasından gelir.
 */
import { type PieceCells, variantCells } from "./pieces";
import type { PlacedPiece, TetroPlaceError } from "./types";

/** Hücre anahtarı ("r,c"). */
export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

/** Normalize hücreleri (row, col) ofsetiyle mutlak hücrelere çevir. */
export function cellsAt(
  cells: PieceCells,
  row: number,
  col: number,
): [number, number][] {
  return cells.map(([r, c]) => [row + r, col + c] as [number, number]);
}

/**
 * Yerleşim kontrolü: önce sınır, sonra çakışma.
 * @returns hata kategorisi; geçerliyse null.
 */
export function canPlace(
  boardSize: number,
  cells: PieceCells,
  row: number,
  col: number,
  occupied: ReadonlySet<string>,
): TetroPlaceError | null {
  for (const [r, c] of cells) {
    const rr = row + r;
    const cc = col + c;
    if (rr < 0 || cc < 0 || rr >= boardSize || cc >= boardSize) {
      return "out-of-bounds";
    }
  }
  for (const [r, c] of cells) {
    if (occupied.has(cellKey(row + r, col + c))) return "collision";
  }
  return null;
}

/** Yerleşik parçanın mutlak hücreleri (rotation seçili adaydan gelir). */
export function pieceCells(piece: PlacedPiece): [number, number][] {
  return cellsAt(variantCells({ piece: piece.piece, rotation: piece.rotation }), piece.row, piece.col);
}

/** Yerleşik parçaların kapladığı hücre anahtarı kümesi. */
export function placedOccupancy(placed: readonly PlacedPiece[]): Set<string> {
  const occ = new Set<string>();
  for (const piece of placed) {
    for (const [r, c] of pieceCells(piece)) occ.add(cellKey(r, c));
  }
  return occ;
}