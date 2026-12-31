import { describe, expect, test } from "bun:test";
import { RoboKodModule } from "./index";
import type { RoboMode, RoboTier, Tile } from "./model/types";

function make(
  mode: RoboMode,
  tier: RoboTier,
  opts: { seed?: number; grant?: boolean; tutorial?: boolean; onTutorialDone?: () => void } = {},
): RoboKodModule {
  return new RoboKodModule({
    mode,
    tier,
    seed: opts.seed ?? 42,
    tutorial: opts.tutorial,
    onTutorialDone: opts.onTutorialDone,
    hintHost: { grant: async () => opts.grant ?? true },
  });
}

const fwd = { kind: "move", dir: "fwd" } as const;
const back = { kind: "move", dir: "back" } as const;
const repeat3: Tile = { kind: "repeat", count: 3, body: [{ kind: "move", dir: "fwd" }] };

describe("RoboKod modülü — yaşam döngüsü (UC-5)", () => {
  test("bilinmeyen mod/kademe WRONG_STATE", () => {
    expect(() => new RoboKodModule({ mode: "x" as RoboMode })).toThrow();
    expect(() => new RoboKodModule({ tier: "uzman" as RoboTier })).toThrow();
  });

  test("create: snapshot + par ≥ 1 + editing", () => {
    const mod = make("patika", "kolay", { seed: 7 });
    const snap = mod.getSnapshot();
    expect(snap.phase).toBe("editing");
    expect(snap.gridN).toBe(5);
    expect(snap.par).toBeGreaterThanOrEqual(1);
    expect(snap.budget).toBeGreaterThanOrEqual(snap.par);
    expect(snap.chips).toHaveLength(1); // patika-kolay-0: tek çip
    expect(snap.collectedCount).toBe(0);
    expect(snap.showTutorial).toBe(false);
  });

  test("patika-kolay-0: tek İLERİ → zafer + tek saveRequested + score", () => {
    const mod = make("patika", "kolay");
    const saves: unknown[] = [];
    const scores: number[] = [];
    mod.on("saveRequested", (e) => saves.push(e.payload));
    mod.on("score", (e) => scores.push(e.score));
    mod.appendTile(fwd);
    mod.run();
    const end = mod.getSnapshot();
    expect(end.phase).toBe("victory");
    expect(end.collectedCount).toBe(1);
    expect(saves).toEqual([{ mode: "patika", tier: "kolay", levelNo: 1, completed: true }]);
    expect(scores).toHaveLength(1);
    expect(scores[0]).toBeGreaterThan(0);
    // İkinci girdi reddedilir (victory kilit).
    mod.appendTile(back);
    expect(mod.getSnapshot().program).toHaveLength(1);
  });

  test("appendTile/removeTile + bütçe savunması (AK-1.1)", () => {
    const mod = make("patika", "kolay", { seed: 7 });
    const budget = mod.getSnapshot().budget;
    for (let i = 0; i < budget + 2; i++) mod.appendTile(back);
    expect(mod.getSnapshot().program).toHaveLength(budget);
    mod.removeTile(0);
    expect(mod.getSnapshot().program).toHaveLength(budget - 1);
  });

  test("TEKRAR bloğu + n ayarı (AK-1.2)", () => {
    const mod = make("patika", "kolay", { seed: 7 });
    mod.appendTile(repeat3);
    expect(mod.getSnapshot().program[0]).toMatchObject({ kind: "repeat", count: 3 });
    mod.setRepeatCount(0, 2);
    expect(mod.getSnapshot().program[0]).toMatchObject({ kind: "repeat", count: 2 });
    mod.setRepeatCount(0, 1);
    expect(mod.getSnapshot().program[0]).toMatchObject({ kind: "repeat", count: 2 });
    mod.setRepeatCount(0, 10);
    expect(mod.getSnapshot().program[0]).toMatchObject({ kind: "repeat", count: 2 });
  });

  test("KOŞUL sensör seçimi (AK-1.3)", () => {
    const mod = make("sensor", "orta", { seed: 7 });
    mod.appendTile({ kind: "when", sensor: "path", body: [fwd] });
    expect(mod.getSnapshot().program[0]).toMatchObject({ kind: "when", sensor: "path" });
    mod.setSensor(0, "wall");
    expect(mod.getSnapshot().program[0]).toMatchObject({ kind: "when", sensor: "wall" });
  });

  test("ipucu: adim + hintHost grant + tek sefer (AK-6.1/6.2)", async () => {
    const mod = make("patika", "kolay");
    expect(await mod.requestHint("adim")).toBe(true);
    const snap = mod.getSnapshot();
    expect(snap.hintUsed).toBe(true);
    expect(snap.hintTile).toEqual(fwd);
    // İkinci istek reddedilir.
    expect(await mod.requestHint("adim")).toBe(false);
  });

  test("ipucu: hintHost false → reddedilir", async () => {
    const mod = make("patika", "kolay", { grant: false });
    expect(await mod.requestHint("adim")).toBe(false);
    expect(mod.getSnapshot().hintUsed).toBe(false);
  });

  test("restart: aynı seviye, program sıfırlanır", () => {
    const mod = make("patika", "kolay");
    mod.appendTile(back);
    mod.restart();
    expect(mod.getSnapshot().program).toHaveLength(0);
    expect(mod.getSnapshot().levelNo).toBe(0);
  });

  test("nextLevel: levelNo +1 + seviye yeniden kurulur", () => {
    const mod = make("patika", "kolay");
    mod.nextLevel();
    const snap = mod.getSnapshot();
    expect(snap.levelNo).toBe(1);
    expect(snap.par).toBeGreaterThanOrEqual(1);
  });

  test("tutorial: showTutorial + dismiss + onTutorialDone", () => {
    let done = 0;
    const mod = make("patika", "kolay", {
      tutorial: true,
      onTutorialDone: () => {
        done += 1;
      },
    });
    expect(mod.getSnapshot().showTutorial).toBe(true);
    // Tutorial sırasında edit no-op.
    mod.appendTile(fwd);
    expect(mod.getSnapshot().program).toHaveLength(0);
    mod.dismissTutorial();
    expect(mod.getSnapshot().showTutorial).toBe(false);
    expect(done).toBe(1);
    mod.appendTile(fwd);
    expect(mod.getSnapshot().program).toHaveLength(1);
  });
});