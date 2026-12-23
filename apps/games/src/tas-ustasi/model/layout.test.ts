import { describe, expect, test } from "bun:test";
import { calculateTasLayout, TAS_MIN_STEP } from "./layout";

describe("tas-ustasi layout — step hesabı (K25, TetroVizyon deseni)", () => {
  test("Kırık Tablet 7×7 guterli: 360px'lik telefondan taşmaz, step ≥ min", () => {
    const l = calculateTasLayout({ width: 336, height: 560, cols: 7, rows: 7, gutters: true });
    expect(l.valid).toBe(true);
    expect(l.step).toBeGreaterThanOrEqual(TAS_MIN_STEP);
    expect(l.gutter).toBeGreaterThanOrEqual(22);
    // K26: tek yatay + tek dikey guter. Taşma yok:
    // 2·pad + gutter + 7·step + 7·gap ≤ genişlik (ve yükseklik)
    expect(2 * l.pad + l.gutter + 7 * l.step + 7 * l.gap).toBeLessThanOrEqual(336);
    expect(2 * l.pad + l.gutter + 7 * l.step + 7 * l.gap).toBeLessThanOrEqual(560);
  });

  test("kademe merdiveni: aynı kutuda 5×5 > 6×6 > 7×7", () => {
    const box = { width: 336, height: 560, gutters: true };
    const s5 = calculateTasLayout({ ...box, cols: 5, rows: 5 }).step;
    const s6 = calculateTasLayout({ ...box, cols: 6, rows: 6 }).step;
    const s7 = calculateTasLayout({ ...box, cols: 7, rows: 7 }).step;
    expect(s5).toBeGreaterThan(s6);
    expect(s6).toBeGreaterThan(s7);
  });

  test("guterler step'e oranlı: masaüstünde taş büyür, maxStep ile cap'lenir", () => {
    const desktop = calculateTasLayout({ width: 1416, height: 730, cols: 5, rows: 5, gutters: true });
    expect(desktop.valid).toBe(true);
    expect(desktop.step).toBeLessThanOrEqual(112);
    expect(desktop.gutter).toBeGreaterThanOrEqual(22);
    expect(desktop.gutter / desktop.step).toBeCloseTo(0.62, 1);

    const zincir = calculateTasLayout({ width: 1416, height: 730, cols: 6, rows: 6 });
    expect(zincir.step).toBe(112);
    expect(zincir.gutter).toBe(0);
    // Taşma yok
    expect(2 * zincir.pad + 6 * zincir.step + 5 * zincir.gap).toBeLessThanOrEqual(1416);
    expect(2 * zincir.pad + 6 * zincir.step + 5 * zincir.gap).toBeLessThanOrEqual(730);
  });

  test("mobil zincir: 360px'te 6×6 sığar", () => {
    const l = calculateTasLayout({ width: 336, height: 600, cols: 6, rows: 6 });
    expect(l.valid).toBe(true);
    expect(l.step).toBeGreaterThanOrEqual(44);
    expect(2 * l.pad + 6 * l.step + 5 * l.gap).toBeLessThanOrEqual(336);
  });

  test("aşırı küçük veya sıfır kutu: valid=false (oynanamaz)", () => {
    expect(calculateTasLayout({ width: 0, height: 0, cols: 5, rows: 5, gutters: true }).valid).toBe(false);
    expect(calculateTasLayout({ width: 200, height: 200, cols: 7, rows: 7, gutters: true }).valid).toBe(false);
    expect(calculateTasLayout({ width: 100, height: 100, cols: 6, rows: 6 }).valid).toBe(false);
  });
});
