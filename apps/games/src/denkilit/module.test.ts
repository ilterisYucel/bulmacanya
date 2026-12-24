import { describe, expect, test } from "bun:test";
import { DenkilitModule } from "./index";
import { levelScore } from "./model/scoring";
import type { DenkMode, DenkTier } from "./model/types";

function make(
  mode: DenkMode,
  tier: DenkTier,
  opts: { seed?: number; grant?: boolean } = {},
): DenkilitModule {
  return new DenkilitModule({
    mode,
    tier,
    seed: opts.seed ?? 42,
    hintHost: { grant: async () => opts.grant ?? true },
  });
}

function solve(mod: DenkilitModule): void {
  const s = mod.getSnapshot();
  for (let r = 0; r < s.rings; r++) {
    if (s.rotations[r] !== s.solution[r]) mod.setRotation(r, s.solution[r]!);
  }
  for (let i = 0; i < s.ops.length; i++) {
    if (s.ops[i] !== s.solutionOps[i]) mod.toggleOp(i);
  }
}

describe("Denkilit modülü — K28 mod seti, zafer, skor, ipucu, toggleOp", () => {
  test("AK-2.7: bilinmeyen mod/kademe WRONG_STATE; kaldırılan cift reddedilir", () => {
    expect(() => new DenkilitModule({ mode: "x" as DenkMode })).toThrow();
    expect(() => new DenkilitModule({ mode: "cift" as DenkMode })).toThrow();
    expect(() => new DenkilitModule({ tier: "uzman" as DenkTier })).toThrow();
  });

  test("AK-2.1/2.4/2.5: çözüm → zafer, skor formülü, tek saveRequested", () => {
    const mod = make("denklem", "kolay");
    const saves: unknown[] = [];
    mod.on("saveRequested", (e) => saves.push(e.payload));
    const start = mod.getSnapshot();
    expect(start.phase).toBe("playing");
    expect(start.moves).toBe(0);
    expect(start.ops).toHaveLength(start.rings - 1);
    solve(mod);
    const end = mod.getSnapshot();
    expect(end.phase).toBe("victory");
    expect(end.matched.every(Boolean)).toBe(true);
    expect(end.lastGain).toBe(levelScore(start.rings, start.readers.length, end.moves));
    expect(end.score).toBe(end.lastGain);
    expect(saves).toEqual([
      { mode: "denklem", tier: "kolay", levelNo: 1, completed: true },
    ]);
    mod.rotate(0, 1);
    mod.toggleOp(0);
    expect(mod.getSnapshot().moves).toBe(end.moves);
    expect(mod.getSnapshot().phase).toBe("victory");
    expect(saves).toHaveLength(1);
  });

  test("AK-2.2/2.3: cark ve isin çok kısıtlı — eksikken zafer yok", () => {
    for (const [mode, tier] of [
      ["cark", "orta"],
      ["isin", "orta"],
    ] as const) {
      const mod = make(mode, tier);
      const s = mod.getSnapshot();
      for (let r = 0; r < s.rings - 1; r++) mod.setRotation(r, s.solution[r]!);
      const mid = mod.getSnapshot();
      if (!mid.matched.every(Boolean)) expect(mid.phase).toBe("playing");
      mod.setRotation(s.rings - 1, s.solution[s.rings - 1]!);
      expect(mod.getSnapshot().phase).toBe("victory");
    }
  });

  test("AK-2.6: restart yeni tohum, nextLevel levelNo+1", () => {
    const mod = make("cark", "kolay", { seed: 7 });
    const before = mod.getSnapshot();
    mod.setRotation(0, (before.rotations[0]! + 1) % before.slots[0]!);
    expect(mod.getSnapshot().moves).toBe(1);
    mod.restart();
    const afterRestart = mod.getSnapshot();
    expect(afterRestart.moves).toBe(0);
    expect(afterRestart.phase).toBe("playing");
    expect(afterRestart.rotations).toHaveLength(afterRestart.rings);
    const fresh = make("cark", "kolay", { seed: 7 }).getSnapshot();
    expect(afterRestart.cells).not.toEqual(fresh.cells);
    mod.nextLevel();
    const next = mod.getSnapshot();
    expect(next.levelNo).toBe(1);
    expect(next.moves).toBe(0);
    expect(next.phase).toBe("playing");
  });

  test("AK-28.4: toggleOp işareti değiştirir, hamle sayar; cark/isin'de etkisiz", () => {
    const mod = make("denklem", "orta", { seed: 11 });
    const before = mod.getSnapshot();
    expect(before.ops).toHaveLength(before.rings - 1);
    const first = before.ops[0]!;
    mod.toggleOp(0);
    const after = mod.getSnapshot();
    expect(after.ops[0]).not.toBe(first);
    expect(after.moves).toBe(1);
    mod.toggleOp(99);
    expect(mod.getSnapshot().moves).toBe(1);

    const cark = make("cark", "orta", { seed: 11 });
    cark.toggleOp(0);
    expect(cark.getSnapshot().moves).toBe(0);
    const isin = make("isin", "orta", { seed: 11 });
    isin.toggleOp(0);
    expect(isin.getSnapshot().moves).toBe(0);
  });

  test("cark: op halkası dönüşü hamle sayar ve değeri günceller", () => {
    const mod = make("cark", "orta", { seed: 13 });
    const before = mod.getSnapshot();
    expect(before.cells[1]!.every((c) => c.kind === "op")).toBe(true);
    mod.rotate(1, 1);
    const after = mod.getSnapshot();
    expect(after.moves).toBe(1);
    expect(after.rotations[1]).not.toBe(before.rotations[1]);
  });

  test("AK-3.1: ipucu ilk yanlış kadranı (yoksa ilk yanlış işareti) çözer", async () => {
    const mod = make("denklem", "orta", { seed: 9 });
    const s = mod.getSnapshot();
    expect(s.hintAvailable).toBe(true);
    const wrongRing = s.rotations.findIndex((rot, r) => rot !== s.solution[r]);
    expect(wrongRing).toBeGreaterThanOrEqual(0);
    expect(await mod.requestHint("ipucu")).toBe(true);
    const hinted = mod.getSnapshot();
    expect(hinted.rotations[wrongRing]).toBe(hinted.solution[wrongRing]);
    expect(hinted.moves).toBe(1);
  });

  test("AK-28.5: tüm kadranlar çözümdeyken yanlış işaret varsa ipucu işareti çözer", async () => {
    const mod = make("denklem", "kolay", { seed: 9 });
    const s0 = mod.getSnapshot();
    if (s0.ops.every((o, i) => o === s0.solutionOps[i])) mod.toggleOp(0);
    for (let r = 0; r < s0.rings; r++) mod.setRotation(r, s0.solution[r]!);
    const s1 = mod.getSnapshot();
    expect(s1.phase).toBe("playing");
    const opIndex = s1.ops.findIndex((o, i) => o !== s1.solutionOps[i]);
    expect(opIndex).toBeGreaterThanOrEqual(0);
    expect(await mod.requestHint("ipucu")).toBe(true);
    const after = mod.getSnapshot();
    expect(after.ops[opIndex]).toBe(after.solutionOps[opIndex]);
    expect(after.moves).toBe(s1.moves + 1);
    // Son yanlış işaret de çözülünce zafer.
    for (let i = 0; i < after.ops.length; i++) {
      if (after.ops[i] !== after.solutionOps[i]) mod.toggleOp(i);
    }
    expect(mod.getSnapshot().phase).toBe("victory");
  });

  test("AK-3.1b: host reddi durumu değiştirmez", async () => {
    const mod = make("denklem", "kolay", { seed: 9, grant: false });
    const before = mod.getSnapshot();
    const ok = await mod.requestHint("ipucu");
    expect(ok).toBe(false);
    expect(mod.getSnapshot().rotations).toEqual(before.rotations);
    expect(mod.getSnapshot().ops).toEqual(before.ops);
    expect(mod.getSnapshot().moves).toBe(0);
  });

  test("çözüldükten sonra ipucu kapalı", () => {
    const mod = make("isin", "kolay");
    solve(mod);
    expect(mod.getSnapshot().phase).toBe("victory");
    expect(mod.getSnapshot().hintAvailable).toBe(false);
  });
});
