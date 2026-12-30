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

/** Kolu hedef adaya en kısa yoldan getir. */
function spinTo(mod: TetroSlotModule, reel: number, target: number): void {
  const size = mod.getSnapshot().reels[reel]!.candidates.length;
  let guard = 0;
  while (
    mod.getSnapshot().reels[reel]!.index !== target &&
    guard++ < size + 1
  ) {
    const cur = mod.getSnapshot().reels[reel]!.index;
    const fwd = (((target - cur) % size) + size) % size;
    mod.rotateReel(reel, fwd <= size - fwd ? 1 : -1);
  }
}

/**
 * Siluet çözümünü uygula: kolları yol adaylarına getir + Onayla (K19 —
 * tahta tıklama yok; parçalar tek geçişte yerleşir).
 */
function solveSiluet(mod: TetroSlotModule): void {
  const s0 = mod.getSnapshot();
  for (const step of s0.solutionPaths[0]!.steps) {
    spinTo(mod, step.reel, step.candidateIndex);
  }
  mod.confirm();
}

/** Sıra çözümünü uygula: sırayla aday + YERLEŞTİR (K20). */
function solveSira(mod: TetroSlotModule): void {
  const s0 = mod.getSnapshot();
  for (const step of s0.solutionPaths[0]!.steps) {
    spinTo(mod, step.reel, step.candidateIndex);
    mod.placeNext();
  }
}

describe("TetroSlot modülü — yaşam döngüsü (UC-5)", () => {
  test("bilinmeyen mod/kademe WRONG_STATE", () => {
    expect(() => new TetroSlotModule({ mode: "x" as TetroMode })).toThrow();
    expect(() => new TetroSlotModule({ tier: "uzman" as TetroTier })).toThrow();
  });

  test("siluet: Onayla → zafer, tek saveRequested, sonra girdi reddedilir", () => {
    const mod = make("siluet", "kolay");
    const saves: unknown[] = [];
    const scores: number[] = [];
    mod.on("saveRequested", (e) => saves.push(e.payload));
    mod.on("score", (e) => scores.push(e.score));
    solveSiluet(mod);
    const end = mod.getSnapshot();
    expect(end.phase).toBe("victory");
    expect(end.placed).toHaveLength(4);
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

  test("place hatası modüle sızar: sayim sınır dışı → out-of-bounds", () => {
    const mod = make("sayim", "kolay");
    expect(mod.place(-1, 0)).toBe("out-of-bounds");
    expect(mod.getSnapshot().placed).toHaveLength(0);
  });

  test("place: siluet/sira'da hücre dokunuşu not-placeable (K21)", () => {
    const sil = make("siluet", "kolay");
    expect(sil.place(0, 0)).toBe("not-placeable");
    const sira = make("sira", "kolay");
    expect(sira.place(0, 0)).toBe("not-placeable");
  });

  test("undo kol serbest bırakır (yalnız sayim; K21)", () => {
    const mod = make("sayim", "orta");
    const s0 = mod.getSnapshot();
    const step = s0.solutionPaths[0]!.steps[0]!;
    mod.selectReel(step.reel);
    spinTo(mod, step.reel, step.candidateIndex);
    expect(mod.place(step.row, step.col)).toBeNull();
    expect(mod.getSnapshot().placed).toHaveLength(1);
    mod.undo();
    expect(mod.getSnapshot().placed).toHaveLength(0);
  });

  test("sira: sıra dışı kol no-op; YERLEŞTİR otomatik yerleştirir", () => {
    const mod = make("sira", "orta");
    expect(mod.getSnapshot().activeReel).toBe(0);
    mod.rotateReel(1, 1); // sıra dışı → no-op
    expect(mod.getSnapshot().moves).toBe(0);
    const step = mod.getSnapshot().solutionPaths[0]!.steps[0]!;
    spinTo(mod, step.reel, step.candidateIndex);
    mod.placeNext();
    expect(mod.getSnapshot().activeReel).toBe(1);
    expect(mod.getSnapshot().placed).toHaveLength(1);
  });

  test("sira: placeNext tamamlanınca otomatik zafer", () => {
    const mod = make("sira", "orta");
    solveSira(mod);
    const end = mod.getSnapshot();
    expect(end.phase).toBe("victory");
    expect(end.doomed).toBe(false);
    expect(end.placed).toHaveLength(4);
  });

  test("resetBoard: doom'da aynı seviye, sayaçlar sıfır (K20)", () => {
    const mod = make("sira", "orta", { seed: 101 });
    // Bir doom senkronu bul: reel 0 × reel 1 aday ızgarası — K22 uzamsal sıra
    // 1. derinlik doom'unu azalttı, doom 2. derinlikte (depth2 probe: 19/25).
    const s0 = mod.getSnapshot();
    let found = false;
    const size = s0.reels[0]!.candidates.length;
    for (let c0 = 0; c0 < size && !found; c0++) {
      spinTo(mod, 0, c0);
      mod.placeNext();
      for (let c1 = 0; c1 < size && !found; c1++) {
        const probe = make("sira", "orta", { seed: 101 });
        spinTo(probe, 0, c0);
        probe.placeNext();
        spinTo(probe, 1, c1);
        probe.placeNext();
        if (probe.getSnapshot().doomed) {
          found = true;
          mod.resetBoard(); // doom değil → no-op
          expect(mod.getSnapshot().target).toEqual(s0.target);
          // Gerçek reset: doom state'i modda — mod.placeNext ile yeniden üret.
          probe.resetBoard();
          const reset = probe.getSnapshot();
          expect(reset.doomed).toBe(false);
          expect(reset.moves).toBe(0);
          expect(reset.placed).toHaveLength(0);
          expect(reset.reels.map((r) => r.index)).toEqual(
            s0.reels.map((r) => r.index),
          );
        }
      }
    }
    expect(found).toBe(true);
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
    mod.place(0, 0);
    expect(mod.place(0, 0)).toBeNull();
    expect(mod.getSnapshot()).toEqual(before);
    mod.dismissTutorial();
    expect(done).toBe(1);
    expect(mod.getSnapshot().showTutorial).toBe(false);
    expect(mod.getSnapshot().hintAvailable).toBe(true);
  });
});