/**
 * DesenÇarkı ipuçları sözleşmesi — AK-1.5.
 *
 * - `halka-goster` (1 coin): bir eksik halkayı çözüm dönüşüne getirir.
 * - `eksen-goster` (2 coin): eksik ışın varken kullanılabilir; modül önizleme açar.
 */
import { describe, expect, test } from "bun:test";
import {
  HINT_COSTS,
  applyHalkaGoster,
  canEksenGoster,
  canHalkaGoster,
  hintAxis,
} from "./hints";
import {
  generatePuzzle,
  isSolved,
  mulberry32,
  ringComplete,
  type DesenTier,
  type Puzzle,
  type ShapeId,
} from "./puzzle";

const TIERS: DesenTier[] = ["kolay", "orta", "zor", "uzman"];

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

describe("DesenÇarkı ipuçları", () => {
  test("maliyetler: halka 1 coin, eksen 2 coin", () => {
    expect(HINT_COSTS).toEqual({ "halka-goster": 1, "eksen-goster": 2 });
  });

  test("halka-goster bir halkayı çözer", () => {
    const p = manual();
    expect(canHalkaGoster(p, p.initial)).toBe(true);
    const once = applyHalkaGoster(p, p.initial);
    expect(once).not.toBeNull();
    expect(once![0]).toBe(p.solution[0]!);
    expect(ringComplete(p, once!, 0)).toBe(true);
    expect(isSolved(p, once!)).toBe(false); // yalnız bir halka düzeldi
    const twice = applyHalkaGoster(p, once!);
    expect(twice).not.toBeNull();
    expect(isSolved(p, twice!)).toBe(true);
  });

  test("çözülmüşte halka-goster kullanılamaz", () => {
    const p = manual();
    expect(canHalkaGoster(p, p.solution)).toBe(false);
    expect(applyHalkaGoster(p, p.solution)).toBeNull();
  });

  test("eksen-goster eksik ışın varken açık; çözümde kapalı", () => {
    const p = generatePuzzle("uzman", mulberry32(11));
    expect(canEksenGoster(p, p.initial)).toBe(true);
    expect(canEksenGoster(p, p.solution)).toBe(false);
  });

  test("hintAxis ilk eksik ışını verir", () => {
    const p = generatePuzzle("zor", mulberry32(5));
    expect(hintAxis(p, p.solution)).toBeNull();
    const axis = hintAxis(p, p.initial);
    expect(axis).not.toBeNull();
    expect(p.rays).toContain(axis!);
  });

  test("her kademede halka ipuçları çözüme götürür", () => {
    for (const tier of TIERS) {
      const p = generatePuzzle(tier, mulberry32(99));
      let rotations = [...p.initial];
      for (;;) {
        const next = applyHalkaGoster(p, rotations);
        if (next === null) break;
        rotations = next;
      }
      expect(isSolved(p, rotations)).toBe(true);
    }
  });
});
