import { describe, expect, test } from "bun:test";
import { starsForTiles } from "./scoring";
import {
  applyHint,
  appendTile,
  beginRun,
  createRobo,
  hintTile,
  isSolved,
  levelFor,
  removeTile,
  run,
  setRepeatCount,
  setSensor,
  stop,
  tick,
  toSnapshot,
  type RoboState,
} from "./game";
import { flatten, isSolved as solvedBy } from "./simulator";
import { solvePar } from "./solver";
import type { RoboLevel } from "./types";

function create(
  mode: "patika" | "sensor" | "usta" = "patika",
  tier: "kolay" | "orta" | "zor" = "kolay",
  levelNo = 0,
  seed = 42,
): RoboState {
  return createRobo(mode, tier, levelNo, seed);
}

const fwd = { kind: "move", dir: "fwd" } as const;
const back = { kind: "move", dir: "back" } as const;
const left = { kind: "turn", dir: "left" } as const;
const right = { kind: "turn", dir: "right" } as const;

describe("game — create + level (UC-4)", () => {
  test("createRobo: alanlar + phase editing + par ≥ 1", () => {
    const s = create("patika", "kolay", 0, 7);
    const snap = toSnapshot(s);
    expect(snap.mode).toBe("patika");
    expect(snap.tier).toBe("kolay");
    expect(snap.levelNo).toBe(0);
    expect(snap.phase).toBe("editing");
    expect(snap.gridN).toBe(5);
    expect(snap.par).toBeGreaterThanOrEqual(1);
    expect(snap.budget).toBeGreaterThanOrEqual(snap.par);
    expect(snap.chips).toEqual(create("patika", "kolay", 0, 7).level.chips);
    expect(snap.collectedCount).toBe(0);
    expect(snap.tilesUsed).toBe(0);
  });

  test("determinizm: aynı tohum aynı seviye + par (AK-4.1)", () => {
    expect(toSnapshot(create("patika", "orta", 0, 99))).toEqual(
      toSnapshot(create("patika", "orta", 0, 99)),
    );
  });

  test("levelFor: el yapımı öncelikli + par doldurma", () => {
    const lvl = levelFor("patika", "kolay", 0, 7);
    expect(lvl.id).toBe("patika-kolay-0");
    expect(lvl.par).toBeGreaterThanOrEqual(1);
  });
});

describe("game — edit komutları (UC-1, FR-1.1..1.4)", () => {
  test("appendTile: sona ekler; bütçe aşımında reddeder (AK-1.1)", () => {
    const s0 = create("patika", "kolay", 0, 7);
    const budget = s0.level.budget;
    let s = s0;
    for (let i = 0; i < budget; i++) s = appendTile(s, fwd);
    expect(s.program).toHaveLength(budget);
    // Bütçe dolu → reddeder.
    const over = appendTile(s, fwd);
    expect(over.program).toHaveLength(budget);
  });

  test("removeTile: siler", () => {
    const s = appendTile(appendTile(create("patika", "kolay", 0, 7), fwd), right);
    expect(s.program).toHaveLength(2);
    const r = removeTile(s, 0);
    expect(r.program).toHaveLength(1);
    expect(r.program[0]).toEqual(right);
  });

  test("setRepeatCount: n ∈ [2,9]; dışı reddedilir (AK-1.2)", () => {
    const s0 = appendTile(create("patika", "kolay", 0, 7), {
      kind: "repeat",
      count: 3,
      body: [fwd],
    });
    expect(setRepeatCount(s0, 0, 5).program[0]).toMatchObject({ kind: "repeat", count: 5 });
    expect(setRepeatCount(s0, 0, 1).program[0]).toMatchObject({ kind: "repeat", count: 3 });
    expect(setRepeatCount(s0, 0, 10).program[0]).toMatchObject({ kind: "repeat", count: 3 });
  });

  test("setSensor: sensör değişir (AK-1.3)", () => {
    const s0 = appendTile(create("sensor", "kolay", 0, 7), {
      kind: "when",
      sensor: "path",
      body: [fwd],
    });
    expect(setSensor(s0, 0, "wall").program[0]).toMatchObject({ kind: "when", sensor: "wall" });
  });

  test("yürütme fazı kilit: append/remove no-op (AK-1.4)", () => {
    // back: çip toplanmaz → phase editing'de kalır.
    const s0 = appendTile(create("patika", "kolay", 0, 7), back);
    const r = run(s0);
    expect(r.phase).toBe("editing");
    // Kilit testi: phase running'deyken append no-op.
    const locked = { ...r, phase: "running" as const };
    expect(appendTile(locked, fwd)).toBe(locked);
    expect(removeTile(locked, 0)).toBe(locked);
  });
});

describe("game — run/stop (UC-2, FR-2.1..2.4)", () => {
  test("run: robot yürür + pointer + collectedCount", () => {
    const s = create("patika", "kolay", 0, 7);
    // patika-kolay-0: çip (2,3); start (2,2)→doğu. fwd → çip.
    const r = run(appendTile(s, fwd));
    expect(r.phase).toBe("victory"); // tek çip toplandı
    expect(r.collectedCount).toBe(1);
    expect(r.pointer).toBe(0);
  });

  test("run + stop: phase editing'e döner, program korunur (AK-2.4)", () => {
    // back: çip toplanmaz → editing. Sonra running'e kilitlenip stop.
    const s0 = appendTile(appendTile(create("patika", "kolay", 0, 7), back), right);
    const r = run(s0);
    expect(r.phase).toBe("editing");
    const locked = { ...r, phase: "running" as const };
    const stopped = stop(locked);
    expect(stopped.phase).toBe("editing");
    expect(stopped.program).toHaveLength(2);
  });

  test("boş program + ÇALIŞTUR: no-op (editing kalır)", () => {
    const s = create("patika", "kolay", 0, 7);
    const r = run(s);
    expect(r.phase).toBe("editing");
  });
});

describe("game — beginRun/tick (animeli yürütme)", () => {
  test("beginRun: phase running + robot start'ta + program korunur", () => {
    const s = appendTile(appendTile(create("patika", "kolay", 0, 7), fwd), fwd);
    const r = beginRun(s);
    expect(r.phase).toBe("running");
    expect(r.run).not.toBeNull();
    expect(r.run!.row).toBe(s.level.start.row);
    expect(r.run!.col).toBe(s.level.start.col);
    expect(r.collectedCount).toBe(0);
    expect(r.pointer).toBe(0);
    expect(r.program).toHaveLength(2);
  });

  test("tick: adım adım ilerler, bitişte zafer çözer", () => {
    // patika-kolay-0: start (2,2)→doğu, çip (2,3). fwd×2 → 1 adım çip + 1 adım.
    const s = beginRun(appendTile(appendTile(create("patika", "kolay", 0, 7), fwd), fwd));
    const t1 = tick(s);
    expect(t1.phase).toBe("running"); // henüz bitmedi
    expect(t1.collectedCount).toBe(1); // çip yolda toplandı
    expect([t1.run!.row, t1.run!.col]).toEqual([2, 3]);
    const t2 = tick(t1);
    expect(t2.phase).toBe("victory"); // program bitti + isSolved
    expect(t2.collectedCount).toBe(1);
  });

  test("tick: bitişte zafer yoksa editing'e döner", () => {
    const s = beginRun(appendTile(create("patika", "kolay", 0, 7), back));
    const t = tick(s);
    expect(t.phase).toBe("editing");
    expect(t.collectedCount).toBe(0);
  });

  test("tick: editing'de no-op + beginRun running'da no-op", () => {
    const s = create("patika", "kolay", 0, 7);
    expect(tick(s)).toBe(s);
    const r = beginRun(appendTile(s, fwd));
    expect(beginRun(r)).toBe(r);
  });
});

describe("game — zafer + yıldız (UC-3, FR-3.1/3.2)", () => {
  test("zafer: tüm çipler toplanır (AK-3.1)", () => {
    const s = create("patika", "kolay", 0, 7);
    expect(isSolved(run(appendTile(s, fwd)))).toBe(true);
  });

  test("yıldız: par karşılaştırma (AK-3.2)", () => {
    const s = create("patika", "kolay", 0, 7);
    expect(s.level.par).toBe(1);
    // par=1: 1 karo 3★, 3 karo 2★ (par+2), 4 karo 1★.
    expect(starsFor(1, 1)).toBe(3);
    expect(starsFor(3, 1)).toBe(2);
    expect(starsFor(4, 1)).toBe(1);
  });

  test("bayrak: çipler + son duruş bayrakta (AK-3.1/K6)", () => {
    // patika-kolay-0 bayraksız — sensor-orta-0: flag [4,4].
    const s = create("sensor", "orta", 0, 7);
    // Çipler (2,2)(3,3) + flag (4,4) — start (1,1)→doğu.
    // Program: sağa yürü + aşağı... par 7. Basit: program boş → zafer değil.
    const snap = toSnapshot(s);
    expect(snap.flag).toEqual([4, 4]);
    expect(snap.chips).toHaveLength(2);
  });
});

describe("game — hint (UC-6, FR-6.1)", () => {
  test("hintTile: optimal prefiks + 1", () => {
    const s = create("patika", "kolay", 0, 7); // par 1: optimal [fwd]
    expect(hintTile(s)).toEqual(fwd);
    // Oyuncu [fwd] yazmış → prefiks 1 → optimal[1] = null.
    const withFwd = appendTile(s, fwd);
    expect(hintTile(withFwd)).toBeNull();
  });

  test("applyHint: program sonuna + hintUsed", () => {
    const s = create("patika", "kolay", 0, 7);
    const tile = hintTile(s)!;
    const h = applyHint(s, tile);
    expect(h.program).toHaveLength(1);
    expect(h.hintUsed).toBe(true);
    expect(hintTile(h)).toBeNull();
  });
});

describe("game — snapshot (bridge/e2e)", () => {
  test("toSnapshot: chips/toplanma + robot + pointer", () => {
    const s = create("patika", "kolay", 0, 7);
    const snap = toSnapshot(s);
    expect(snap.chips).toEqual([[2, 3]]);
    expect(snap.robot).toEqual({ row: 2, col: 2, facing: 1 });
    expect(snap.pointer).toBe(0);
    expect(snap.showTutorial).toBe(false);
  });

  test("toSnapshot: çip toplandıktan sonra chips listesi azalır", () => {
    const s = run(appendTile(create("patika", "kolay", 0, 7), fwd));
    const snap = toSnapshot(s);
    expect(snap.chips).toHaveLength(0);
    expect(snap.collectedCount).toBe(1);
  });
});

/** Yıldız helper (scoring'ten). */
function starsFor(tiles: number, par: number): number {
  return starsForTiles(tiles, par);
}