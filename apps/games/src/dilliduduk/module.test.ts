import { describe, expect, test } from "bun:test";
import { DilliDudukModule } from "./index";
import type { DilliMode, DilliTier } from "./model/types";

function make(
  mode: DilliMode,
  tier: DilliTier,
  opts: {
    seed?: number;
    grant?: boolean;
    language?: "tr" | "en" | "ru";
    tutorial?: boolean;
    onTutorialDone?: () => void;
  } = {},
): DilliDudukModule {
  return new DilliDudukModule({
    mode,
    tier,
    seed: opts.seed ?? 42,
    language: opts.language,
    tutorial: opts.tutorial,
    onTutorialDone: opts.onTutorialDone,
    hintHost: { grant: async () => opts.grant ?? true },
  });
}

/** Çarkları hedef konuma en kısa yoldan çevir (snapshot.targetIndex — e2e deseni). */
function align(mod: DilliDudukModule): void {
  for (let guard = 0; guard < 80; guard++) {
    const s = mod.getSnapshot();
    if (s.phase !== "playing") return;
    const r = s.slots.findIndex(
      (slot) =>
        slot.reel !== null &&
        !slot.reel.locked &&
        slot.reel.index !== slot.reel.targetIndex,
    );
    if (r < 0) return;
    const reel = s.slots[r]!.reel!;
    const n = reel.words.length;
    const forward = (((reel.targetIndex - reel.index) % n) + n) % n;
    mod.rotate(r, forward <= n - forward ? 1 : -1);
  }
}

/** Hizala + mandal onayı (K16). */
function solve(mod: DilliDudukModule): void {
  align(mod);
  mod.confirm();
}

describe("DilliDüdük modülü — yaşam döngüsü (UC-5)", () => {
  test("bilinmeyen mod/kademe WRONG_STATE", () => {
    expect(() => new DilliDudukModule({ mode: "x" as DilliMode })).toThrow();
    expect(() => new DilliDudukModule({ tier: "uzman" as DilliTier })).toThrow();
  });

  test("ipucu çevrimi → zafer, tek saveRequested, sonra girdi reddedilir", async () => {
    const mod = make("kasa", "kolay");
    const saves: unknown[] = [];
    mod.on("saveRequested", (e) => saves.push(e.payload));
    solve(mod);
    const end = mod.getSnapshot();
    expect(end.phase).toBe("victory");
    expect(end.stars).toBe(3);
    expect(end.moves).toBe(end.par);
    expect(saves).toEqual([
      { mode: "kasa", tier: "kolay", levelNo: 1, completed: true },
    ]);
    const before = mod.getSnapshot();
    mod.rotate(0, 1);
    expect(mod.getSnapshot()).toEqual(before);
    expect(saves).toHaveLength(1);
  });

  test("ipucu host onayı olmadan uygulanmaz; seviye başına 1 hak", async () => {
    const denied = make("anlam", "orta", { grant: false });
    expect(denied.getSnapshot().hintAvailable).toBe(true);
    expect(await denied.requestHint("ipucu")).toBe(false);
    expect(denied.getSnapshot().hintReel).toBeNull();

    const mod = make("anlam", "orta");
    expect(await mod.requestHint("ipucu")).toBe(true);
    expect(mod.getSnapshot().hintReel).not.toBeNull();
    expect(mod.getSnapshot().hintAvailable).toBe(false);
    expect(await mod.requestHint("ipucu")).toBe(false);
  });

  test("restart yeni kilit, nextLevel levelNo+1", () => {
    const mod = make("dinle", "orta", { seed: 7 });
    const start = mod.getSnapshot();
    const key = (s: typeof start) =>
      s.slots
        .map((x) => (x.reel ? `${x.reel.lang}:${x.reel.words.join(",")}` : "null"))
        .join("|");
    mod.restart();
    const restarted = mod.getSnapshot();
    expect(restarted.phase).toBe("playing");
    expect(restarted.moves).toBe(0);
    expect(key(restarted)).not.toBe(key(start));
    mod.nextLevel();
    expect(mod.getSnapshot().levelNo).toBe(1);
  });

  test("oynanan dil ayardan gelir; geçersiz dil tr'ye düşer", () => {
    expect(make("kasa", "kolay", { language: "ru" }).getSnapshot().playerLang).toBe("ru");
    const fallback = new DilliDudukModule({ language: "de" as unknown as "tr" });
    expect(fallback.getSnapshot().playerLang).toBe("tr");
  });

  test("slots seçimi: 2 slot + 1 boş, oynanan dil seçiliyse kilitli (K15/K17)", () => {
    const mod = new DilliDudukModule({
      mode: "kasa",
      tier: "kolay",
      seed: 42,
      language: "tr",
      slots: ["tr", "en", null],
    });
    const snap = mod.getSnapshot();
    expect(snap.slots.map((s) => s.lang)).toEqual(["tr", "en", null]);
    expect(snap.slots[0]!.reel!.locked).toBe(true);
    expect(snap.slots[0]!.reel!.source).toBe(true);
    expect(snap.slots[1]!.reel!.locked).toBe(false);
    expect(snap.slots[2]).toEqual({ lang: null, reel: null });
    // Boş slot no-op; kilitli kaynak slot no-op.
    mod.rotate(2, 1);
    expect(mod.getSnapshot().moves).toBe(0);
    mod.rotate(0, 1);
    expect(mod.getSnapshot().moves).toBe(0);
    mod.rotate(1, 1);
    expect(mod.getSnapshot().moves).toBe(1);
    solve(mod);
    expect(mod.getSnapshot().phase).toBe("victory");
  });

  test("K17: oyun içi dil değişimi — setSlotLang/setPlayerLang + onConfigChange", () => {
    const changes: Array<{ slots: readonly ("tr" | "en" | "ru" | null)[]; sourceLang: string }> = [];
    const mod = new DilliDudukModule({
      mode: "kasa",
      tier: "kolay",
      seed: 42,
      language: "tr",
      slots: ["tr", "en", "ru"],
      onConfigChange: (c) => changes.push(c),
    });
    const clueBefore = mod.getSnapshot().clue;
    mod.rotate(1, 1);
    mod.rotate(2, 1);
    expect(mod.getSnapshot().moves).toBe(2);
    // Slot 1'i RU yap: aynı hedef (ipucu korunur), hamle 0.
    mod.setSlotLang(1, "ru");
    let s = mod.getSnapshot();
    expect(s.slots.map((x) => x.lang)).toEqual(["tr", "ru", "en"]);
    expect(s.moves).toBe(0);
    expect(s.clue).toEqual(clueBefore);
    // Slot 2 boşalt: konfigürasyon yazıldı.
    mod.setSlotLang(2, null);
    s = mod.getSnapshot();
    expect(s.slots.map((x) => x.lang)).toEqual(["tr", "ru", null]);
    expect(changes.at(-1)!.slots).toEqual(["tr", "ru", null]);
    // Kaynak dil EN: ipucu EN diline döner, konfigürasyon yazıldı.
    mod.setPlayerLang("en");
    s = mod.getSnapshot();
    expect(s.playerLang).toBe("en");
    expect(s.clue.kind).toBe("word");
    expect(changes.at(-1)!.sourceLang).toBe("en");
    // Zafer sonrası değişim yok sayılır.
    solve(mod);
    expect(mod.getSnapshot().phase).toBe("victory");
    mod.setSlotLang(0, null);
    expect(mod.getSnapshot().slots[0]!.lang).toBe("tr");
  });

  test("K16: hizalama zafer değil; yanlış onay save/skor/hamle üretmez, mandal onayı zafer", () => {
    const mod = make("kasa", "kolay");
    const saves: unknown[] = [];
    mod.on("saveRequested", (e) => saves.push(e.payload));
    // Başlangıçta hizalı değil → yanlış onay.
    mod.confirm();
    let s = mod.getSnapshot();
    expect(s.phase).toBe("playing");
    expect(s.wrongConfirms).toBe(1);
    expect(s.moves).toBe(0);
    expect(s.score).toBe(0);
    expect(saves).toHaveLength(0);
    // Hizala ama onaylama: hâlâ oyunda.
    align(mod);
    s = mod.getSnapshot();
    expect(s.phase).toBe("playing");
    expect(s.solved).toBe(true);
    expect(saves).toHaveLength(0);
    // Mandal onayı → zafer + tek kayıt.
    mod.confirm();
    s = mod.getSnapshot();
    expect(s.phase).toBe("victory");
    expect(s.stars).toBe(3);
    expect(saves).toEqual([{ mode: "kasa", tier: "kolay", levelNo: 1, completed: true }]);
    mod.confirm();
    expect(saves).toHaveLength(1);
  });

  test("ders açıkken girdi reddedilir; kapatınca onTutorialDone çağrılır", () => {
    let done = 0;
    const mod = make("kasa", "kolay", {
      tutorial: true,
      onTutorialDone: () => {
        done += 1;
      },
    });
    const before = mod.getSnapshot();
    expect(before.showTutorial).toBe(true);
    expect(before.hintAvailable).toBe(false);
    mod.rotate(0, 1);
    expect(mod.getSnapshot()).toEqual(before);
    mod.dismissTutorial();
    expect(done).toBe(1);
    expect(mod.getSnapshot().showTutorial).toBe(false);
  });
});
