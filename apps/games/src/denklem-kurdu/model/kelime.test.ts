import { describe, expect, test } from "bun:test";
import { ALPHABETS } from "@bulmacanya/shared";
import { evalExpr, isMulDiv } from "./expr";
import {
  answerKelime,
  applyKelimeHint,
  clearKelimeHint,
  createKelime,
  kelimeHintOption,
  letterCode,
  makeEquation,
  toKelimeSnapshot,
} from "./kelime";
import { KELIME_RULES } from "./tiers";
import { mulberry32 } from "./rng";

function wonIndex(equation: { options: number[]; result: number }): number {
  return equation.options.indexOf(equation.result);
}

describe("Kelime Avı — üretim (K3/K14/UC-2)", () => {
  test("her kademe: kelime uzunluğu = denklem sayısı; öncelikli değer = harf kodu; seçenekler tekil", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      const rule = KELIME_RULES[tier];
      for (let seed = 1; seed <= 20; seed++) {
        const s = createKelime(tier, seed, "tr", mulberry32(seed * 101 + 7));
        expect(s.word.length).toBeGreaterThanOrEqual(3);
        expect(s.equations).toHaveLength(s.word.length);
        expect(s.revealed.every((r) => r === false)).toBe(true);
        expect(s.wrongsLeft).toBe(3);
        expect(s.current).toBe(0);
        for (let i = 0; i < s.word.length; i++) {
          const eq = s.equations[i]!;
          expect(evalExpr(eq.terms, eq.ops)).toBe(eq.result);
          expect(eq.result).toBe(letterCode(s.word[i]!, "tr"));
          expect(eq.ops).toHaveLength(rule.opCount);
          expect(eq.ops.every((op) => rule.opPool.includes(op))).toBe(true);
          if (rule.requireMul) expect(eq.ops.some(isMulDiv)).toBe(true);
          expect(eq.options).toHaveLength(rule.optionCount);
          expect(new Set(eq.options).size).toBe(eq.options.length);
          expect(eq.options).toContain(eq.result);
          expect(eq.terms.every((v) => v >= 1 && v <= rule.maxValue)).toBe(true);
        }
      }
    }
  });

  test("K14: kademe işaret havuzu (Kolay +−, Orta +−×, Zor +−×÷)", () => {
    expect(KELIME_RULES.kolay.opPool).toEqual(["+", "-"]);
    expect(KELIME_RULES.orta.opPool).toEqual(["+", "-", "*"]);
    expect(KELIME_RULES.zor.opPool).toEqual(["+", "-", "*", "/"]);
    // Orta'da 20 tohum içinde × görülür; Kolay'da hiç görülmez.
    const ortaOps = new Set<string>();
    const kolayOps = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const orta = createKelime("orta", seed, "tr", mulberry32(seed));
      for (const eq of orta.equations) for (const op of eq.ops) ortaOps.add(op);
      const kolay = createKelime("kolay", seed, "tr", mulberry32(seed));
      for (const eq of kolay.equations) for (const op of eq.ops) kolayOps.add(op);
    }
    expect(ortaOps.has("*")).toBe(true);
    expect(kolayOps.has("*")).toBe(false);
  });

  test("determinizm: aynı tohum aynı kelime ve denklemler", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      expect(createKelime(tier, 2, "tr", mulberry32(42))).toEqual(
        createKelime(tier, 2, "tr", mulberry32(42)),
      );
    }
  });

  test("tüm alfabelerde (TR/EN/RU) her harf kodu için denklem üretilebilir", () => {
    for (const lang of ["tr", "en", "ru"] as const) {
      const size = ALPHABETS[lang].length;
      for (const tier of ["kolay", "orta", "zor"] as const) {
        const rule = KELIME_RULES[tier];
        const rng = mulberry32(99);
        for (let code = 1; code <= size; code++) {
          const eq = makeEquation(code, rule, size, rng);
          expect(evalExpr(eq.terms, eq.ops), `${lang}/${tier}/${code}`).toBe(code);
        }
      }
    }
  });

  test("dil havuzu: EN ve RU kelimeleri de üretilir", () => {
    for (const lang of ["en", "ru"] as const) {
      const s = createKelime("kolay", 1, lang, mulberry32(5));
      expect(s.lang).toBe(lang);
      expect(s.word.length).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < s.word.length; i++) {
        expect(s.equations[i]!.result).toBe(letterCode(s.word[i]!, lang));
      }
    }
  });
});

describe("K14: matematik önceliği ve tam bölme (expr)", () => {
  test("× ÷ önce, + − sonra; aynı öncelik soldan sağa", () => {
    expect(evalExpr([2, 3, 4], ["+", "*"])).toBe(14);
    expect(evalExpr([2, 3, 4], ["*", "+"])).toBe(10);
    expect(evalExpr([12, 3, 2], ["/", "+"])).toBe(6);
    expect(evalExpr([10, 4, 2], ["-", "/"])).toBe(8);
    expect(evalExpr([6, 2, 3], ["/", "/"])).toBe(1);
    expect(evalExpr([10, 3, 2], ["-", "-"])).toBe(5);
  });

  test("bölme yalnız tam bölünürse geçerli; değilse null", () => {
    expect(evalExpr([7, 3], ["/"])).toBeNull();
    expect(evalExpr([8, 3, 2], ["/", "+"])).toBeNull();
    expect(evalExpr([8, 2, 2], ["/", "+"])).toBe(6);
  });
});

describe("Kelime Avı — oynanış (K3/UC-2)", () => {
  test("doğru seçimler kelimeyi bitirir: zafer + bonus + 3★", () => {
    const s = createKelime("kolay", 1, "tr", mulberry32(11));
    const start = toKelimeSnapshot(s);
    expect(start.hintAvailable).toBe(true);
    let cur = s;
    for (let i = 0; i < cur.word.length; i++) {
      const eq = cur.equations[cur.current!]!;
      cur = answerKelime(cur, wonIndex(eq));
      expect(cur.revealed[i]).toBe(true);
    }
    expect(cur.phase).toBe("victory");
    expect(cur.stars).toBe(3);
    expect(cur.score).toBe(cur.word.length * 10 + 20);
    expect(cur.current).toBeNull();
  });

  test("yanlış seçim hata hakkını düşürür; 3 yanlışta kayıp", () => {
    const s = createKelime("orta", 1, "tr", mulberry32(21));
    const eq = s.equations[0]!;
    const wrong = eq.options.findIndex((v) => v !== eq.result);
    let cur = answerKelime(s, wrong);
    expect(cur.wrongsLeft).toBe(2);
    expect(cur.phase).toBe("playing");
    expect(cur.revealed[0]).toBe(false);
    cur = answerKelime(cur, wrong);
    expect(cur.wrongsLeft).toBe(1);
    cur = answerKelime(cur, wrong);
    expect(cur.wrongsLeft).toBe(0);
    expect(cur.phase).toBe("gameover");
    expect(answerKelime(cur, wrong)).toBe(cur);
  });

  test("1 yanlışla zafer 2★, 2 yanlışla zafer 1★; aralık dışı indeks no-op", () => {
    const base = createKelime("kolay", 3, "tr", mulberry32(31));
    const solve = (wrongCount: number) => {
      let cur = base;
      for (let w = 0; w < wrongCount; w++) {
        const eq = cur.equations[cur.current!]!;
        cur = answerKelime(cur, eq.options.findIndex((v) => v !== eq.result));
      }
      for (let i = 0; i < cur.word.length; i++) {
        const eq = cur.equations[cur.current!]!;
        cur = answerKelime(cur, wonIndex(eq));
      }
      return cur;
    };
    expect(answerKelime(base, -1)).toBe(base);
    expect(answerKelime(base, 99)).toBe(base);
    expect(solve(0).stars).toBe(3);
    expect(solve(1).stars).toBe(2);
    expect(solve(2).stars).toBe(1);
    expect(solve(1).phase).toBe("victory");
  });

  test("ipucu: doğru seçeneğin indeksini vurgular; cevap otomatik verilmez", () => {
    const s = createKelime("zor", 1, "tr", mulberry32(41));
    const option = kelimeHintOption(s);
    expect(option).not.toBeNull();
    expect(s.equations[0]!.options[option!]).toBe(s.equations[0]!.result);
    const hinted = applyKelimeHint(s, option!);
    expect(hinted.hintOption).toBe(option!);
    expect(hinted.hintUsedThisStep).toBe(true);
    expect(hinted.revealed.every((r) => r === false)).toBe(true);
    expect(toKelimeSnapshot(hinted).hintAvailable).toBe(false);
    expect(clearKelimeHint(hinted).hintOption).toBeNull();
    const answered = answerKelime(hinted, wonIndex(hinted.equations[0]!));
    expect(answered.hintUsedThisStep).toBe(false);
    expect(answered.hintOption).toBeNull();
  });
});
