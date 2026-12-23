import { describe, expect, test } from "bun:test";
import { Rng } from "./rng";
import {
  applyZincirHint,
  clearZincirHint,
  createZincir,
  selectZincir,
  solveMaze,
  toZincirSnapshot,
  undoZincir,
  zincirHintPath,
  type ZincirState,
} from "./zincir";
import type { ZincirCell } from "./types";

/** 3×3 dama deseni: çift indeksler sayı, tek indeksler operatör. */
function cells3x3(): ZincirCell[] {
  return [
    { kind: "number", value: 2 },
    { kind: "operator", op: "add" },
    { kind: "number", value: 3 },
    { kind: "operator", op: "sub" },
    { kind: "number", value: 4 },
    { kind: "operator", op: "add" },
    { kind: "number", value: 1 },
    { kind: "operator", op: "sub" },
    { kind: "number", value: 6 },
  ];
}

function mazeState(over: Partial<ZincirState> = {}): ZincirState {
  return {
    mode: "zincir",
    tier: "zor",
    levelNo: 0,
    phase: "playing",
    cols: 3,
    rows: 3,
    cells: cells3x3(),
    target: 5, // 2 + 3 (0 → 1 → 2)
    path: [],
    accumulator: null,
    clicks: 0,
    par: 3,
    clickLimit: 6,
    score: 0,
    lastGain: 0,
    stars: 0,
    hintPath: null,
    hintUsedThisStep: false,
    wrongFlash: 0,
    history: [],
    ...over,
  };
}

describe("İşlem Zinciri — matris labirenti üretim (K24)", () => {
  test("kademe = matris boyutu — Kolay 3×3, Orta 4×4, Zor 6×6; tıklama payı par+4/+2/+1", () => {
    const expected = {
      kolay: { size: 3, margin: 4 },
      orta: { size: 4, margin: 2 },
      zor: { size: 6, margin: 1 },
    } as const;
    for (const tier of ["kolay", "orta", "zor"] as const) {
      const { size, margin } = expected[tier];
      const s = createZincir(tier, 0, new Rng(7));
      expect(s.cols).toBe(size);
      expect(s.rows).toBe(size);
      expect(s.cells).toHaveLength(size * size);
      let numbers = 0;
      let ops = 0;
      for (let i = 0; i < s.cells.length; i++) {
        const r = Math.floor(i / size);
        const c = i % size;
        const cell = s.cells[i]!;
        if ((r + c) % 2 === 0) {
          expect(cell.kind).toBe("number");
          numbers++;
        } else {
          expect(cell.kind).toBe("operator");
          ops++;
        }
      }
      expect(numbers).toBe(Math.ceil((size * size) / 2));
      expect(ops).toBe(Math.floor((size * size) / 2));
      if (size === 6) {
        for (let r = 0; r < 6; r++) {
          let rowNumbers = 0;
          let colNumbers = 0;
          for (let c = 0; c < 6; c++) {
            if (s.cells[r * 6 + c]!.kind === "number") rowNumbers++;
            if (s.cells[c * 6 + r]!.kind === "number") colNumbers++;
          }
          expect(rowNumbers).toBe(3);
          expect(colNumbers).toBe(3);
        }
      }
      expect(s.par).toBeGreaterThanOrEqual(3);
      expect(s.clickLimit).toBe(s.par + margin);
      expect(s.target).toBeGreaterThanOrEqual(
        tier === "kolay" ? 8 : tier === "orta" ? 14 : 28,
      );
      expect(s.path).toEqual([]);
      expect(s.accumulator).toBeNull();
      expect(zincirHintPath(s)).not.toBeNull();
    }
  });

  test("K24: dönüşler her kademede serbesttir (tek matris mantığı)", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      const s = mazeState({ tier, target: 99, clickLimit: 30 });
      let cur = selectZincir(selectZincir(selectZincir(s, 0), 1), 2);
      cur = selectZincir(cur, 5); // 1. dönüş
      expect(cur.path).toEqual([0, 1, 2, 5]);
      cur = selectZincir(cur, 8); // düz
      cur = selectZincir(cur, 7); // 2. dönüş
      expect(cur.path).toEqual([0, 1, 2, 5, 8, 7]);
    }
  });

  test("determinizm: aynı tohum aynı matris ve hedef", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      expect(createZincir(tier, 0, new Rng(42))).toEqual(
        createZincir(tier, 0, new Rng(42)),
      );
    }
  });

  test("ipucu yolu her tohumda çözüme ulaşır (3 kademe × 20 tohum)", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (let seed = 1; seed <= 20; seed++) {
        let s = createZincir(tier, 0, new Rng(seed));
        const solution = zincirHintPath(s);
        expect(solution, `${tier}/seed ${seed}`).not.toBeNull();
        expect(solution!.length).toBe(s.par);
        for (const idx of solution!) s = selectZincir(s, idx);
        expect(s.phase, `${tier}/seed ${seed}`).toBe("victory");
        expect(s.accumulator).toBe(s.target);
        expect(s.clicks).toBe(s.par);
        expect(s.stars).toBe(3);
      }
    }
  });
});

describe("İşlem Zinciri — oynanış (K21/K23/K24)", () => {
  test("sayı → komşu operatör → komşu sayı: akümülatör güncellenir, hedefte zafer", () => {
    const s = mazeState();
    const a = selectZincir(s, 1);
    expect(a).toBe(s);
    const b = selectZincir(s, 0);
    expect(b.path).toEqual([0]);
    expect(b.accumulator).toBe(2);
    expect(b.clicks).toBe(1);
    const c = selectZincir(b, 4);
    expect(c.path).toEqual([0]);
    expect(c.clicks).toBe(1);
    const d = selectZincir(b, 1);
    expect(d.path).toEqual([0, 1]);
    expect(d.clicks).toBe(2);
    const win = selectZincir(d, 2);
    expect(win.phase).toBe("victory");
    expect(win.accumulator).toBe(5);
    expect(win.clicks).toBe(3);
    expect(win.stars).toBe(3);
    expect(win.score).toBe(10 + (6 - 3) * 5);
  });

  test("K23: çıkarma işaretlidir (tıklama sırası sonucu belirler); ziyaret tekrarı yok", () => {
    const s = mazeState({ target: 2 });
    const a = selectZincir(selectZincir(s, 4), 3); // 4 −
    const win = selectZincir(a, 0); // 4 − 2 = 2 → zafer
    expect(win.phase).toBe("victory");
    expect(win.accumulator).toBe(2);

    const rev = mazeState({ target: 99, clickLimit: 10 });
    const b = selectZincir(selectZincir(rev, 0), 3); // 2 −
    const neg = selectZincir(b, 4); // 2 − 4 = −2
    expect(neg.phase).toBe("playing");
    expect(neg.accumulator).toBe(-2);
    const plus = selectZincir(selectZincir(neg, 5), 8); // −2 + 6 = 4
    expect(plus.accumulator).toBe(4);

    const x = selectZincir(selectZincir(s, 0), 1);
    const revisit = selectZincir(x, 0);
    expect(revisit).toBe(x);
  });

  test("AK-22.4: geri alma 1 tık yakar ve son hücreyi geri alır", () => {
    const s = mazeState();
    const started = selectZincir(s, 0);
    const op = selectZincir(started, 1);
    const undone = undoZincir(op);
    expect(undone.path).toEqual([0]);
    expect(undone.accumulator).toBe(2);
    expect(undone.clicks).toBe(3);
    const empty = undoZincir(undone);
    expect(empty.path).toEqual([]);
    expect(empty.accumulator).toBeNull();
    expect(empty.clicks).toBe(4);
    expect(undoZincir(empty).clicks).toBe(4);
  });

  test("tıklama sınırı dolunca hedefe ulaşılmadıysa kayıp; deadEnd doğru işaretlenir", () => {
    const s = mazeState({ target: 99, clickLimit: 3 });
    let cur = s;
    for (const idx of [0, 1, 2]) cur = selectZincir(cur, idx);
    expect(cur.clicks).toBe(3);
    expect(cur.phase).toBe("gameover");

    const stuck = selectZincir(selectZincir(s, 0), 1);
    const snap = toZincirSnapshot({ ...stuck, clickLimit: 4, clicks: 3 });
    expect(snap.deadEnd).toBe(true);
    expect(snap.hintAvailable).toBe(false);
  });

  test("ipucu: uygulanınca adım hakkı tüketilir, temizlenince kalkar; bütçe yetmezse null", () => {
    const s = mazeState();
    const path = zincirHintPath(s);
    expect(path).toEqual([0, 1, 2]);
    const hinted = applyZincirHint(s, path!);
    expect(hinted.hintPath).toEqual(path);
    expect(hinted.hintUsedThisStep).toBe(true);
    expect(clearZincirHint(hinted).hintPath).toBeNull();

    const tight = mazeState({ target: 99, clicks: 2, clickLimit: 3 });
    expect(zincirHintPath(tight)).toBeNull();
  });

  test("solveMaze ara durumdan devam eder (komşuluk ve ziyaret kuralına uyar)", () => {
    const s = mazeState();
    const started = selectZincir(s, 0);
    const rest = solveMaze(s.cells, s.cols, s.target, started.path, started.accumulator, 4);
    expect(rest).toEqual([1, 2]);
  });
});
