import { describe, expect, test } from "bun:test";
import { dailyDate, dailySeed, createGunluk, dailyKolayPatterns } from "./gunluk";
import { flipSerisi, serisiHintOp, toSerisiSnapshot } from "./serisi";
import { GUNLUK_RULES } from "./tiers";

describe("Günlük Denklem — tohum ve üretim (K5/UC-4)", () => {
  test("AK-4.1: aynı tarih+saat+kademe aynı bulmaca; farklı saat farklı bulmaca", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      const a = createGunluk(tier, 9, "2026-12-24", 23);
      const b = createGunluk(tier, 9, "2026-12-24", 23);
      expect(a).toEqual(b);
      expect(a.dailyHour).toBe(9);
      expect(a.dailyDate).toBe("2026-12-24");
      expect(a.mode).toBe("gunluk");
      const other = createGunluk(tier, 10, "2026-12-24", 23);
      expect(
        `${other.start}|${other.steps.join(",")}|${other.target}|${other.ops.join("")}`,
      ).not.toBe(`${a.start}|${a.steps.join(",")}|${a.target}|${a.ops.join("")}`);
      const nextDay = createGunluk(tier, 9, "2026-12-25", 23);
      expect(dailySeed("2026-12-24", 9, tier)).not.toBe(
        dailySeed("2026-12-25", 9, tier),
      );
      expect(nextDay.dailyDate).toBe("2026-12-25");
    }
  });

  test("K15 kademe: 2/3/4 işaret (havuzlar); par ≥ minPar; bütçe par+pay", () => {
    const expected = {
      kolay: { ops: 2, margin: 3 },
      orta: { ops: 3, margin: 2 },
      zor: { ops: 4, margin: 1 },
    } as const;
    for (const tier of ["kolay", "orta", "zor"] as const) {
      const rule = GUNLUK_RULES[tier];
      for (let slot = 0; slot < 24; slot++) {
        const s = createGunluk(tier, slot, "2026-12-24", 23);
        expect(s.ops).toHaveLength(expected[tier].ops);
        expect(s.ops.every((op) => rule.opPool.includes(op))).toBe(true);
        expect(s.target).toBeGreaterThanOrEqual(rule.minTarget);
        expect(s.target).toBeLessThanOrEqual(rule.maxTarget);
        expect(s.par).toBeGreaterThanOrEqual(rule.minPar);
        // Yönlü çevrim: en fazla 3 dokunuş/pozisyon.
        expect(s.par).toBeLessThanOrEqual(3 * expected[tier].ops);
        expect(s.clickLimit).toBe(s.par + expected[tier].margin);
        // Kolay'da parantez yok; Orta/Zor'da tohumla gelebilir.
        if (tier === "kolay") expect(s.paren).toBe(false);
      }
    }
  });

  test("K14/K15: Günlük Orta/Zor'da sabit parantez şekli tohumla gelir (hem parantezli hem düz)", () => {
    for (const tier of ["orta", "zor"] as const) {
      const flags = new Set<boolean>();
      for (let slot = 0; slot < 24; slot++) {
        const s = createGunluk(tier, slot, "2026-12-24", 23);
        flags.add(s.paren);
      }
      expect(flags.has(true), tier).toBe(true);
      expect(flags.has(false), tier).toBe(true);
    }
  });

  test("K15/K16: Günlük Kolay 2 işaretli (+ −); par desene göre 1 veya 2; bütçe par+3", () => {
    for (let slot = 0; slot < 24; slot++) {
      const s = createGunluk("kolay", slot, "2026-12-24", 23);
      expect(s.ops).toHaveLength(2);
      expect(s.ops.every((op) => op === "+" || op === "-")).toBe(true);
      expect([1, 2]).toContain(s.par);
      expect(s.clickLimit).toBe(s.par + 3);
    }
  });

  test("K16: günlük Kolay desen takvimi — 8 sol · 8 sağ · 8 ikisi birden; ardışık aynı desen yok", () => {
    const patterns = dailyKolayPatterns("2026-12-24");
    expect(patterns).toHaveLength(24);
    const counts = { left: 0, right: 0, both: 0 };
    for (const p of patterns) counts[p] += 1;
    expect(counts).toEqual({ left: 8, right: 8, both: 8 });
    for (let i = 1; i < patterns.length; i++) {
      expect(patterns[i], `yuva ${i}`).not.toBe(patterns[i - 1]);
    }
    // Her 3'lü paket birer sol/sağ/both içerir.
    for (let g = 0; g < 8; g++) {
      const group = patterns.slice(g * 3, g * 3 + 3);
      expect(new Set(group).size).toBe(3);
    }
    // Determinizm + gün değişiminde farklı sıra.
    expect(dailyKolayPatterns("2026-12-24")).toEqual(patterns);
    expect(dailyKolayPatterns("2026-12-25")).not.toEqual(patterns);
  });

  test("K16: Kolay'da yuva deseni = başlangıç↔çözüm farkı; benzersiz çözüm; 24 yuva 8/8/8", () => {
    const date = "2026-12-24";
    const patterns = dailyKolayPatterns(date);
    const seen = { left: 0, right: 0, both: 0 };
    for (let slot = 0; slot < 24; slot++) {
      const s = createGunluk("kolay", slot, date, 23);
      const solved: string[][] = [];
      for (const a of ["+", "-"] as const) {
        for (const b of ["+", "-"] as const) {
          const ops: ("+" | "-")[] = [a, b];
          let acc = s.start;
          for (let i = 0; i < s.steps.length; i++) acc = ops[i] === "+" ? acc + s.steps[i]! : acc - s.steps[i]!;
          if (acc === s.target) solved.push(ops);
        }
      }
      expect(solved, `yuva ${slot}`).toHaveLength(1);
      const solution = solved[0]!;
      const differs = [0, 1].filter((i) => s.ops[i] !== solution[i]);
      const pattern = differs.length === 2 ? "both" : differs[0] === 0 ? "left" : "right";
      expect(pattern, `yuva ${slot}`).toBe(patterns[slot]!);
      expect(s.par).toBe(differs.length);
      seen[pattern] += 1;
    }
    expect(seen).toEqual({ left: 8, right: 8, both: 8 });
  });

  test("K16: çözüm kombinasyonları dengeli dağılır (++ / +− / −+ / −− ≈ %25)", () => {
    const counts: Record<string, number> = { "++": 0, "+-": 0, "-+": 0, "--": 0 };
    const total = 240;
    for (let i = 0; i < total; i++) {
      const date = `2026-12-${String(1 + (i % 24)).padStart(2, "0")}`;
      const s = createGunluk("kolay", i % 24, date, 23);
      for (const a of ["+", "-"] as const) {
        for (const b of ["+", "-"] as const) {
          const ops: ("+" | "-")[] = [a, b];
          let acc = s.start;
          for (let j = 0; j < s.steps.length; j++) acc = ops[j] === "+" ? acc + s.steps[j]! : acc - s.steps[j]!;
          if (acc === s.target) counts[a + b] = (counts[a + b] ?? 0) + 1;
        }
      }
    }
    for (const key of Object.keys(counts)) {
      const share = counts[key]! / total;
      expect(share, key).toBeGreaterThan(0.15);
      expect(share, key).toBeLessThan(0.35);
    }
  });

  test("günlük tohum günlük tarihle değişir; dailyDate yerel tarih formatı", () => {
    expect(dailyDate(new Date(2026, 11, 24))).toBe("2026-12-24");
    expect(dailyDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  test("AK-4.2: Yeniden aynı bulmacayı sıfırlar; nextLevel açık saat sınırına saygılı", () => {
    const s = createGunluk("orta", 4, "2026-12-24", 6);
    const snap = toSerisiSnapshot(s);
    expect(snap.hasNext).toBe(true); // 4 < 6
    const last = createGunluk("orta", 6, "2026-12-24", 6);
    expect(toSerisiSnapshot(last).hasNext).toBe(false); // sınırda
    // İpucu çevrimi günlükte de hedefe götürür.
    let cur = s;
    for (let i = 0; i < 16 && cur.phase === "playing"; i++) {
      const op = serisiHintOp(cur);
      expect(op).not.toBeNull();
      cur = flipSerisi(cur, op!);
    }
    expect(cur.phase).toBe("victory");
  });
});
