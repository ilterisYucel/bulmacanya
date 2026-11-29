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
  test("formül: step = min(w/(4N+4), h/(2N+2))", () => {
    const l = calculateLayout({ width: 360, height: 700 }, 8);
    expect(l.step).toBe(10);
    expect(l.xPad).toBe(0);
    expect(l.yPad).toBe(260);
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

  test("düğümler viewport içinde", () => {
    for (const size of [4, 6, 8]) {
      const v = { width: 390, height: 760 };
      const l = calculateLayout(v, size);
      for (let i = 0; i < size; i++) {
        for (let j = 0; j < size; j++) {
          const p = nodePos(l, size, i, j);
          expect(p.x).toBeGreaterThanOrEqual(0);
          expect(p.y).toBeGreaterThanOrEqual(0);
          expect(p.x + l.nodeWidth).toBeLessThanOrEqual(v.width + l.step);
          expect(p.y + l.nodeHeight).toBeLessThanOrEqual(v.height + l.step);
        }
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
