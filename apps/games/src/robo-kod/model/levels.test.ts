import { describe, expect, test } from "bun:test";
import { HANDCRAFTED, generateLevel, handcraftedLevel, levelFor, levelSeed } from "./levels";
import { solvePar } from "./solver";
import type { RoboLevel, RoboMode, RoboTier } from "./types";

/** El yapımı par alanını doldur (build'de createRoboKod bunu yapar). */
function withPar(level: RoboLevel): RoboLevel {
  const solved = solvePar(level, 12);
  return { ...level, par: solved?.par ?? -1, budget: level.budget };
}

describe("levels — el yapımı set (K12)", () => {
  test("3 mod × 3 kademe: her mod×kademe 2-3 el yapımı", () => {
    const modes: RoboMode[] = ["patika", "sensor", "usta"];
    const tiers: RoboTier[] = ["kolay", "orta", "zor"];
    for (const mode of modes) {
      for (const tier of tiers) {
        const entries = HANDCRAFTED.filter((h) => h.mode === mode && h.tier === tier);
        expect(entries.length, `${mode}/${tier}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  test("handcraftedLevel: mod/tier/levelNo eşleşmesi", () => {
    expect(handcraftedLevel("patika", "kolay", 0)).not.toBeNull();
    expect(handcraftedLevel("sensor", "orta", 1)).not.toBeNull();
    expect(handcraftedLevel("patika", "kolay", 99)).toBeNull();
  });

  test("el yapımı: çipler duvar/start/flag ile çakışmaz", () => {
    for (const h of HANDCRAFTED) {
      const lvl = h.level;
      for (const [r, c] of lvl.chips) {
        expect(lvl.walls[r]![c], `${h.id} çip duvar`).toBe(0);
        expect(r === lvl.start.row && c === lvl.start.col, `${h.id} çip start`).toBe(false);
        if (lvl.flag) {
          expect(r === lvl.flag[0] && c === lvl.flag[1], `${h.id} çip bayrak`).toBe(false);
        }
      }
      if (lvl.flag) {
        const [fr, fc] = lvl.flag;
        expect(lvl.walls[fr]![fc], `${h.id} bayrak duvar`).toBe(0);
      }
    }
  });

  test("el yapımı par: her seviye çözülebilir (solver par > 0)", () => {
    for (const h of HANDCRAFTED) {
      const solved = solvePar(h.level, 14);
      expect(solved, `${h.id} çözülemedi`).not.toBeNull();
      expect(solved!.par, `${h.id} par`).toBeGreaterThanOrEqual(1);
    }
  });

  test("el yapımı bütçe: par ≤ budget (AK-4.4)", () => {
    for (const h of HANDCRAFTED) {
      const solved = solvePar(h.level, 14)!;
      expect(solved.par, `${h.id} par > budget`).toBeLessThanOrEqual(h.level.budget);
    }
  });
});

describe("levels — generator (K12/K13)", () => {
  test("determinizm: aynı tohum aynı seviye (AK-4.1)", () => {
    const a = generateLevel("patika", "kolay", 42);
    const b = generateLevel("patika", "kolay", 42);
    expect(a).toEqual(b);
    expect(a).not.toBeNull();
  });

  test("verifier: par tutarlı — solvePar yeniden hesaplar (AK-4.2)", () => {
    for (const tier of ["kolay", "orta", "zor"] as RoboTier[]) {
      const level = generateLevel("patika", tier, 7)!;
      expect(level).not.toBeNull();
      const solved = solvePar(level, 14);
      expect(solved).not.toBeNull();
      expect(solved!.par, `par ${tier}`).toBe(level.par);
      expect(level.par).toBeLessThanOrEqual(level.budget);
    }
  });

  test("çözülebilirlik matrisi: 3 kademe × 8 tohum (AK-4.3 mini)", () => {
    for (const tier of ["kolay", "orta", "zor"] as RoboTier[]) {
      for (const seed of [1, 2, 3, 5, 7, 9, 11, 13]) {
        const level = generateLevel("patika", tier, seed);
        expect(level, `${tier} seed=${seed} null`).not.toBeNull();
        const solved = solvePar(level!, 14);
        expect(solved, `${tier} seed=${seed} çözülemedi`).not.toBeNull();
        expect(level!.par, `${tier} seed=${seed} par`).toBe(solved!.par);
      }
    }
  });

  test("bayrak: sensor/usta orta+zor'da bayrak yerleşir", () => {
    const level = generateLevel("sensor", "orta", 21);
    expect(level).not.toBeNull();
    expect(level!.flag).not.toBeNull();
  });

  test("levelSeed: formül deterministik", () => {
    expect(levelSeed(1000, 5, 0)).toBe(levelSeed(1000, 5, 0));
    expect(levelSeed(1000, 5, 0)).not.toBe(levelSeed(1000, 5, 1));
  });

  test("levelFor: el yapımı öncelikli", () => {
    const hand = levelFor("patika", "kolay", 0, 1000);
    expect(hand).not.toBeNull();
    expect(hand!.chips).toEqual(handcraftedLevel("patika", "kolay", 0)!.chips);
  });
});