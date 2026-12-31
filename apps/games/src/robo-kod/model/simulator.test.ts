import { describe, expect, test } from "bun:test";
import {
  flatten,
  isSolved,
  isWall,
  runProgram,
  sensorTrue,
  step,
} from "./simulator";
import type { Program, RoboLevel, RoboRun, Tile } from "./types";

/** 5×5 boş tahta. */
function board(
  walls: number[][] | null = null,
  chips: ReadonlyArray<readonly [number, number]> = [],
  flag: readonly [number, number] | null = null,
): RoboLevel {
  const gridN = 5;
  return {
    gridN,
    walls:
      walls ??
      Array.from({ length: gridN }, () => Array.from({ length: gridN }, () => 0)),
    chips,
    flag,
    start: { row: 2, col: 2, facing: 1 }, // → doğuya bakıyor
    budget: 10,
    par: 1,
  };
}

function run(level: RoboLevel, program: Program): RoboRun {
  return runProgram(level, program, level.start);
}

const fwd = { kind: "move", dir: "fwd" } as const;
const back = { kind: "move", dir: "back" } as const;
const left = { kind: "turn", dir: "left" } as const;
const right = { kind: "turn", dir: "right" } as const;

describe("simulator — yön modeli (K2)", () => {
  test("İLERİ: facing yönünde 1 hücre", () => {
    const r = run(board(), [fwd]);
    expect(r.col).toBe(3);
    expect(r.row).toBe(2);
    expect(r.facing).toBe(1);
  });

  test("DÖN SAĞ/SOL: 90° — facing değişir, hücre sabit", () => {
    const r = run(board(), [right, left]);
    expect(r.col).toBe(2);
    expect(r.row).toBe(2);
    expect(r.facing).toBe(1); // sağ → 1, sol → 0+1? sağ(1)→sol(0)... başlangıç 1: sağ→2, sol→1
    // sağ(1→2) + sol(2→1) = 1
  });

  test("GERİ: baktığın yön −1 hücre — facing SABİT (K2)", () => {
    const r = run(board(), [back]);
    expect(r.col).toBe(1);
    expect(r.facing).toBe(1); // facing sabit kalır
  });

  test("duvar önünde İLERİ: DURUR — hücre değişmez, komut devam eder", () => {
    const level = board();
    level.walls[2]![3] = 1; // sağdaki hücre duvar
    const r = run(level, [fwd, fwd]);
    expect(r.col).toBe(2); // her ikisi de duvara çarptı — sabit
    expect(r.stepCount).toBe(2); // program devam etti
    expect(r.finished).toBe(true);
  });

  test("kenar: duvarın bittiği yerde döner, İLERİ kenar taşmasa da duvar sayılır", () => {
    const level = board();
    level.walls[2]![3] = 1;
    level.walls[2]![4] = 1;
    const r = run(level, [fwd, right, fwd]);
    // fwd: duvar → 2,2; right: facing 2 (aşağı); fwd: (3,2) boş → 3,2
    expect(r.col).toBe(2);
    expect(r.row).toBe(3);
    expect(r.facing).toBe(2);
  });

  test("wall kenarı: robot kenara dönerken İLERİ kenar taşarsa duvar (kenar duvar sayılır)", () => {
    const level = board();
    // Kenar: facing 1, col 4 → col 5 taşar.
    level.start = { row: 0, col: 4, facing: 1 };
    const r = run(level, [fwd]);
    expect(r.col).toBe(4);
    expect(r.facing).toBe(1);
  });
});

describe("simulator — sensörler (K5)", () => {
  test("YOL VAR: ön hücre boş → true; duvar → false; çip → false", () => {
    const level = board(null, [[2, 3]]);
    const r = runProgram(level, [], level.start);
    expect(sensorTrue(level, r, "path")).toBe(false); // ön = (2,3) çip
    const free = runProgram(level, [], { ...level.start, row: 0, col: 0 });
    expect(sensorTrue(level, free, "path")).toBe(true); // ön (0,1) boş
  });

  test("DUVAR VAR: ön hücre duvar → true", () => {
    const level = board();
    level.walls[2]![3] = 1;
    const r = runProgram(level, [], level.start);
    expect(sensorTrue(level, r, "wall")).toBe(true);
  });

  test("ÖNÜNDE HEDEF: ön hücrede alınmamış çip → true; toplanınca false", () => {
    const level = board(null, [[2, 3]]);
    const r = runProgram(level, [], level.start);
    expect(sensorTrue(level, r, "chip")).toBe(true);
    const after = runProgram(level, [fwd], level.start); // çipi topladı
    expect(sensorTrue(level, after, "chip")).toBe(false);
  });
});

describe("simulator — TEKRAR(n) (K4)", () => {
  test("TEKRAR 4: aynı komut 4 kez — duvar sınırında durur", () => {
    const r = run(board(), [
      { kind: "repeat", count: 4, body: [fwd] },
    ]);
    // 2→3→4→duvar(4)→duvar(4) — col 4'te durur
    expect(r.col).toBe(4);
  });

  test("TEKRAR duvar sınırında: 3 fwd + duvar", () => {
    const level = board();
    level.walls[2]![4] = 1; // en sağ duvar
    const r = run(level, [
      { kind: "repeat", count: 3, body: [fwd] },
    ]);
    // 2→3 (1), 3→duvar(4) durur (2), 4→duvar durur (3) → col 3
    expect(r.col).toBe(3);
  });

  test("TEKRAR iç içe: derinlik 2", () => {
    const level = board();
    const inner: Tile = { kind: "repeat", count: 2, body: [fwd] };
    const outer: Tile = { kind: "repeat", count: 2, body: [inner] };
    const r = run(level, [outer]);
    // 2 tur × (2 tur × 1) = 4 hücre: 2→3→4→duvar(4)→duvar → 4
    expect(r.col).toBe(4);
  });
});

describe("simulator — KOŞUL (K5)", () => {
  test("YOL VAR: duvara kadar git — döngü koşulla", () => {
    // Robot (2,2)→doğu; duvar (2,4)'te. YOL VAR koşulu + İLERİ:
    // adım: koşul (2,3) boş → true → İLERİ → (2,3); koşul (2,4) duvar → false → biter.
    const level = board();
    level.walls[2]![4] = 1;
    const program: Program = [
      {
        kind: "when",
        sensor: "path",
        body: [fwd],
      },
    ];
    // when bloğu TEK pass (koşul false olana kadar tekrar? — SPEC: her turdan önce
    // değerlendirilir; 0 iterasyon geçerli; gövde tek pass çalışır).
    // Tek pass = 1 komut → (2,3). Döngü kurmak için TEKRAR gerekir — ama TEKRAR
    // koşulsuz. Doğru desen: when içinde tekrar yok → tek adımlık sensör testi.
    const r = run(level, program);
    expect(r.col).toBe(3);
    expect(r.finished).toBe(true);
  });

  test("koşul false → 0 iterasyon: gövde hiç çalışmaz", () => {
    const level = board();
    level.walls[2]![3] = 1; // ön hücre duvar → path false
    const program: Program = [
      {
        kind: "when",
        sensor: "path",
        body: [fwd],
      },
    ];
    const r = run(level, program);
    expect(r.col).toBe(2); // çalışmadı
  });

  test("koşul + döngü deseni: TEKRAR içinde when (duvara kadar git)", () => {
    // level: (2,2)→doğu, duvar (2,4). TEKRAR 3 × [when path [fwd]]:
    // tur1: (2,3) path → İLERİ → 3; tur2: (2,4) duvar → skip; tur3: skip.
    const level = board();
    level.walls[2]![4] = 1;
    const program: Program = [
      {
        kind: "repeat",
        count: 3,
        body: [
          {
            kind: "when",
            sensor: "path",
            body: [fwd],
          },
        ],
      },
    ];
    const r = run(level, program);
    expect(r.col).toBe(3);
  });
});

describe("simulator — determinizm + adım sayacı (FR-2.1)", () => {
  test("aynı program aynı adım dizisi", () => {
    const level = board(null, [[2, 3]]);
    const a = runProgram(level, [fwd, right, fwd], level.start);
    const b = runProgram(level, [fwd, right, fwd], level.start);
    expect(a).toEqual(b);
  });

  test("adım sayacı: move/turn +1, blok push/pop +1", () => {
    const r = run(board(), [fwd, right]);
    expect(r.stepCount).toBe(2);
    const rep = run(board(), [{ kind: "repeat", count: 2, body: [fwd] }]);
    // body fwd ×2 + push + pop×1 + push... sayım: her komut birimi +1.
    expect(rep.stepCount).toBeGreaterThan(2);
  });
});

describe("simulator — zafer (K6/A3)", () => {
  test("tüm çipler → solved", () => {
    const level = board(null, [[2, 3]]);
    const r = run(level, [fwd]);
    expect(r.collected).toHaveLength(1);
    expect(isSolved(level, r)).toBe(true);
  });

  test("bayrak: çipler bitti + son duruş bayrakta", () => {
    const level = board(null, [], [2, 4]);
    // Çipsiz, bayrak (2,4): doğuya yürü → 3, 4 (2 adım).
    const r = run(level, [fwd, fwd]);
    expect(r.col).toBe(4);
    expect(isSolved(level, r)).toBe(true);
    const r2 = run(level, [fwd]);
    expect(r2.col).toBe(3);
    expect(isSolved(level, r2)).toBe(false);
  });

  test("bayraklı + çipler: ikisi birden", () => {
    const level = board(null, [[2, 3]], [1, 2]);
    // Başlangıç (2,2) facing 1. Çip (2,3) + bayrak (1,2).
    // İLERİ → (2,3) çip; DÖN SOL → facing 0; İLERİ → (1,3)? wall değil → 1,3. Bayrak (1,2).
    const r = run(level, [fwd, left, fwd, left, fwd]);
    expect(r.collected).toHaveLength(1);
    expect(r.row).toBe(1);
    expect(r.col).toBe(2);
    expect(isSolved(level, r)).toBe(true);
  });
});

describe("simulator — düzleştirme (flatten)", () => {
  test("iç içe bloklar tek listeye", () => {
    const flat = flatten([
      { kind: "repeat", count: 2, body: [fwd, { kind: "repeat", count: 2, body: [left] }] },
      fwd,
    ]);
    // Gövde karoları düzleşir: [fwd, (inner repeat → [left])] = 2 + 1 = 3
    expect(flat).toEqual([fwd, left, fwd]);
  });
});