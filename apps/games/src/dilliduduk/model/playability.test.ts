import { describe, expect, test } from "bun:test";
import { LANGUAGES } from "@bulmacanya/shared";
import { confirm, createDilli, hintFor, rotate, toSnapshot, type DilliState } from "./game";
import { mulberry32 } from "./rng";

const SEEDS = Array.from({ length: 20 }, (_, i) => 100 + i * 37);

function solveWithHints(state: DilliState): DilliState {
  let cur = state;
  for (let step = 0; step < 80 && cur.phase === "playing"; step++) {
    const hint = hintFor(cur);
    if (!hint) break;
    cur = rotate(cur, hint.reel, hint.dir);
  }
  return cur.phase === "playing" ? confirm(cur) : cur;
}

describe("DilliDüdük — çözülebilirlik garantisi (SC-1)", () => {
  test("3 mod × 3 kademe × 20 tohum — ipucu çevrimi par hamlede zafer (3★)", () => {
    for (const mode of ["kasa", "dinle", "anlam"] as const) {
      for (const tier of ["kolay", "orta", "zor"] as const) {
        for (const seed of SEEDS) {
          const start = createDilli(mode, tier, 0, "tr", mulberry32(seed));
          const end = solveWithHints(start);
          expect(end.phase, `${mode}/${tier}/${seed}`).toBe("victory");
          expect(end.moves).toBe(end.par);
          expect(end.stars).toBe(3);
        }
      }
    }
  });

  test("tüm dillerde (oynanan dil tr/en/ru) üretim ve çözüm tutarlı", () => {
    for (const lang of LANGUAGES) {
      for (const mode of ["kasa", "dinle", "anlam"] as const) {
        const start = createDilli(mode, "orta", 0, lang, mulberry32(77));
        expect(start.playerLang).toBe(lang);
        const snap = toSnapshot(start);
        expect(snap.clue.kind).toBe(mode === "kasa" ? "word" : mode === "dinle" ? "audio" : "gloss");
        const end = solveWithHints(start);
        expect(end.phase).toBe("victory");
      }
    }
  });

  test("K17: slot konfigürasyonları (2 slot + boş, 1 slot, boşluklu) çözülebilir", () => {
    const configs: Array<readonly ("tr" | "en" | "ru" | null)[]> = [
      ["tr", "en", null],
      ["tr", null, "ru"],
      ["en", "ru", null],
      ["en", null, "tr"],
      [null, "tr", "en"],
      ["tr", null, null], // yalnız kaynak → kilit kuralı + koruma
      ["en", null, null], // yalnız serbest slot
      [null, null, null], // tümü boş → zafer yok (koruma)
    ];
    for (const slots of configs) {
      for (const mode of ["kasa", "dinle", "anlam"] as const) {
        for (const seed of [5, 17, 29]) {
          const start = createDilli(mode, "orta", 0, "tr", mulberry32(seed), slots);
          expect(start.slots.map((s) => s?.lang ?? null)).toEqual([...slots]);
          const activeCount = slots.filter((s) => s !== null).length;
          if (activeCount === 0) {
            // Tümü boş: ipucu yok, onay zafer üretmez.
            expect(hintFor(start)).toBeNull();
            expect(confirm(start).phase).toBe("playing");
            continue;
          }
          const freeCount = slots.filter(
            (s) => s !== null && !(mode !== "anlam" && s === "tr"),
          ).length;
          if (freeCount === 0) {
            // Yalnız kaynak slot: hiza "tam" ama koruma geçer.
            expect(start.par).toBe(0);
            expect(confirm(start).phase).toBe("playing");
            continue;
          }
          const end = solveWithHints(start);
          expect(end.phase, `${mode}/${slots.join("-")}/${seed}`).toBe("victory");
          expect(end.moves).toBe(end.par);
          expect(end.stars).toBe(3);
        }
      }
    }
  });

  test("rastgele döndürmeler sonrası ipucu hâlâ çözüme götürür (fuzz)", () => {
    for (const mode of ["kasa", "dinle", "anlam"] as const) {
      for (const tier of ["kolay", "orta", "zor"] as const) {
        for (let i = 0; i < 40; i++) {
          const seed = 1000 + i * 31;
          const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
          let s = createDilli(mode, tier, 0, "en", mulberry32(seed));
          const taps = Math.floor(rng() * 7);
          for (let t = 0; t < taps && s.phase === "playing"; t++) {
            const slot = Math.floor(rng() * s.slots.length);
            const dir = rng() < 0.5 ? 1 : -1;
            s = rotate(s, slot, dir as 1 | -1);
          }
          if (s.phase === "victory") continue;
          const end = solveWithHints(s);
          expect(end.phase, `${mode}/${tier}/${seed}`).toBe("victory");
          expect(end.moves).toBeGreaterThanOrEqual(s.moves);
        }
      }
    }
  });
});