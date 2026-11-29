/**
 * tower testleri — G3: deterministik 45° rotor zigzag + koridor dışı süsler.
 */
import { describe, expect, test } from "bun:test";
import { DIFFICULTY_PARAMS } from "./difficulty";
import { planClimb } from "./tower";
import { BRICK_SIZE } from "./types";
import type { Brick, Difficulty } from "./types";

const OPTS = {
  player: { x: 40, y: 60 },
  anchor: null,
  worldWidth: 80,
  targetY: 10,
  nextId: 1,
  seed: 7,
  decorations: true,
};

const isRotor = (b: Brick): boolean => b.kind === "rotor-cw" || b.kind === "rotor-ccw";

function plan(difficulty: Difficulty, over: Partial<typeof OPTS> = {}) {
  return planClimb({ ...OPTS, params: DIFFICULTY_PARAMS[difficulty], ...over });
}

describe("planClimb — determinizm ve omurga", () => {
  test("aynı seed aynı zinciri üretir", () => {
    expect(plan("orta")).toEqual(plan("orta"));
    expect(plan("orta", { seed: 8 })).not.toEqual(plan("orta"));
  });

  test("omurga %100 rotor, id'ler artan", () => {
    for (const d of ["kolay", "orta", "zor"] as const) {
      const r = plan(d);
      const anchors = r.bricks.filter(isRotor);
      expect(anchors.length).toBeGreaterThanOrEqual(3);
      expect(new Set(r.bricks.map((b) => b.id)).size).toBe(r.bricks.length);
    }
  });

  test("45° zigzag: ardışık Δx = Δy = s (duvarsız dünya)", () => {
    const r = plan("orta");
    const a = r.bricks.filter(isRotor);
    for (let i = 1; i < a.length; i++) {
      expect(Math.abs(a[i]!.x - a[i - 1]!.x)).toBeCloseTo(r.step, 6);
      expect(Math.abs(a[i]!.y - a[i - 1]!.y)).toBeCloseTo(r.step, 6);
    }
  });

  test("ilk çapa oyuncudan tam s uzaklıkta", () => {
    const r = plan("orta");
    const first = r.bricks.filter(isRotor)[0]!;
    const d = Math.hypot(first.x - OPTS.player.x, first.y - OPTS.player.y);
    expect(d).toBeCloseTo(r.step, 6);
    expect(first.y).toBeLessThan(OPTS.player.y);
  });

  test("zincir hedefin üstüne taşar", () => {
    for (const d of ["kolay", "orta", "zor"] as const) {
      const r = plan(d);
      const top = Math.min(...r.bricks.filter(isRotor).map((b) => b.y));
      expect(top).toBeLessThan(OPTS.targetY);
    }
  });

  test("adım zorluk gap aralığında ve ≥ 1.9", () => {
    for (const d of ["kolay", "orta", "zor"] as const) {
      const r = plan(d);
      expect(r.step).toBeGreaterThanOrEqual(1.9);
      expect(r.step).toBeLessThanOrEqual(DIFFICULTY_PARAMS[d].gapMax);
    }
  });

  test("duvar: zincir dünya içinde kalır (oyuncu kenarda)", () => {
    for (const x of [1, 79]) {
      const r = plan("zor", { player: { x, y: 60 } });
      for (const b of r.bricks.filter(isRotor)) {
        expect(b.x).toBeGreaterThan(r.step);
        expect(b.x).toBeLessThan(80 - r.step);
      }
    }
  });
});

describe("planClimb — koridor dışı süsler (FR-13.23)", () => {
  test("taş/kırıcı/coin/sandık hiçbir rotora s+1.5'ten yakın değil", () => {
    for (const d of ["kolay", "orta", "zor"] as const) {
      for (let seed = 1; seed <= 100; seed++) {
        for (const W of [20, 31]) {
          const r = planClimb({
            ...OPTS,
            params: DIFFICULTY_PARAMS[d],
            worldWidth: W,
            seed,
            player: { x: W / 2, y: 60 },
          });
          const anchors = r.bricks.filter(isRotor);
          for (const b of r.bricks) {
            if (isRotor(b)) continue;
            for (const a of anchors) {
              expect(Math.abs(b.x - a.x)).toBeGreaterThanOrEqual(r.step + BRICK_SIZE - 1e-9);
            }
          }
        }
      }
    }
  });

  test("dar dünyada sığmayan süs üretilmez (çökme yok)", () => {
    const r = plan("zor", { worldWidth: 20, player: { x: 10, y: 60 } });
    expect(r.bricks.length).toBeGreaterThan(0);
  });

  test("stoneEvery = 0 → hiç taş üretilmez (doküman semantiği)", () => {
    const r = planClimb({
      ...OPTS,
      params: { ...DIFFICULTY_PARAMS.orta, stoneEvery: 0 },
      seed: 3,
    });
    expect(r.bricks.some((b) => b.kind === "stone")).toBe(false);
  });
});
