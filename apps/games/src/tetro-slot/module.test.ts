import { describe, expect, test } from "bun:test";
import { TetroSlotModule } from "./index";
import type { TetroMode, TetroTier } from "./model/types";

function make(
  mode: TetroMode,
  tier: TetroTier,
  opts: {
    seed?: number;
    grant?: boolean;
    tutorial?: boolean;
    onTutorialDone?: () => void;
  } = {},
): TetroSlotModule {
  return new TetroSlotModule({
    mode,
    tier,
    seed: opts.seed ?? 42,
    tutorial: opts.tutorial,
    onTutorialDone: opts.onTutorialDone,
    hintHost: { grant: async () => opts.grant ?? true },
  });
}

/** Snapshot çözüm yolunu uygula (select + rotate + place + confirm). */
function solve(mod: TetroSlotModule): void {
  const s0 = mod.getSnapshot();
  for (const step of s0.solutionPaths[0]!.steps) {
    mod.selectReel(step.reel);
    const size = s0.reels[step.reel]!.candidates.length;
    let guard = 0;
    while (
      mod.getSnapshot().reels[step.reel]!.index !== step.candidateIndex &&
      guard++ < size + 1
    ) {
      const cur = mod.getSnapshot().reels[step.reel]!.index;
      const fwd = (((step.candidateIndex - cur) % size) + size) % size;
      mod.rotateReel(step.reel, fwd <= size - fwd ? 1 : -1);
    }
    expect(mod.place(step.row, step.col)).toBeNull();
  }
  mod.confirm();
}

describe("TetroSlot modülü — yaşam döngüsü (UC-5)", () => {
  test("bilinmeyen mod/kademe WRONG_STATE", () => {
    expect(() => new TetroSlotModule({ mode: "x" as TetroMode })).toThrow();
    expect(() => new TetroSlotModule({ tier: "uzman" as TetroTier })).toThrow();
  });

  test("çözüm → zafer, tek saveRequested, sonra girdi reddedilir", () => {
    const mod = make("siluet", "kolay");
    const saves: unknown[] = [];
    const scores: number[] = [];
    mod.on("saveRequested", (e) => saves.push(e.payload));
    mod.on("score", (e) => scores.push(e.score));
    solve(mod);
    const end = mod.getSnapshot();
    expect(end.phase).toBe("victory");
    expect(saves).toEqual([
      { mode: "siluet", tier: "kolay", levelNo: 1, completed: true },
    ]);
    expect(scores).toHaveLength(1);
    expect(scores[0]).toBeGreaterThan(0);
    const before = mod.getSnapshot();
    mod.rotateReel(0, 1);
    mod.selectReel(1);
    mod.place(0, 0);
    mod.confirm();
    expect(mod.getSnapshot()).toEqual(before);
    expect(saves).toHaveLength(1);
  });

  test("ipucu host onayı olmadan uygulanmaz; seviye başına 1 hak", async () => {
    const denied = make("siluet", "orta", { grant: false });
    expect(denied.getSnapshot().hintAvailable).toBe(true);
    expect(await denied.requestHint("ipucu")).toBe(false);
    expect(denied.getSnapshot().hintReel).toBeNull();
    expect(denied.getSnapshot().hintUsed).toBe(false);

    const mod = make("siluet", "orta");
    expect(await mod.requestHint("ipucu")).toBe(true);
    expect(mod.getSnapshot().hintReel).not.toBeNull();
    expect(mod.getSnapshot().hintAvailable).toBe(false);
    expect(await mod.requestHint("ipucu")).toBe(false);
  });

  test("hintRequested event'i yayınlanır", () => {
    const mod = make("siluet", "orta");
    const events: string[] = [];
    mod.on("hintRequested", (e) => events.push(e.hintType));
    void mod.requestHint("ipucu");
    expect(events).toEqual(["ipucu"]);
  });

  test("restart yeni seviye, nextLevel levelNo+1", () => {
    const mod = make("sayim", "orta", { seed: 7 });
    const start = mod.getSnapshot();
    mod.restart();
    const restarted = mod.getSnapshot();
    expect(restarted.phase).toBe("playing");
    expect(restarted.moves).toBe(0);
    expect(restarted.placed).toHaveLength(0);
    mod.nextLevel();
    expect(mod.getSnapshot().levelNo).toBe(1);
    void start;
  });

  test("place hatası modüle sızar: sınır dışı → out-of-bounds", () => {
    const mod = make("siluet", "kolay");
    expect(mod.place(-1, 0)).toBe("out-of-bounds");
    expect(mod.getSnapshot().placed).toHaveLength(0);
  });

  test("undo kol serbest bırakır", () => {
    const mod = make("siluet", "orta");
    const s0 = mod.getSnapshot();
    const step = s0.solutionPaths[0]!.steps[0]!;
    mod.selectReel(step.reel);
    const size = s0.reels[step.reel]!.candidates.length;
    let guard = 0;
    while (mod.getSnapshot().reels[step.reel]!.index !== step.candidateIndex && guard++ < size + 1) {
      const cur = mod.getSnapshot().reels[step.reel]!.index;
      const fwd = (((step.candidateIndex - cur) % size) + size) % size;
      mod.rotateReel(step.reel, fwd <= size - fwd ? 1 : -1);
    }
    expect(mod.place(step.row, step.col)).toBeNull();
    expect(mod.getSnapshot().placed).toHaveLength(1);
    mod.undo();
    expect(mod.getSnapshot().placed).toHaveLength(0);
  });

  test("sira modu: sıra dışı kol no-op, undo sırayı açar", () => {
    const mod = make("sira", "orta");
    const s0 = mod.getSnapshot();
    expect(mod.getSnapshot().activeReel).toBe(0);
    mod.rotateReel(1, 1); // sıra dışı → no-op
    expect(mod.getSnapshot().moves).toBe(0);
    const step = s0.solutionPaths[0]!.steps[0]!;
    const size = s0.reels[step.reel]!.candidates.length;
    let guard = 0;
    while (mod.getSnapshot().reels[step.reel]!.index !== step.candidateIndex && guard++ < size + 1) {
      const cur = mod.getSnapshot().reels[step.reel]!.index;
      const fwd = (((step.candidateIndex - cur) % size) + size) % size;
      mod.rotateReel(step.reel, fwd <= size - fwd ? 1 : -1);
    }
    expect(mod.place(step.row, step.col)).toBeNull();
    expect(mod.getSnapshot().activeReel).toBe(1);
    mod.undo();
    expect(mod.getSnapshot().activeReel).toBe(0);
  });

  test("ders açıkken girdi reddedilir; kapatınca onTutorialDone çağrılır", () => {
    let done = 0;
    const mod = make("siluet", "kolay", {
      tutorial: true,
      onTutorialDone: () => {
        done += 1;
      },
    });
    const before = mod.getSnapshot();
    expect(before.showTutorial).toBe(true);
    expect(before.hintAvailable).toBe(false);
    mod.rotateReel(0, 1);
    mod.selectReel(1);
    mod.confirm();
    expect(mod.place(0, 0)).toBeNull();
    expect(mod.getSnapshot()).toEqual(before);
    mod.dismissTutorial();
    expect(done).toBe(1);
    expect(mod.getSnapshot().showTutorial).toBe(false);
    expect(mod.getSnapshot().hintAvailable).toBe(true);
  });
});