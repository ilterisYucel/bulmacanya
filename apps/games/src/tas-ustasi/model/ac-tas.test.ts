import { describe, expect, test } from "bun:test";
import {
  acTasHintPair,
  applyAcTasHint,
  clearAcTasHint,
  createAcTas,
  selectAcTas,
} from "./ac-tas";
import { Rng } from "./rng";
import { KIRIK_RULES } from "./tiers";

describe("Aç Taş — tahta, reçete, aşamalı hedefler (K19)", () => {
  test("tahta dolu, tek aç taş; kademe başlangıç/aşamaları", () => {
    const expected = {
      kolay: { size: 16, start: 2, stages: [10, 15] },
      orta: { size: 25, start: 3, stages: [10, 15, 20] },
      zor: { size: 25, start: 5, stages: [10, 15, 20, 30] },
    } as const;
    for (const tier of ["kolay", "orta", "zor"] as const) {
      const s = createAcTas(tier, 0, new Rng(4));
      expect(s.board).toHaveLength(expected[tier].size);
      expect(s.board.every((x) => x !== null)).toBe(true);
      const hungry = s.board.filter((x) => x?.hungry);
      expect(hungry).toHaveLength(1);
      expect(hungry[0]!.value).toBe(expected[tier].start);
      expect(s.stages).toEqual(expected[tier].stages);
      expect(s.stage).toBe(0);
      expect(s.hunger).toBe(100);
      expect(s.recipe?.kind).toBe("add");
    }
    expect(Object.keys(KIRIK_RULES)).toEqual(["kolay", "orta", "zor"]);
  });

  test("Kolay/Orta reçeteleri yalnız toplama; Zor'da çıkarma da üretilir", () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const tier of ["kolay", "orta"] as const) {
        expect(createAcTas(tier, 0, new Rng(seed)).recipe?.kind).toBe("add");
      }
    }
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      kinds.add(createAcTas("zor", 0, new Rng(seed)).recipe!.kind);
    }
    expect(kinds.has("add")).toBe(true);
    expect(kinds.has("sub")).toBe(true);
  });

  test("reçete çifti her zaman bulunur ve geçerlidir (ipucu çifti)", () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const tier of ["kolay", "orta", "zor"] as const) {
        const s = createAcTas(tier, 0, new Rng(seed));
        const pair = acTasHintPair(s);
        expect(pair, `${tier} seed ${seed}`).not.toBeNull();
      }
    }
  });

  test("AK-19.1: Kolay aşamalar [10,15] — 10'da aşama ilerler, 15'te zafer", () => {
    const rng = new Rng(21);
    let s = createAcTas("kolay", 0, rng);
    const seenStages = new Set<number>([s.stage]);
    for (let step = 0; step < 80 && s.phase === "playing"; step++) {
      const pair = acTasHintPair(s);
      expect(pair).not.toBeNull();
      s = selectAcTas(s, pair![0], rng);
      s = selectAcTas(s, pair![1], rng);
      if (s.phase === "playing") seenStages.add(s.stage);
      if (s.hungryValue >= 10 && s.hungryValue < 15) {
        expect(s.stage).toBe(1);
      }
    }
    expect(s.phase).toBe("victory");
    expect(seenStages.has(0)).toBe(true);
    expect(seenStages.has(1)).toBe(true);
    expect(s.hungryValue).toBeGreaterThanOrEqual(15);
    expect(s.stars).toBe(3);
    expect(s.hunger).toBe(100);
  });

  test("yanlış seçim açlığı −25 düşürür; 4 hatada kayıp; hamle/skor yanlışta değişmez", () => {
    const rng = new Rng(2);
    let s = createAcTas("kolay", 0, rng);
    const indices = s.board
      .map((stone, i) => ({ stone, i }))
      .filter(({ stone }) => stone && !stone.hungry)
      .map(({ i }) => i);
    const a = indices[0]!;
    const b = indices[1]!;
    const before = s.score;
    s = selectAcTas(s, a, rng);
    s = selectAcTas(s, b, rng);
    expect(s.hunger).toBe(75);
    expect(s.selected).toEqual([]);
    expect(s.score).toBe(before);
    expect(s.wrongFlash).toBe(1);
    for (let i = 0; i < 3; i++) {
      s = selectAcTas(s, a, rng);
      s = selectAcTas(s, b, rng);
    }
    expect(s.hunger).toBe(0);
    expect(s.phase).toBe("gameover");
  });

  test("ipucu durumu: uygula/temizle, adım başına 1", () => {
    const s = createAcTas("kolay", 0, new Rng(5));
    const pair = acTasHintPair(s)!;
    const hinted = applyAcTasHint(s, pair);
    expect(hinted.hintPair).toEqual(pair);
    expect(hinted.hintUsedThisStep).toBe(true);
    expect(clearAcTasHint(hinted).hintPair).toBeNull();
    expect(s.hintPair).toBeNull();
  });

  test("determinizm: aynı tohum aynı tahta/reçete", () => {
    expect(createAcTas("orta", 0, new Rng(42))).toEqual(createAcTas("orta", 0, new Rng(42)));
  });
});
