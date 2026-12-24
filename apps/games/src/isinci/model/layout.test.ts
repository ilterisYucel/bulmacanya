import { describe, expect, test } from "bun:test";
import {
  MIN_STEP,
  axisIPos,
  axisJPos,
  calculateLayout,
  hitNode,
  nodeCenter,
  nodePos,
} from "./layout";

describe("YolGezer layout — SPEC §4 / AK-4", () => {
  test("formül: step = min(w/(4N+4), h/(2N+4))", () => {
    const l = calculateLayout({ width: 360, height: 700 }, 8);
    expect(l.step).toBe(10);
    expect(l.xPad).toBe(0);
    expect(l.yPad).toBe(250);
    expect(l.nodeWidth).toBe(40);
    expect(l.nodeHeight).toBe(20);
    expect(l.valid).toBe(true);
  });

  test("genişlik sınırlı: yatay pad 0, dikey ortalama", () => {
    const l = calculateLayout({ width: 800, height: 700 }, 6);
    expect(l.step).toBe(800 / 28);
    expect(l.xPad).toBe(0);
    expect(l.yPad).toBeGreaterThan(0);
  });

  test("düğümler viewport içinde (kırpılma yok)", () => {
    for (const size of [4, 6, 8]) {
      const v = { width: 390, height: 760 };
      const l = calculateLayout(v, size);
      for (let i = 0; i < size; i++) {
        for (let j = 0; j < size; j++) {
          const p = nodePos(l, size, i, j);
          expect(p.x).toBeGreaterThanOrEqual(0);
          expect(p.y).toBeGreaterThanOrEqual(0);
          expect(p.x + l.nodeWidth).toBeLessThanOrEqual(v.width);
          expect(p.y + l.nodeHeight).toBeLessThanOrEqual(v.height);
        }
      }
    }
  });

  test("yükseklik sınırlı (geniş-kısa): ön/alt kenar + etiketler + oyuncu tetra'sı sığar", () => {
    const v = { width: 844, height: 330 };
    for (const size of [4, 6, 8]) {
      const l = calculateLayout(v, size);
      expect(l.valid).toBe(true);
      for (let i = 0; i < size; i++) {
        for (let j = 0; j < size; j++) {
          const p = nodePos(l, size, i, j);
          // Elmasın alt/ön kenarı çizgi yarıçapıyla birlikte içeride.
          expect(p.y + l.nodeHeight).toBeLessThanOrEqual(v.height);
          expect(p.y + l.nodeHeight).toBeLessThanOrEqual(
            l.yPad + (size + size + 4) * l.step,
          );
          // Oyuncu tetra'sı düğüm kutusunun 2·step üstünden başlar.
          expect(p.y - 2 * l.step).toBeGreaterThanOrEqual(0);
        }
      }
      // Eksen etiketleri (metin yarı yüksekliği ~0.48·step) içeride.
      for (let k = 0; k < size; k++) {
        const pi = axisIPos(l, size, k);
        expect(pi.y + l.step * 0.5).toBeLessThanOrEqual(v.height);
        const pj = axisJPos(l, size, k);
        expect(pj.y - l.step * 0.5).toBeGreaterThanOrEqual(0);
      }
    }
  });

  test("küçük viewport: step < 8 → valid=false", () => {
    const l = calculateLayout({ width: 100, height: 100 }, 8);
    expect(l.step).toBeLessThan(MIN_STEP);
    expect(l.valid).toBe(false);
    expect(calculateLayout({ width: 0, height: 0 }, 6).valid).toBe(false);
  });

  test("hitNode: merkez isabet, dışı null, eksen etiketleri sonlu", () => {
    const l = calculateLayout({ width: 390, height: 760 }, 6);
    const c = nodeCenter(l, 6, 3, 4);
    expect(hitNode(l, 6, c.x, c.y)).toEqual({ x: 3, y: 4 });
    expect(hitNode(l, 6, -100, -100)).toBeNull();
    expect(Number.isFinite(axisIPos(l, 6, 0).x)).toBe(true);
    expect(Number.isFinite(axisJPos(l, 6, 0).y)).toBe(true);
  });
});
