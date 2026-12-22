/**
 * DesenÇarkı puzzle sözleşmesi (RED → GREEN) — revize R2: 3 kademe (2/3/4 ışın).
 *
 * Garanti: `generatePuzzle` çözümden geriye üretir → `isSolved(puzzle, solution)`
 * her zaman true; `isSolved(puzzle, initial)` her zaman false (başlangıç karışık).
 * Tuzak (K11 — R2): kolay tuzaksız; orta K+G yanar (D yanmaz), zor K+G+D yanar (B yanmaz).
 */
import { describe, expect, test } from "bun:test";
import {
  TIER_RULES,
  generatePuzzle,
  hintRing,
  isRayComplete,
  isSolved,
  mulberry32,
  rayCompleteMask,
  rayRingMask,
  raySlot,
  ringComplete,
  rotate,
  slotShape,
  slotsFor,
  type DesenTier,
  type Puzzle,
  type ShapeId,
} from "./puzzle";
import { SHAPES } from "./shapes";

const TIERS: DesenTier[] = ["kolay", "orta", "zor"];

function manual(): Puzzle {
  const ring: ShapeId[] = [
    "daire",
    "kare",
    "kare",
    "kare",
    "daire",
    "kare",
    "kare",
    "kare",
  ];
  return {
    tier: "kolay",
    rings: 2,
    rays: ["kuzey"],
    slots: [8, 8],
    shapes: [[...ring], [...ring]],
    targets: { kuzey: "daire", guney: "ucgen", dogu: "kare", bati: "elmas" },
    solution: [0, 0],
    traps: [null, null],
    initial: [1, 1],
  };
}

describe("DesenÇarkı üretim — AK-1.1", () => {
  test("yuva sayıları 8·(i+2) — yoğun halkalar (K5)", () => {
    expect([0, 1, 2, 3].map(slotsFor)).toEqual([16, 24, 32, 40]);
  });

  test("kademe profili: 2/3/4 ışın, 3/3/4 halka (K3/K4 — R2)", () => {
    expect(TIER_RULES.kolay).toEqual({ rings: 3, rays: ["kuzey", "guney"], trap: false });
    expect(TIER_RULES.orta).toEqual({
      rings: 3,
      rays: ["kuzey", "guney", "dogu"],
      trap: true,
    });
    expect(TIER_RULES.zor).toEqual({
      rings: 4,
      rays: ["kuzey", "guney", "dogu", "bati"],
      trap: true,
    });
  });

  for (const tier of TIERS) {
    test(`${tier}: 1000 seed çözülebilir, başlangıç çözülmemiş`, () => {
      const rules = TIER_RULES[tier];
      for (let seed = 1; seed <= 1000; seed++) {
        const puzzle = generatePuzzle(tier, mulberry32(seed));
        expect(puzzle.shapes).toHaveLength(rules.rings);
        expect(puzzle.rays).toEqual([...rules.rays]);
        expect(puzzle.slots).toEqual(
          Array.from({ length: rules.rings }, (_, i) => slotsFor(i)),
        );
        expect(puzzle.solution).toHaveLength(rules.rings);
        expect(puzzle.traps).toHaveLength(rules.rings);
        puzzle.shapes.forEach((ring, i) => {
          expect(ring).toHaveLength(puzzle.slots[i]!);
          for (const shape of ring) expect(SHAPES).toContain(shape);
        });
        expect(isSolved(puzzle, puzzle.solution)).toBe(true);
        expect(isSolved(puzzle, puzzle.initial)).toBe(false);
      }
    });
  }

  test("aynı seed aynı bulmacayı üretir", () => {
    const a = generatePuzzle("zor", mulberry32(42));
    const b = generatePuzzle("zor", mulberry32(42));
    expect(a.shapes).toEqual(b.shapes);
    expect(a.solution).toEqual(b.solution);
    expect(a.traps).toEqual(b.traps);
    expect(a.initial).toEqual(b.initial);
  });
});

describe("tuzak — AK-1.6 (K11 — R2)", () => {
  test("kolay: tuzak yok (K+G, tuzaksız onboarding)", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const p = generatePuzzle("kolay", mulberry32(seed));
      expect(p.traps).toEqual([null, null, null]);
    }
  });

  const cases: Array<{
    tier: DesenTier;
    complete: number;
  }> = [
    { tier: "orta", complete: 2 },
    { tier: "zor", complete: 3 },
  ];

  for (const { tier, complete } of cases) {
    test(`${tier}: tuzakta ilk ${complete} ışın yanar, son ışın yanmaz`, () => {
      for (let seed = 1; seed <= 50; seed++) {
        const p = generatePuzzle(tier, mulberry32(seed));
        expect(p.traps.every((t) => t !== null)).toBe(true);
        const trapped = [...(p.traps as number[])];
        const mask = rayCompleteMask(p, trapped);
        expect(mask.slice(0, complete)).toEqual(Array(complete).fill(true));
        expect(mask[complete]).toBe(false);
        expect(isSolved(p, trapped)).toBe(false);
        for (const ray of p.rays) {
          expect(rayRingMask(p, trapped, ray)).toHaveLength(p.rings);
        }
      }
    });
  }

  test("tuzak dönüşü çözümden farklı (ψ ≠ φ)", () => {
    const p = generatePuzzle("orta", mulberry32(3));
    p.traps.forEach((t, i) => {
      expect(t).not.toBeNull();
      expect(t).not.toBe(p.solution[i]);
    });
  });
});

describe("dönüş kuralı — AK-1.2", () => {
  test("slotShape = ring[(slot + rot) % n]", () => {
    const p = manual();
    expect(slotShape(p, [0, 0], 0, 0)).toBe("daire");
    expect(slotShape(p, [0, 0], 0, 4)).toBe("daire");
    expect(slotShape(p, [1, 0], 0, 0)).toBe("kare");
    expect(slotShape(p, [7, 0], 0, 0)).toBe("kare");
    expect(slotShape(p, [4, 0], 0, 0)).toBe("daire");
  });

  test("+n dönüş başlangıca döner; rotate halka moduna saygılı", () => {
    const p = generatePuzzle("orta", mulberry32(7));
    expect(rotate(p.initial, 0, p.slots[0]!, p.slots[0]!)).toEqual(p.initial);
    const left = rotate(p.initial, 1, -1, p.slots[1]!);
    const right = rotate(left, 1, 1, p.slots[1]!);
    expect(right[1]).toBe(p.initial[1]);
  });

  test("ışın yuvaları: K 0, D n/4, G n/2, B 3n/4", () => {
    const n = 32;
    expect(raySlot("kuzey", n)).toBe(0);
    expect(raySlot("dogu", n)).toBe(n / 4);
    expect(raySlot("guney", n)).toBe(n / 2);
    expect(raySlot("bati", n)).toBe((3 * n) / 4);
  });
});

describe("ışın kontrolü — AK-1.3", () => {
  test("manual: kuzey ışını dönüş 0'da tam, 1'de değil", () => {
    const p = manual();
    expect(isRayComplete(p, [0, 0], "kuzey")).toBe(true);
    expect(isRayComplete(p, [1, 0], "kuzey")).toBe(false);
    expect(isSolved(p, [0, 0])).toBe(true);
    expect(isSolved(p, [1, 0])).toBe(false);
  });

  test("segment maskesi halka-halka doğruluk verir", () => {
    const p = manual();
    expect(rayRingMask(p, [0, 0], "kuzey")).toEqual([true, true]);
    expect(rayRingMask(p, [1, 0], "kuzey")).toEqual([false, true]);
  });

  test("çok ışınlı kademede çözüm tüm ışınları yakar", () => {
    const p = generatePuzzle("zor", mulberry32(3));
    expect(rayCompleteMask(p, p.solution)).toEqual([true, true, true, true]);
    expect(p.rays).toHaveLength(4);
    expect(rayCompleteMask(p, p.initial).some((v) => !v)).toBe(true);
  });
});

describe("halka tamamlama / ipucu hedefi", () => {
  test("ringComplete yalnız hedef ışınlarda doğru olanı işaretler", () => {
    const p = manual();
    expect(ringComplete(p, [0, 0], 0)).toBe(true);
    expect(ringComplete(p, [1, 0], 0)).toBe(false);
  });

  test("hintRing ilk eksik halkayı verir; çözümde null", () => {
    const p = manual();
    expect(hintRing(p, [0, 0])).toBeNull();
    expect(hintRing(p, [1, 0])).toBe(0);
  });
});
