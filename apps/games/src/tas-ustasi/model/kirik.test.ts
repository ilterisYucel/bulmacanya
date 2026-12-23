import { describe, expect, test } from "bun:test";
import {
  applyKirikHint,
  clearKirikHint,
  createKirik,
  evalKirik,
  flipKirik,
  kirikHintOp,
  toKirikSnapshot,
  undoKirik,
} from "./kirik";
import { Rng } from "./rng";
import { KIRIK_RULES } from "./tiers";

describe("Kırık Taş — Kırık Tablet üretimi (K25)", () => {
  test("kademe = dama boyutu: Kolay 5×5 · Orta 6×6 · Zor 7×7; hedefler pozitif", () => {
    const expected = {
      kolay: { size: 5, dead: 0 },
      orta: { size: 6, dead: 2 },
      zor: { size: 7, dead: 0 },
    } as const;
    for (const tier of ["kolay", "orta", "zor"] as const) {
      const { size, dead } = expected[tier];
      const rule = KIRIK_RULES[tier];
      const s = createKirik(tier, 0, new Rng(7));
      expect(s.cols).toBe(size);
      expect(s.rows).toBe(size);
      expect(s.cells).toHaveLength(size * size);
      let numbers = 0;
      for (let i = 0; i < s.cells.length; i++) {
        const r = Math.floor(i / size);
        const c = i % size;
        if ((r + c) % 2 === 0) {
          expect(s.cells[i]!.kind).toBe("number");
          numbers++;
        } else {
          expect(s.cells[i]!.kind).toBe("operator");
        }
      }
      expect(numbers).toBe(Math.ceil((size * size) / 2));
      expect(s.rowTargets).toHaveLength(size);
      expect(s.colTargets).toHaveLength(size);
      expect(s.rowTargets.every((t) => t > 0)).toBe(true);
      expect(s.colTargets.every((t) => t > 0)).toBe(true);
      expect(s.rowSide).toHaveLength(size);
      expect(s.colSide).toHaveLength(size);
      for (const side of s.rowSide) expect(["left", "right"]).toContain(side);
      for (const side of s.colSide) expect(["top", "bottom"]).toContain(side);
      // K26: uçlar tek yön — tüm satırlar aynı yanda, tüm sütunlar aynı uçta.
      expect(new Set(s.rowSide).size).toBe(1);
      expect(new Set(s.colSide).size).toBe(1);
      const snap = toKirikSnapshot(s);
      expect(snap.deadCells).toHaveLength(dead);
      if (size === 6) expect([...snap.deadCells].sort((a, b) => a - b)).toEqual([5, 30]);
      expect(s.par).toBeGreaterThanOrEqual(rule.minPar);
      expect(s.par).toBeLessThanOrEqual(rule.broken);
      expect(s.clickLimit).toBe(s.par + rule.clickMargin);
      expect(snap.deadEnd).toBe(false);
      expect(snap.hintAvailable).toBe(true);
      // Başlangıçta tüm zincirler hedefte değil (bulmaca bozuk).
      expect(
        snap.rowResults.every((v, i) => v === snap.rowTargets[i]) &&
          snap.colResults.every((v, i) => v === snap.colTargets[i]),
      ).toBe(false);
    }
  });

  test("determinizm: aynı tohum aynı tablet (hedef uçları dahil)", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      expect(createKirik(tier, 0, new Rng(42))).toEqual(createKirik(tier, 0, new Rng(42)));
    }
  });

  test("paylaşımlı işaret: tek çevirme hem satır hem sütun sonucunu değiştirir", () => {
    const s = createKirik("kolay", 0, new Rng(7));
    const before = toKirikSnapshot(s);
    let found = false;
    for (let i = 0; i < s.cells.length; i++) {
      if (s.cells[i]!.kind !== "operator") continue;
      const after = toKirikSnapshot(flipKirik(s, i));
      if (after.clicks !== 1) continue; // ölü taş değil
      const rowChanged = after.rowResults.some((v, r) => v !== before.rowResults[r]);
      const colChanged = after.colResults.some((v, c) => v !== before.colResults[c]);
      if (rowChanged && colChanged) {
        found = true;
        break;
      }
    }
    expect(found).toBe(true);
  });

  test("hedef uçları oyun başına tek yön + tohumla değişir (her iki yön de görülür)", () => {
    const rowSides = new Set<string>();
    const colSides = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const s = createKirik("kolay", 0, new Rng(seed));
      expect(new Set(s.rowSide).size).toBe(1);
      expect(new Set(s.colSide).size).toBe(1);
      rowSides.add(s.rowSide[0]!);
      colSides.add(s.colSide[0]!);
    }
    expect([...rowSides].sort()).toEqual(["left", "right"]);
    expect([...colSides].sort()).toEqual(["bottom", "top"]);
  });

  test("soldan sağa |a−b| değerlendirmesi (K18 kuralı korunur)", () => {
    expect(evalKirik([5, 3, 4], ["sub", "add"])).toBe(6);
    expect(evalKirik([2, 3, 4], ["add", "sub"])).toBe(1);
    expect(evalKirik([3, 5, 2], ["sub", "sub"])).toBe(0);
    expect(evalKirik([4, 2], ["add"])).toBe(6);
  });
});

describe("Kırık Taş — çevirme, geri alma, ipucu, çıkmaz (K25)", () => {
  test("ipucu çevrimi hedefe götürür: tüm satır ve sütunlar eşitlenir → zafer + 3★", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      let cur = createKirik(tier, 0, new Rng(13));
      const par = cur.par;
      for (let i = 0; i < 12 && cur.phase === "playing"; i++) {
        const op = kirikHintOp(cur);
        expect(op, `${tier}/${i}`).not.toBeNull();
        cur = flipKirik(cur, op!);
      }
      expect(cur.phase, tier).toBe("victory");
      expect(cur.clicks).toBe(par);
      expect(cur.stars).toBe(3);
      const snap = toKirikSnapshot(cur);
      expect(snap.rowResults).toEqual(snap.rowTargets);
      expect(snap.colResults).toEqual(snap.colTargets);
      expect(cur.score).toBe(par * 10 + (cur.clickLimit - par) * 5);
    }
  });

  test("çevirme 1 tık yakar, geri alma 1 tık yakar ve işareti geri alır", () => {
    const s = createKirik("kolay", 0, new Rng(3));
    const op = kirikHintOp(s)!;
    const flipped = flipKirik(s, op);
    expect(flipped.clicks).toBe(1);
    expect(flipped.cells[op]).not.toEqual(s.cells[op]);
    const undone = undoKirik(flipped);
    expect(undone.clicks).toBe(2);
    expect(undone.cells).toEqual(s.cells);
    const empty = undoKirik(undone);
    expect(empty).toBe(undone);
  });

  test("6×6 ölü köşe taşları çevrilemez (tık yakmaz); sayı hücresine dokunmak da yok sayılır", () => {
    const s = createKirik("orta", 0, new Rng(9));
    expect(s.cols).toBe(6);
    expect(flipKirik(s, 5)).toBe(s); // (0,5) ölü köşe
    expect(flipKirik(s, 30)).toBe(s); // (5,0) ölü köşe
    const numberIdx = s.cells.findIndex((c) => c.kind === "number");
    expect(flipKirik(s, numberIdx)).toBe(s);
  });

  test("bütçe bitince kayıp; çıkmaz (deadEnd) kalan tıkla çözüm yokken doğru raporlanır", () => {
    const s = createKirik("kolay", 0, new Rng(3));
    // Aynı işareti çevirip geri çevirerek bütçeyi yak (par ≥ 2 → tek çevirme çözmez).
    let guard = 0;
    const targetCell = (() => {
      for (let i = 0; i < s.cells.length; i++) {
        if (flipKirik(s, i).clicks === 1) return i;
      }
      return -1;
    })();
    expect(targetCell).toBeGreaterThanOrEqual(0);
    let cur = s;
    while (cur.phase === "playing" && guard < 20) {
      cur = flipKirik(cur, targetCell);
      guard++;
    }
    expect(cur.phase).toBe("gameover");
    expect(cur.clicks).toBe(cur.clickLimit);

    // Çıkmaz: par ≥ 2 olan tahtada kalan 1 tık yetmez.
    const start = createKirik("kolay", 0, new Rng(21));
    expect(start.par).toBeGreaterThanOrEqual(2);
    const almost = { ...start, clicks: start.clickLimit - 1 };
    const snap = toKirikSnapshot(almost);
    expect(snap.deadEnd).toBe(true);
    expect(snap.hintAvailable).toBe(false);
    expect(kirikHintOp(almost)).toBeNull();
  });

  test("ipucu uygulama/temizleme ve adım başına 1 hak", () => {
    const s = createKirik("zor", 0, new Rng(5));
    const op = kirikHintOp(s);
    expect(op).not.toBeNull();
    const hinted = applyKirikHint(s, op!);
    expect(hinted.hintOp).toBe(op!);
    expect(hinted.hintUsedThisStep).toBe(true);
    expect(clearKirikHint(hinted).hintOp).toBeNull();
    expect(flipKirik(hinted, op!).hintUsedThisStep).toBe(false);
  });
});
