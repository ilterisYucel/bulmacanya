import { describe, expect, test } from "bun:test";
import { applySerisiHint, clearSerisiHint } from "./serisi";
import {
  createSerisi,
  evalFinal,
  evalGunluk,
  evalSerisi,
  flipSerisi,
  serisiCanFinish,
  serisiHintOp,
  toSerisiSnapshot,
  undoSerisi,
  type SerisiState,
} from "./serisi";
import { SERISI_RULES } from "./tiers";
import { mulberry32 } from "./rng";

function custom(over: Partial<SerisiState>): SerisiState {
  return {
    mode: "islem-serisi",
    tier: "kolay",
    levelNo: 0,
    phase: "playing",
    start: 5,
    steps: [3],
    ops: ["+"],
    paren: false,
    target: 99,
    clicks: 0,
    par: 1,
    clickLimit: 10,
    score: 0,
    lastGain: 0,
    stars: 0,
    hintOp: null,
    hintUsedThisStep: false,
    skippedDiv: false,
    history: [],
    dailyHour: null,
    dailyDate: null,
    dailyHourLimit: 0,
    ...over,
  };
}

describe("İşlem Serisi — üretim (K4/K6/K14/UC-3)", () => {
  test("kademe: 3/4/5 işaret, değerler/hedef aralıkta; par = en az dokunuş; bütçe par+pay", () => {
    const expected = {
      kolay: { ops: 3, margin: 4, minTarget: 2, maxTarget: 12 },
      orta: { ops: 4, margin: 2, minTarget: 2, maxTarget: 24 },
      zor: { ops: 5, margin: 1, minTarget: 3, maxTarget: 30 },
    } as const;
    for (const tier of ["kolay", "orta", "zor"] as const) {
      const rule = SERISI_RULES[tier];
      for (let seed = 1; seed <= 20; seed++) {
        const s = createSerisi(tier, seed, mulberry32(seed * 53 + 3));
        expect(s.ops).toHaveLength(expected[tier].ops);
        expect(s.steps).toHaveLength(expected[tier].ops);
        expect(s.ops.every((op) => rule.opPool.includes(op))).toBe(true);
        expect(s.start).toBeGreaterThanOrEqual(1);
        expect(s.start).toBeLessThanOrEqual(rule.maxValue);
        expect(s.steps.every((v) => v >= 1 && v <= rule.maxValue)).toBe(true);
        expect(s.target).toBeGreaterThanOrEqual(expected[tier].minTarget);
        expect(s.target).toBeLessThanOrEqual(expected[tier].maxTarget);
        expect(evalFinal(s.start, s.steps, s.ops)).not.toBe(s.target);
        expect(s.par).toBeGreaterThanOrEqual(rule.minPar);
        // Çevrim yönlü: en fazla 3 dokunuş/pozisyon yeter (geri dönüş).
        expect(s.par).toBeLessThanOrEqual(3 * expected[tier].ops);
        expect(s.clickLimit).toBe(s.par + expected[tier].margin);
        expect(s.phase).toBe("playing");
      }
    }
  });

  test("determinizm: aynı tohum aynı merdiven", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      expect(createSerisi(tier, 2, mulberry32(77))).toEqual(
        createSerisi(tier, 2, mulberry32(77)),
      );
    }
  });

  test("evalSerisi soldan sağa işaretli: ara değer negatif; geçersiz bölme null", () => {
    expect(evalSerisi(2, [5], ["-"])).toEqual([-3]);
    expect(evalSerisi(4, [3, 2, 6], ["+", "-", "+"])).toEqual([7, 5, 11]);
    expect(evalSerisi(3, [4, 2, 3], ["*", "/", "+"])).toEqual([12, 6, 9]);
    expect(evalSerisi(7, [3], ["/"])).toEqual([null]);
    expect(evalSerisi(5, [3, 2], ["/", "+"])).toEqual([null, null]);
  });

  test("K14: evalGunluk matematik önceliği + sabit parantez", () => {
    expect(evalGunluk(2, [3, 4], ["+", "*"], false)).toBe(14);
    expect(evalGunluk(5, [2, 3, 4], ["+", "*", "-"], false)).toBe(7);
    expect(evalGunluk(5, [2, 3, 4], ["+", "*", "-"], true)).toBe(17);
    expect(evalGunluk(6, [2, 3, 4], ["/", "*", "-"], true)).toBe(5);
    expect(evalGunluk(5, [2, 3, 4], ["/", "+", "+"], true)).toBeNull();
  });
});

describe("İşlem Serisi — oynanış (K4/K14/UC-3)", () => {
  test("ipucu çevrimi hedefe götürür: par tıkta zafer + 3★ + bonus", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      let cur = createSerisi(tier, 4, mulberry32(31));
      const par = cur.par;
      for (let i = 0; i < 24 && cur.phase === "playing"; i++) {
        const op = serisiHintOp(cur);
        expect(op, `${tier}/${i}`).not.toBeNull();
        cur = flipSerisi(cur, op!);
      }
      expect(cur.phase, tier).toBe("victory");
      expect(cur.clicks).toBe(par);
      expect(cur.stars).toBe(3);
      expect(evalFinal(cur.start, cur.steps, cur.ops)).toBe(cur.target);
      expect(cur.score).toBe(par * 10 + (cur.clickLimit - par) * 5);
    }
  });

  test("her dokunuş 1 tık yakar, işaret çevrimi + → − → × → ÷ → +; geri alma 1 tık", () => {
    const s = createSerisi("kolay", 1, mulberry32(5));
    const flipped = flipSerisi(s, 0);
    expect(flipped.clicks).toBe(1);
    expect(flipped.ops[0]).not.toBe(s.ops[0]);
    const undone = undoSerisi(flipped);
    expect(undone.clicks).toBe(2);
    expect(undone.ops).toEqual(s.ops);
    expect(undoSerisi(s)).toBe(s);
    expect(flipSerisi(s, 99)).toBe(s);
    expect(flipSerisi(s, -1)).toBe(s);
    const snap = toSerisiSnapshot(s);
    expect(snap.results).toEqual(evalSerisi(s.start, s.steps, s.ops));
    expect(snap.paren).toBe(false);
  });

  test("K14: geçersiz ÷ otomatik atlanır (yine 1 tık, skippedDiv bayrağı)", () => {
    // start 5, adım 3: 5 ÷ 3 tam değil → ÷ atlanır (5+3=8, 5−3=2, 5×3=15).
    // (Zor havuzu + − × ÷ — 4'lü çevrim.)
    let cur = custom({ tier: "zor", start: 5, steps: [3], ops: ["+"], target: 99 });
    cur = flipSerisi(cur, 0);
    expect(cur.ops).toEqual(["-"]);
    expect(cur.skippedDiv).toBe(false);
    cur = flipSerisi(cur, 0);
    expect(cur.ops).toEqual(["*"]);
    cur = flipSerisi(cur, 0);
    expect(cur.ops).toEqual(["+"]); // ÷ atlandı
    expect(cur.skippedDiv).toBe(true);
    expect(cur.clicks).toBe(3);

    // start 6, adım 3: 6 ÷ 3 = 2 tam → ÷ seçilebilir.
    let ok = custom({ tier: "zor", start: 6, steps: [3], ops: ["+"], target: 99 });
    ok = flipSerisi(flipSerisi(flipSerisi(ok, 0), 0), 0);
    expect(ok.ops).toEqual(["/"]);
    expect(ok.skippedDiv).toBe(false);
    expect(evalFinal(ok.start, ok.steps, ok.ops)).toBe(2);
  });

  test("bütçe bitince kayıp; çıkmaz (deadEnd) kalan tık yetmeyince doğru raporlanır", () => {
    const s = createSerisi("kolay", 2, mulberry32(9));
    expect(s.par).toBeGreaterThanOrEqual(2);
    let cur: SerisiState = s;
    let guard = 0;
    while (cur.phase === "playing" && guard < 40) {
      guard++;
      let picked: SerisiState | null = null;
      for (let i = 0; i < cur.ops.length; i++) {
        const next = flipSerisi(cur, i);
        if (next.phase !== "victory") {
          picked = next;
          break;
        }
      }
      expect(picked).not.toBeNull();
      cur = picked!;
    }
    expect(cur.phase).toBe("gameover");
    expect(cur.clicks).toBe(cur.clickLimit);

    const almost = { ...createSerisi("kolay", 3, mulberry32(13)) };
    almost.clicks = almost.clickLimit - 1;
    const snap = toSerisiSnapshot(almost);
    expect(snap.deadEnd).toBe(true);
    expect(snap.hintAvailable).toBe(false);
    expect(serisiCanFinish(almost)).toBe(false);
    expect(serisiHintOp(almost)).toBeNull();
  });

  test("ipucu: en kısa yoldaki ilk işaret; uygulama/temizleme ve adım başına hak", () => {
    const s = createSerisi("zor", 3, mulberry32(17));
    const op = serisiHintOp(s);
    expect(op).not.toBeNull();
    expect(toSerisiSnapshot(s).hintAvailable).toBe(true);
    const hinted = applySerisiHint(s, op!);
    expect(toSerisiSnapshot(hinted).hintAvailable).toBe(false);
    expect(clearSerisiHint(hinted).hintOp).toBeNull();
    const afterFlip = flipSerisi(s, op!);
    expect(afterFlip.hintUsedThisStep).toBe(false);
    expect(afterFlip.hintOp).toBeNull();
  });
});
