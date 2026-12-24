import { describe, expect, test } from "bun:test";
import { pickIndex, Rng } from "./rng";
import {
  createZincir,
  selectZincir,
  toZincirSnapshot,
  zincirHintPath,
} from "./zincir";
import { createKirik, flipKirik, kirikHintOp, toKirikSnapshot } from "./kirik";
import {
  acTasHintIndex,
  createAcTas,
  reachableAcTas,
  selectAcTas,
  toAcTasSnapshot,
  undoAcTas,
} from "./ac-tas";

const SEEDS = Array.from({ length: 20 }, (_, i) => 100 + i * 37);

describe("Denktaş — çözülebilirlik garantisi (SC-2/K17–K20)", () => {
  test("Zincir: 3 boyut × 20 tohum — solver ipucu yolu zaferle biter (par tık, 3★)", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (const seed of SEEDS) {
        const rng = new Rng(seed);
        let s = createZincir(tier, 0, rng);
        const solution = zincirHintPath(s);
        expect(solution, `${tier}/seed ${seed}`).not.toBeNull();
        for (const idx of solution!) s = selectZincir(s, idx);
        expect(s.phase, `${tier}/seed ${seed}`).toBe("victory");
        expect(s.accumulator).toBe(s.target);
        expect(s.clicks).toBe(s.par);
        expect(s.stars).toBe(3);
      }
    }
  });

  test("Kırık Taş: 3 kademe × 20 tohum — ipucu operatörleri zaferle biter (par tık)", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (const seed of SEEDS) {
        let s = createKirik(tier, 0, new Rng(seed));
        for (let step = 0; step < 8 && s.phase === "playing"; step++) {
          const op = kirikHintOp(s);
          expect(op, `${tier}/${seed}/${step}`).not.toBeNull();
          s = flipKirik(s, op!);
        }
        expect(s.phase, `${tier}/seed ${seed}`).toBe("victory");
        expect(s.clicks).toBe(s.par);
        expect(s.stars).toBe(3);
      }
    }
  });

  test("Aç Taş: 3 kademe × 20 tohum — tanık rota ipucu zaferle biter (K27)", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (const seed of SEEDS) {
        const rng = new Rng(seed);
        let s = createAcTas(tier, 0, rng);
        for (let step = 0; step < 20 && s.phase === "playing"; step++) {
          const idx = acTasHintIndex(s);
          expect(idx, `${tier}/${seed}/${step}`).not.toBeNull();
          expect(reachableAcTas(s)).toContain(idx!);
          s = selectAcTas(s, idx!, rng);
        }
        expect(s.phase, `${tier}/seed ${seed}`).toBe("victory");
        expect(s.hunger).toBe(100);
        expect(s.stars).toBe(3);
      }
    }
  });
});

describe("Denktaş — K22 fuzz (200 tohum × 3 kademe)", () => {
  test("rastgele oyun sonrası: ipucu varsa çözüme götürür, yoksa çıkmaz (deadEnd) doğru işaretlenir", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (let i = 0; i < 200; i++) {
        const seed = 1000 + i * 31;
        const rng = new Rng(seed);
        let s = createZincir(tier, 0, rng);
        const playRng = new Rng((seed ^ 0x9e3779b9) >>> 0);
        // Rastgele oyuncu: 0-3 geçerli dokunuş (dönüş/kural reddi olabilir).
        const taps = pickIndex(playRng, 4);
        for (let step = 0; step < taps && s.phase === "playing"; step++) {
          for (let attempt = 0; attempt < 25; attempt++) {
            const idx = pickIndex(playRng, s.cells.length);
            const next = selectZincir(s, idx);
            if (next !== s) {
              s = next;
              break;
            }
          }
        }
        if (s.phase !== "playing") {
          expect(["victory", "gameover"]).toContain(s.phase);
          continue;
        }
        const hint = zincirHintPath(s);
        if (hint) {
          let t = s;
          for (const idx of hint) t = selectZincir(t, idx);
          expect(t.phase, `${tier}/${seed}`).toBe("victory");
          expect(t.clicks).toBeLessThanOrEqual(t.clickLimit);
        } else {
          expect(toZincirSnapshot(s).deadEnd, `${tier}/${seed}`).toBe(true);
          expect(toZincirSnapshot(s).hintAvailable).toBe(false);
        }
      }
    }
  });
});

describe("Denktaş — K25 fuzz: Kırık Tablet (200 tohum × 3 kademe)", () => {
  test("rastgele çevirmeler sonrası: ipucu çözüme götürür ya da deadEnd doğru raporlanır", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (let i = 0; i < 200; i++) {
        const seed = 1000 + i * 31;
        let s = createKirik(tier, 0, new Rng(seed));
        const playRng = new Rng((seed ^ 0x85ebca6b) >>> 0);
        // Rastgele oyuncu: 0-3 geçerli işaret çevirmesi (ölü taş/sayı tık yakmaz).
        const taps = pickIndex(playRng, 4);
        for (let step = 0; step < taps && s.phase === "playing"; step++) {
          for (let attempt = 0; attempt < 25; attempt++) {
            const idx = pickIndex(playRng, s.cells.length);
            const next = flipKirik(s, idx);
            if (next !== s) {
              s = next;
              break;
            }
          }
        }
        if (s.phase !== "playing") {
          expect(["victory", "gameover"]).toContain(s.phase);
          continue;
        }
        let t = s;
        for (let step = 0; step < 14 && t.phase === "playing"; step++) {
          const op = kirikHintOp(t);
          if (op === null) break;
          t = flipKirik(t, op);
        }
        if (t.phase === "victory") {
          expect(t.clicks, `${tier}/${seed}`).toBeLessThanOrEqual(t.clickLimit);
        } else {
          const snap = toKirikSnapshot(s);
          expect(snap.deadEnd, `${tier}/${seed}`).toBe(true);
          expect(snap.hintAvailable, `${tier}/${seed}`).toBe(false);
        }
      }
    }
  });
});

describe("Denktaş — K27 fuzz: Aç Taş Gezgin Bulmaca (200 tohum × 3 kademe)", () => {
  test("rastgele yeme/tuzak/geri alma: değişmezler tutarlı, kilitlenme yok", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (let i = 0; i < 200; i++) {
        const seed = 1000 + i * 31;
        const rng = new Rng(seed);
        let s = createAcTas(tier, 0, rng);
        const playRng = new Rng((seed ^ 0x27a11ce5) >>> 0);
        for (let step = 0; step < 30 && s.phase === "playing"; step++) {
          const snap = toAcTasSnapshot(s);
          const tag = `${tier}/${seed}/${step}`;
          expect(s.board.every((x) => x !== null), tag).toBe(true);
          expect(s.board.filter((x) => x?.hungry), tag).toHaveLength(1);
          expect(s.hunger % 25, tag).toBe(0);
          expect(snap.hungryIndex).toBe(s.board.findIndex((x) => x?.hungry));
          expect(
            snap.hintIndex === null || snap.reachable.includes(snap.hintIndex),
            tag,
          ).toBe(true);
          const choice = pickIndex(playRng, 3);
          if (choice === 0 && snap.canUndo) {
            s = undoAcTas(s);
          } else {
            const idx = snap.reachable[pickIndex(playRng, snap.reachable.length)]!;
            s = selectAcTas(s, idx, rng);
          }
        }
        expect(["playing", "victory", "gameover"]).toContain(s.phase);
      }
    }
  });
});
