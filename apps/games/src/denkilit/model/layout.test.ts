import { describe, expect, test } from "bun:test";
import {
  calculateLayout,
  chipSize,
  MIN_TOKEN,
  ringAt,
  ringRadius,
} from "./layout";
import { slotsFor } from "./tiers";
import type { DenkMode, DenkTier } from "./types";

const MODES: readonly DenkMode[] = ["denklem", "cark", "isin"];
const RINGS: Record<DenkMode, Record<DenkTier, number>> = {
  denklem: { kolay: 3, orta: 4, zor: 5 },
  cark: { kolay: 5, orta: 7, zor: 7 },
  isin: { kolay: 3, orta: 3, zor: 4 },
};

describe("Denkilit — kadran yerleşimi (K28)", () => {
  test("her mod/kademe 400×640 kutuda geçerli; token ≥ MIN_TOKEN", () => {
    for (const mode of MODES) {
      for (const tier of ["kolay", "orta", "zor"] as const) {
        const layout = calculateLayout(
          { width: 400, height: 640 },
          mode,
          RINGS[mode][tier],
        );
        expect(layout.valid, `${mode}/${tier}`).toBe(true);
        expect(layout.token).toBeGreaterThanOrEqual(MIN_TOKEN);
      }
    }
  });

  test("AK-28.6: 360px genişlikte Zor kademeler okunur (token ≥ 24, sayı çipi ≥ 0.84 token)", () => {
    for (const mode of MODES) {
      const layout = calculateLayout({ width: 360, height: 640 }, mode, RINGS[mode].zor);
      expect(layout.valid, mode).toBe(true);
      expect(layout.token, mode).toBeGreaterThanOrEqual(24);
      const ring = 0; // iç halka = sayı bandı (her modda)
      const chip = chipSize(mode, slotsFor(mode, ring), ring, layout.token);
      expect(chip, mode).toBeGreaterThanOrEqual(layout.token * 0.84);
    }
  });

  test("küçük kutu geçersiz; sıfır kutu geçersiz", () => {
    expect(calculateLayout({ width: 150, height: 300 }, "denklem", 5).valid).toBe(false);
    expect(calculateLayout({ width: 0, height: 0 }, "cark", 5).valid).toBe(false);
  });

  test("ringAt: halka yarıçapındaki nokta doğru halkayı döndürür, merkez null", () => {
    const layout = calculateLayout({ width: 400, height: 640 }, "denklem", 3);
    expect(ringAt(layout, layout.cx, layout.cy, 3)).toBeNull();
    for (let r = 0; r < 3; r++) {
      const rad = ringRadius(layout, r);
      expect(ringAt(layout, layout.cx + rad, layout.cy, 3)).toBe(r);
    }
    // cark: op bandı (halka 1) ayrı seçilir.
    const cark = calculateLayout({ width: 400, height: 640 }, "cark", 5);
    for (let r = 0; r < 5; r++) {
      expect(ringAt(cark, cark.cx + ringRadius(cark, r), cark.cy, 5)).toBe(r);
    }
  });

  test("chipSize: sayı 0.85 token, cark op 0.6 token sınırında", () => {
    const denk = calculateLayout({ width: 400, height: 640 }, "denklem", 3);
    const numChip = chipSize("denklem", slotsFor("denklem", 0), 0, denk.token);
    expect(numChip).toBeGreaterThan(0);
    expect(numChip).toBeLessThanOrEqual(denk.token * 0.85 + 0.001);

    const cark = calculateLayout({ width: 400, height: 640 }, "cark", 5);
    const numberChip = chipSize("cark", slotsFor("cark", 0), 0, cark.token);
    const opChip = chipSize("cark", slotsFor("cark", 1), 1, cark.token);
    expect(numberChip).toBeLessThanOrEqual(cark.token * 0.85 + 0.001);
    expect(opChip).toBeLessThanOrEqual(cark.token * 0.6 + 0.001);
    expect(opChip).toBeGreaterThanOrEqual(cark.token * 0.59);
    expect(opChip).toBeLessThan(numberChip);

    const isin = calculateLayout({ width: 400, height: 640 }, "isin", 3);
    const isinChip = chipSize("isin", slotsFor("isin", 0), 0, isin.token);
    expect(isinChip).toBeLessThanOrEqual(isin.token * 0.85 + 0.001);
    expect(isinChip).toBeGreaterThanOrEqual(isin.token * 0.84);
  });
});
