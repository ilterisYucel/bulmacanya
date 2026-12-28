import { describe, expect, test } from "bun:test";
import {
  canPlace,
  cellKey,
  cellsAt,
  placedOccupancy,
} from "./board";
import { variantCells } from "./pieces";
import type { PlacedPiece } from "./types";

describe("tetro-slot board — sınır/çakışma geometrisi (UC-2, AK-2.1/2.2)", () => {
  test("cellsAt: normalize hücreleri (row, col) ofsetiyle mutasyona çevirir", () => {
    const cells = variantCells({ piece: "O", rotation: 0 }); // [[0,0],[0,1],[1,0],[1,1]]
    expect(cellsAt(cells, 2, 3)).toEqual([
      [2, 3],
      [2, 4],
      [3, 3],
      [3, 4],
    ]);
  });

  test("cellKey deterministik", () => {
    expect(cellKey(2, 3)).toBe("2,3");
    expect(cellKey(0, 0)).toBe("0,0");
  });

  test("canPlace: geçerli yerleşim null döner", () => {
    const cells = variantCells({ piece: "O", rotation: 0 });
    expect(canPlace(5, cells, 0, 0, new Set())).toBeNull();
    expect(canPlace(5, cells, 3, 3, new Set())).toBeNull();
  });

  test("AK-2.1: sınır dışı → out-of-bounds", () => {
    const cells = variantCells({ piece: "O", rotation: 0 });
    expect(canPlace(5, cells, -1, 0, new Set())).toBe("out-of-bounds");
    expect(canPlace(5, cells, 0, -1, new Set())).toBe("out-of-bounds");
    expect(canPlace(5, cells, 4, 0, new Set())).toBe("out-of-bounds"); // 2 satır taşar
    expect(canPlace(5, cells, 3, 3, new Set())).toBeNull(); // son geçerli köşe
  });

  test("AK-2.2: çakışma → collision", () => {
    const cells = variantCells({ piece: "O", rotation: 0 });
    const occupied = new Set(["2,3", "2,4"]);
    expect(canPlace(5, cells, 2, 3, occupied)).toBe("collision");
    expect(canPlace(5, cells, 0, 3, occupied)).toBeNull(); // bitişik satır, çakışmasız
  });

  test("placedOccupancy: yerleşik parçaların hücre anahtarları", () => {
    const placed: PlacedPiece[] = [
      { reel: 0, piece: "O", rotation: 0, row: 1, col: 1, locked: false },
    ];
    const occ = placedOccupancy(placed);
    expect(occ.has("1,1")).toBe(true);
    expect(occ.has("1,2")).toBe(true);
    expect(occ.has("2,1")).toBe(true);
    expect(occ.size).toBe(4);
  });
});