import { describe, expect, test } from "bun:test";
import {
  TETRO_MODES,
  TETRO_TIERS,
  TETRO_TIER_RULES,
  isTetroMode,
  isTetroTier,
} from "./tiers";

describe("tetro-slot tiers — kademe kuralları (K5/K6)", () => {
  test("3 mod, 3 kademe", () => {
    expect(TETRO_MODES).toEqual(["siluet", "sayim", "sira"]);
    expect(TETRO_TIERS).toEqual(["kolay", "orta", "zor"]);
  });

  test("kolay 5×5/3 aday · orta 5×5/4 aday · zor 6×6/5 aday", () => {
    expect(TETRO_TIER_RULES.kolay).toEqual({ boardSize: 5, candidates: 3 });
    expect(TETRO_TIER_RULES.orta).toEqual({ boardSize: 5, candidates: 4 });
    expect(TETRO_TIER_RULES.zor).toEqual({ boardSize: 6, candidates: 5 });
  });

  test("guard'lar", () => {
    expect(isTetroMode("siluet")).toBe(true);
    expect(isTetroMode("sayim")).toBe(true);
    expect(isTetroMode("sira")).toBe(true);
    expect(isTetroMode("x")).toBe(false);
    expect(isTetroTier("kolay")).toBe(true);
    expect(isTetroTier("zor")).toBe(true);
    expect(isTetroTier("uzman")).toBe(false);
    expect(isTetroTier(5)).toBe(false);
  });
});