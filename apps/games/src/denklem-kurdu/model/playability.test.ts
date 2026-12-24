import { describe, expect, test } from "bun:test";
import { answerKelime, createKelime, kelimeHintOption, toKelimeSnapshot } from "./kelime";
import { createSerisi, flipSerisi, serisiHintOp, toSerisiSnapshot } from "./serisi";
import { createGunluk } from "./gunluk";
import { mulberry32 } from "./rng";

const SEEDS = Array.from({ length: 20 }, (_, i) => 100 + i * 37);

describe("DenklemKurdu — çözülebilirlik garantisi (SC-1)", () => {
  test("Kelime Avı: 3 kademe × 20 tohum — tüm harfler açılır (zafer, 3★)", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (const seed of SEEDS) {
        let s = createKelime(tier, 0, "tr", mulberry32(seed));
        const len = s.word.length;
        for (let i = 0; i < len; i++) {
          const eq = s.equations[s.current!]!;
          s = answerKelime(s, eq.options.indexOf(eq.result));
        }
        expect(s.phase, `${tier}/${seed}`).toBe("victory");
        expect(s.revealed.every(Boolean)).toBe(true);
        expect(s.stars).toBe(3);
      }
    }
  });

  test("İşlem Serisi: 3 kademe × 20 tohum — ipucu çevrimi zaferle biter (par tık, 3★)", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (const seed of SEEDS) {
        let s = createSerisi(tier, 0, mulberry32(seed));
        for (let step = 0; step < 24 && s.phase === "playing"; step++) {
          const op = serisiHintOp(s);
          expect(op, `${tier}/${seed}/${step}`).not.toBeNull();
          s = flipSerisi(s, op!);
        }
        expect(s.phase, `${tier}/${seed}`).toBe("victory");
        expect(s.clicks).toBe(s.par);
        expect(s.stars).toBe(3);
      }
    }
  });

  test("Günlük Denklem: 3 kademe × 24 saat — ipucu çevrimi zaferle biter", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (let slot = 0; slot < 24; slot++) {
        let s = createGunluk(tier, slot, "2026-12-24", 23);
        for (let step = 0; step < 16 && s.phase === "playing"; step++) {
          const op = serisiHintOp(s);
          expect(op, `${tier}/${slot}/${step}`).not.toBeNull();
          s = flipSerisi(s, op!);
        }
        expect(s.phase, `${tier}/${slot}`).toBe("victory");
        expect(s.clicks).toBe(s.par);
      }
    }
  });
});

describe("DenklemKurdu — fuzz (SC-2, 200 tohum × 3 kademe)", () => {
  test("İşlem Serisi: rastgele çevirmeler sonrası ipucu çözüme götürür ya da deadEnd doğru", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (let i = 0; i < 200; i++) {
        const seed = 1000 + i * 31;
        let s = createSerisi(tier, 0, mulberry32(seed));
        const playRng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
        const taps = Math.floor(playRng() * 4);
        for (let step = 0; step < taps && s.phase === "playing"; step++) {
          const idx = Math.floor(playRng() * s.ops.length);
          s = flipSerisi(s, idx);
        }
        if (s.phase !== "playing") {
          expect(["victory", "gameover"]).toContain(s.phase);
          continue;
        }
        let t = s;
        for (let step = 0; step < 24 && t.phase === "playing"; step++) {
          const op = serisiHintOp(t);
          if (op === null) break;
          t = flipSerisi(t, op);
        }
        if (t.phase === "victory") {
          expect(t.clicks).toBeLessThanOrEqual(t.clickLimit);
          expect(t.stars).toBeGreaterThanOrEqual(1);
        } else {
          const snap = toSerisiSnapshot(s);
          expect(snap.deadEnd, `${tier}/${seed}`).toBe(true);
          expect(snap.hintAvailable, `${tier}/${seed}`).toBe(false);
        }
      }
    }
  });

  test("Kelime Avı: rastgele seçimler sonrası ipucu doğru seçeneği gösterir, oyun biterse tutarlı", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (let i = 0; i < 100; i++) {
        const seed = 2000 + i * 29;
        let s = createKelime(tier, 0, "tr", mulberry32(seed));
        const playRng = mulberry32((seed ^ 0x51ed270b) >>> 0);
        const taps = Math.floor(playRng() * 4);
        for (let step = 0; step < taps && s.phase === "playing"; step++) {
          const eq = s.equations[s.current!]!;
          s = answerKelime(s, Math.floor(playRng() * eq.options.length));
        }
        if (s.phase !== "playing") {
          expect(["victory", "gameover"]).toContain(s.phase);
          continue;
        }
        const hint = kelimeHintOption(s);
        expect(hint, `${tier}/${seed}`).not.toBeNull();
        const eq = s.equations[s.current!]!;
        expect(eq.options[hint!]).toBe(eq.result);
        expect(toKelimeSnapshot(s).hintAvailable).toBe(true);
      }
    }
  });
});
