import { describe, expect, test } from "bun:test";
import {
  evaluate,
  evalExpression,
  generatePuzzle,
  isSolved,
  mulberry32,
  readerSlot,
  readerValue,
  raySlot,
  rotate,
} from "./puzzle";
import { slotsFor, TIER_RULES } from "./tiers";
import type { DenkMode, DenkSlot, DenkTier } from "./types";

const MODES: readonly DenkMode[] = ["denklem", "cark", "isin"];
const TIERS: readonly DenkTier[] = ["kolay", "orta", "zor"];

function num(value: number): DenkSlot {
  return { kind: "number", value };
}
function op(symbol: "+" | "-"): DenkSlot {
  return { kind: "op", op: symbol };
}

describe("Denkilit — kadran çekirdeği, üretim, değerlendirme (K2/K4/K28)", () => {
  test("AK-28.1: mod/kademe yapısı (denklem/cark/isin)", () => {
    const expected = {
      denklem: { rings: [3, 4, 5], readers: [1, 1, 1] },
      cark: { rings: [5, 7, 7], readers: [1, 1, 1] },
      isin: { rings: [3, 3, 4], readers: [2, 3, 4] },
    } as const;
    for (const mode of MODES) {
      TIERS.forEach((tier, ti) => {
        const p = generatePuzzle(mode, tier, mulberry32(11 + ti * 7));
        expect(p.rings).toBe(expected[mode].rings[ti]!);
        expect(p.readers).toHaveLength(expected[mode].readers[ti]!);
        expect(p.slots).toHaveLength(p.rings);
        expect(p.cells).toHaveLength(p.rings);
        for (let r = 0; r < p.rings; r++) {
          expect(p.slots[r]).toBe(slotsFor(mode, r));
          expect(p.cells[r]).toHaveLength(p.slots[r]!);
          if (mode === "cark") {
            const kind = r % 2 === 0 ? "number" : "op";
            expect(p.cells[r]!.every((c) => c.kind === kind)).toBe(true);
          } else {
            expect(p.cells[r]!.every((c) => c.kind === "number")).toBe(true);
          }
        }
        if (mode === "denklem") {
          expect(p.solutionOps).toHaveLength(p.rings - 1);
          expect(p.initialOps).toHaveLength(p.rings - 1);
        } else {
          expect(p.solutionOps).toHaveLength(0);
          expect(p.initialOps).toHaveLength(0);
        }
      });
    }
    // denklem: Kolay çözüm işaretleri hep "+", Zor'da en az bir "−".
    for (let seed = 1; seed <= 15; seed++) {
      expect(
        generatePuzzle("denklem", "kolay", mulberry32(seed)).solutionOps.every((o) => o === "+"),
      ).toBe(true);
      expect(
        generatePuzzle("denklem", "zor", mulberry32(seed)).solutionOps.some((o) => o === "-"),
      ).toBe(true);
    }
    // cark: Zor çözüm ifadesinde en az bir "−" (pencere işaret yuvaları).
    for (let seed = 1; seed <= 15; seed++) {
      const p = generatePuzzle("cark", "zor", mulberry32(seed));
      const windowOps = p.cells
        .map((ring, r) => ring[p.solution[r]!]!)
        .filter((c): c is { kind: "op"; op: "+" | "-" } => c.kind === "op");
      expect(windowOps.some((c) => c.op === "-")).toBe(true);
    }
    // isin: ışın yönleri/operatörleri + yuvalar 8/12/16/20.
    expect(generatePuzzle("isin", "kolay", mulberry32(1)).readers.map((r) => [r.dir, r.op])).toEqual([
      ["kuzey", "+"],
      ["guney", "-"],
    ]);
    expect(generatePuzzle("isin", "orta", mulberry32(1)).readers.map((r) => r.dir)).toEqual([
      "kuzey",
      "guney",
      "dogu",
    ]);
    expect(generatePuzzle("isin", "zor", mulberry32(1)).readers.map((r) => [r.dir, r.op])).toEqual([
      ["kuzey", "+"],
      ["guney", "-"],
      ["dogu", "+"],
      ["bati", "-"],
    ]);
    expect(generatePuzzle("isin", "kolay", mulberry32(1)).slots).toEqual([8, 12, 16]);
    expect(generatePuzzle("isin", "zor", mulberry32(1)).slots).toEqual([8, 12, 16, 20]);
    expect(Object.keys(TIER_RULES)).toEqual(["denklem", "cark", "isin"]);
  });

  test("AK-28.2: tersine üretim — çözüm dönüşleri + işaretler tüm hedefleri tutar, hedefler pozitif", () => {
    for (const mode of MODES) {
      for (const tier of TIERS) {
        for (let seed = 1; seed <= 20; seed++) {
          const p = generatePuzzle(mode, tier, mulberry32(seed * 31 + 3));
          const tag = `${mode}/${tier}/${seed}`;
          for (const r of p.readers) expect(r.target, tag).toBeGreaterThan(0);
          expect(isSolved(p, p.solution, p.solutionOps), tag).toBe(true);
          const { values, matched } = evaluate(p, p.solution, p.solutionOps);
          expect(matched.every(Boolean), tag).toBe(true);
          values.forEach((v, i) => expect(v).toBe(p.readers[i]!.target));
        }
      }
    }
  });

  test("AK-1.3: ifade soldan sağa değerlendirilir; ara negatif serbest", () => {
    expect(evalExpression([num(9), op("-"), num(4), op("+"), num(3)])).toBe(8);
    expect(evalExpression([num(3), op("-"), num(6), op("+"), num(10)])).toBe(7);
    expect(evalExpression([num(4), op("-"), num(9)])).toBe(-5);
    expect(evalExpression([num(12), op("+"), num(0)])).toBe(12);
    // denklem: işaretler `ops` dizisinden gelir.
    const reader = { kind: "window" as const, dir: "kuzey" as const, op: "expr" as const, target: 0 };
    const cells = [[num(3)], [num(4)]];
    expect(readerValue("denklem", reader, cells, [0, 0], ["+"])).toBe(7);
    expect(readerValue("denklem", reader, cells, [0, 0], ["-"])).toBe(-1);
  });

  test("AK-1.4: isin yuva hizası + cark operatör halkası ifadeyi değiştirir", () => {
    expect(raySlot("kuzey", 8)).toBe(0);
    expect(raySlot("dogu", 8)).toBe(2);
    expect(raySlot("guney", 8)).toBe(4);
    expect(raySlot("bati", 8)).toBe(6);
    expect(readerSlot("isin", "guney", 16, 0)).toBe(8);
    expect(readerSlot("cark", "kuzey", 10, 3)).toBe(3);

    // cark: sayı · op · sayı; op halkası dönünce ifade değeri değişir.
    const reader = { kind: "window" as const, dir: "kuzey" as const, op: "expr" as const, target: 0 };
    const cells = [[num(5)], [op("+"), op("-")], [num(2)]];
    expect(readerValue("cark", reader, cells, [0, 0, 0])).toBe(7);
    expect(readerValue("cark", reader, cells, [0, 1, 0])).toBe(3);

    const p = generatePuzzle("isin", "zor", mulberry32(5));
    const before = evaluate(p, p.solution).values;
    const moved = rotate(p.solution, 0, 1, p.slots[0]!);
    const after = evaluate(p, moved).values;
    expect(after.some((v, i) => v !== before[i])).toBe(true);
  });

  test("AK-1.5: isin Orta/Zor ψ çeldirici — son ışın dışı tutar, son ışın tutmaz", () => {
    for (const tier of ["orta", "zor"] as const) {
      let anyTrap = false;
      for (let seed = 1; seed <= 20; seed++) {
        const p = generatePuzzle("isin", tier, mulberry32(seed * 17));
        const tag = `${tier}/${seed}`;
        expect(p.traps, tag).toHaveLength(p.rings);
        if (!p.traps.some((t) => t !== null)) continue;
        anyTrap = true;
        const trapRot = p.traps.map((t, r) => t ?? p.solution[r]!);
        expect(isSolved(p, trapRot), tag).toBe(false);
        const { matched } = evaluate(p, trapRot);
        expect(matched.slice(0, -1).every(Boolean), tag).toBe(true);
        expect(matched[matched.length - 1], tag).toBe(false);
      }
      expect(anyTrap, tier).toBe(true);
    }
    const kolay = generatePuzzle("isin", "kolay", mulberry32(3));
    expect(kolay.traps.every((t) => t === null)).toBe(true);
  });

  test("AK-1.6: determinizm + başlangıç çözülmemiş", () => {
    for (const mode of MODES) {
      for (const tier of TIERS) {
        for (let seed = 1; seed <= 20; seed++) {
          const a = generatePuzzle(mode, tier, mulberry32(seed));
          const b = generatePuzzle(mode, tier, mulberry32(seed));
          expect(a).toEqual(b);
          expect(isSolved(a, a.initial, a.initialOps), `${mode}/${tier}/${seed}`).toBe(false);
        }
      }
    }
  });

  test("AK-1.7: dönüş sarma + geçersiz indeks", () => {
    expect(rotate([0, 0], 0, 3, 6)).toEqual([3, 0]);
    expect(rotate([0, 0], 0, -4, 6)).toEqual([2, 0]);
    expect(rotate([1, 2], 1, 6, 6)).toEqual([1, 2]);
    expect(rotate([1, 2], 5, 1, 6)).toEqual([1, 2]);
    expect(rotate([1, 2], -1, 1, 6)).toEqual([1, 2]);
  });
});
