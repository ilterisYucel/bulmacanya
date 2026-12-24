import { describe, expect, test } from "bun:test";
import { DenklemKurduModule } from "./index";
import type { KurduMode, KurduTier } from "./model/types";

function make(
  mode: KurduMode,
  tier: KurduTier,
  opts: {
    seed?: number;
    grant?: boolean;
    levelNo?: number;
    dailyHourLimit?: number;
    tutorial?: boolean;
    onTutorialDone?: () => void;
  } = {},
): DenklemKurduModule {
  return new DenklemKurduModule({
    mode,
    tier,
    seed: opts.seed ?? 42,
    levelNo: opts.levelNo ?? 0,
    dailyHourLimit: opts.dailyHourLimit,
    tutorial: opts.tutorial,
    onTutorialDone: opts.onTutorialDone,
    hintHost: { grant: async () => opts.grant ?? true },
  });
}

describe("DenklemKurdu modülü — yaşam döngüsü (UC-5)", () => {
  test("AK-5.1: bilinmeyen mod/kademe WRONG_STATE", () => {
    expect(() => new DenklemKurduModule({ mode: "x" as KurduMode })).toThrow();
    expect(() => new DenklemKurduModule({ tier: "uzman" as KurduTier })).toThrow();
  });

  test("Kelime Avı: doğru seçenekler → zafer, tek saveRequested, sonra girdi reddedilir", () => {
    const mod = make("kelime-avi", "kolay");
    const saves: unknown[] = [];
    mod.on("saveRequested", (e) => saves.push(e.payload));
    for (let i = 0; i < 20; i++) {
      const s = mod.getSnapshot();
      if (s.mode !== "kelime-avi" || s.phase !== "playing") break;
      const equation = s.equation!;
      mod.answerOption(equation.options.indexOf(equation.result));
    }
    const end = mod.getSnapshot();
    expect(end.phase).toBe("victory");
    expect(end.stars).toBe(3);
    expect(saves).toEqual([
      { mode: "kelime-avi", tier: "kolay", levelNo: 1, completed: true },
    ]);
    const before = mod.getSnapshot();
    mod.answerOption(0);
    expect(mod.getSnapshot()).toEqual(before);
    expect(saves).toHaveLength(1);
  });

  test("İşlem Serisi: ipucu host onayı, çevrim → zafer, restart yeni bölüm, nextLevel", async () => {
    const denied = make("islem-serisi", "kolay", { grant: false });
    expect(denied.getSnapshot().hintAvailable).toBe(true);
    expect(await denied.requestHint("ipucu")).toBe(false);
    const deniedSnap = denied.getSnapshot();
    expect(deniedSnap.mode !== "kelime-avi" ? deniedSnap.hintOp : "n/a").toBeNull();

    const mod = make("islem-serisi", "orta");
    const saves: unknown[] = [];
    mod.on("saveRequested", (e) => saves.push(e.payload));
    expect(mod.getSnapshot().mode).toBe("islem-serisi");
    for (let i = 0; i < 10; i++) {
      const s = mod.getSnapshot();
      if (s.mode !== "islem-serisi" || s.phase !== "playing") break;
      expect(await mod.requestHint("ipucu")).toBe(true);
      const hinted = mod.getSnapshot();
      if (hinted.mode === "kelime-avi" || hinted.hintOp === null) break;
      mod.flipOp(hinted.hintOp);
    }
    expect(mod.getSnapshot().phase).toBe("victory");
    expect(saves).toEqual([
      { mode: "islem-serisi", tier: "orta", levelNo: 1, completed: true },
    ]);
    const solved = mod.getSnapshot();
    mod.restart();
    const reset = mod.getSnapshot();
    expect(reset.phase).toBe("playing");
    if (reset.mode === "islem-serisi" && solved.mode === "islem-serisi") {
      expect(reset.clicks).toBe(0);
      const key = (s: typeof reset) =>
        `${s.start}|${s.steps.join(",")}|${s.target}|${s.ops.join("")}`;
      expect(key(reset)).not.toBe(key(solved));
    }
    mod.nextLevel();
    expect(mod.getSnapshot().levelNo).toBe(1);
  });

  test("Günlük: sabit tohum, Yeniden aynı bulmaca, nextLevel açık sınıra kadar", () => {
    const mod = make("gunluk", "orta", { seed: 1, levelNo: 5, dailyHourLimit: 7 });
    const start = mod.getSnapshot();
    expect(start.mode).toBe("gunluk");
    if (start.mode !== "gunluk") throw new Error("beklenmeyen mod");
    expect(start.dailyHour).toBe(5);
    expect(start.hasNext).toBe(true);
    mod.restart();
    const again = mod.getSnapshot();
    if (again.mode !== "gunluk") throw new Error("beklenmeyen mod");
    expect(`${again.start}|${again.steps.join(",")}|${again.target}|${again.ops.join("")}`).toBe(
      `${start.start}|${start.steps.join(",")}|${start.target}|${start.ops.join("")}`,
    );
    mod.nextLevel();
    expect((mod.getSnapshot() as { dailyHour: number }).dailyHour).toBe(6);
    mod.nextLevel();
    const last = mod.getSnapshot();
    expect((last as { dailyHour: number }).dailyHour).toBe(7);
    expect(last.hasNext).toBe(false);
    mod.nextLevel();
    expect((mod.getSnapshot() as { dailyHour: number }).dailyHour).toBe(7);
  });

  test("Günlük zafer payload'ı: dailyHour + dailyDate ile tek saveRequested", async () => {
    const mod = make("gunluk", "kolay", { levelNo: 3, dailyHourLimit: 5 });
    const saves: unknown[] = [];
    mod.on("saveRequested", (e) => saves.push(e.payload));
    for (let i = 0; i < 8; i++) {
      const s = mod.getSnapshot();
      if (s.mode !== "gunluk" || s.phase !== "playing") break;
      expect(await mod.requestHint("ipucu")).toBe(true);
      const h = mod.getSnapshot();
      if (h.mode === "kelime-avi" || h.hintOp === null) break;
      mod.flipOp(h.hintOp);
    }
    expect(mod.getSnapshot().phase).toBe("victory");
    expect(saves).toHaveLength(1);
    const payload = saves[0] as {
      mode: string;
      tier: string;
      levelNo: number;
      dailyHour?: number;
      dailyDate?: string;
    };
    expect(payload.mode).toBe("gunluk");
    expect(payload.tier).toBe("kolay");
    expect(payload.dailyHour).toBe(3);
    expect(payload.dailyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("ders açıkken girdi reddedilir; kapatınca onTutorialDone çağrılır", () => {
    let done = 0;
    const mod = make("kelime-avi", "kolay", {
      tutorial: true,
      onTutorialDone: () => {
        done += 1;
      },
    });
    const before = mod.getSnapshot();
    expect(before.showTutorial).toBe(true);
    expect(before.hintAvailable).toBe(false);
    mod.answerOption(0);
    expect(mod.getSnapshot()).toEqual(before);
    mod.dismissTutorial();
    expect(done).toBe(1);
    expect(mod.getSnapshot().showTutorial).toBe(false);
  });

  test("İşlem Serisi geri alma 1 tık yakar", () => {
    const mod = make("islem-serisi", "kolay");
    mod.flipOp(0);
    expect((mod.getSnapshot() as { clicks: number }).clicks).toBe(1);
    mod.undo();
    expect((mod.getSnapshot() as { clicks: number }).clicks).toBe(2);
  });
});
