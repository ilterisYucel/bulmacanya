import { describe, expect, test } from "bun:test";
import {
  TETRO_PIECES,
  TETRO_VARIANTS,
  VARIANT_COUNT,
  variantCells,
  variantKey,
} from "./pieces";
import type { TetroVariant } from "./types";

describe("tetro-slot pieces — 19 benzersiz rotasyon varyantı (K17)", () => {
  test("7 parça tanımı: her biri 4 hücre", () => {
    expect(TETRO_PIECES).toHaveLength(7);
    for (const piece of TETRO_PIECES) {
      expect(piece.cells).toHaveLength(4);
      expect(piece.anchor).toHaveLength(2);
    }
  });

  test("varyant sayısı 19: O 1 · S/Z/I 2 · T/J/L 4", () => {
    expect(VARIANT_COUNT).toBe(19);
    const byPiece: Record<string, number> = {};
    for (const v of TETRO_VARIANTS) {
      byPiece[v.piece] = (byPiece[v.piece] ?? 0) + 1;
    }
    expect(byPiece).toEqual({ S: 2, Z: 2, O: 1, I: 2, T: 4, J: 4, L: 4 });
  });

  test("her varyant 4 hücre; varyant anahtarları benzersiz", () => {
    const keys = new Set<string>();
    for (const v of TETRO_VARIANTS) {
      expect(variantCells(v)).toHaveLength(4);
      const key = variantKey(v);
      expect(keys.has(key), `${v.piece}/${v.rotation}`).toBe(false);
      keys.add(key);
    }
    expect(keys.size).toBe(VARIANT_COUNT);
  });

  test("variantCells rotasyona göre hücre ızgarası döndürür; O sabit", () => {
    // I: rot 0 yatay (tek satır), rot 1 dikey (tek sütun) — 90° çevirme ekseni değiştirir.
    const horiz = variantCells({ piece: "I", rotation: 0 });
    const vert = variantCells({ piece: "I", rotation: 1 });
    expect(horiz).toHaveLength(4);
    expect(vert).toHaveLength(4);
    expect(Math.max(...horiz.map((c) => c[0]))).toBe(0);
    expect(Math.max(...vert.map((c) => c[1]))).toBe(0);
    // O: tüm rotasyonlar aynı 2×2 blok.
    for (const rot of [0, 1, 2, 3] as const) {
      expect(variantCells({ piece: "O", rotation: rot })).toEqual(
        variantCells({ piece: "O", rotation: 0 }),
      );
    }
  });

  test("variantKey deterministik: aynı varyant aynı anahtarı", () => {
    const v: TetroVariant = { piece: "T", rotation: 1 };
    expect(variantKey(v)).toBe(variantKey({ piece: "T", rotation: 1 }));
    expect(variantKey(v)).not.toBe(variantKey({ piece: "T", rotation: 3 }));
  });
});