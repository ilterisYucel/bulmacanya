import { describe, expect, test } from "bun:test";
import {
  MIN_TOKEN,
  angleAt,
  calculateLayout,
  letterPos,
  ringAt,
  ringRadius,
} from "./layout";

describe("Çilingir layout", () => {
  test("token formülü + üst boşluk (360×600, L=6)", () => {
    const l = calculateLayout({ width: 360, height: 600 }, 6);
    expect(l.token).toBeGreaterThanOrEqual(MIN_TOKEN);
    expect(l.valid).toBe(true);
    expect(l.topGap).toBe(64);
    expect(l.cy).toBe(64 + (600 - 64) / 2);
    expect(l.cx).toBe(180);
  });

  test("iç halka aralığı ≈ 0.95 token (6 harf)", () => {
    const l = calculateLayout({ width: 390, height: 760 }, 6);
    const spacing = (2 * Math.PI * ringRadius(l, 0)) / 6;
    expect(spacing).toBeGreaterThanOrEqual(l.token * 0.9);
    expect(spacing).toBeLessThanOrEqual(l.token * 1.15);
  });

  test("halkalar viewport içinde", () => {
    for (const length of [4, 5, 6, 8]) {
      const v = { width: 390, height: 760 };
      const l = calculateLayout(v, length);
      const outer = ringRadius(l, length - 1);
      expect(l.cy - outer).toBeGreaterThanOrEqual(l.topGap);
      expect(l.cy + outer).toBeLessThanOrEqual(v.height);
      expect(l.cx - outer).toBeGreaterThanOrEqual(0);
      expect(l.cx + outer).toBeLessThanOrEqual(v.width);
      for (let i = 0; i < length; i++) {
        expect(ringRadius(l, i)).toBeGreaterThan(0);
      }
    }
  });

  test("letterPos: rotation = slot → tepe (12 yönü)", () => {
    const l = calculateLayout({ width: 390, height: 760 }, 5);
    const p = letterPos(l, 2, 3, 3, 8);
    expect(p.x).toBeCloseTo(l.cx, 5);
    expect(p.y).toBeCloseTo(l.cy - ringRadius(l, 2), 5);
  });

  test("ringAt ve angleAt", () => {
    const l = calculateLayout({ width: 390, height: 760 }, 6);
    const r = ringRadius(l, 3);
    expect(ringAt(l, l.cx, l.cy - r, 6)).toBe(3);
    expect(ringAt(l, 0, 0, 6)).toBeNull();
    expect(Number.isFinite(angleAt(l, l.cx, l.cy - r))).toBe(true);
  });

  test("üst boşluk: küçük ekranda da hedef şeridine yer var", () => {
    const l = calculateLayout({ width: 390, height: 400 }, 6);
    expect(l.topGap).toBeGreaterThanOrEqual(64);
    expect(l.topGap).toBeLessThanOrEqual(400 * 0.26);
  });

  test("halkalar L≥7'de de küçültülmez (şerit overlay)", () => {
    const l = calculateLayout({ width: 390, height: 760 }, 8);
    expect(l.cx).toBe(195);
    expect(l.cx + ringRadius(l, 7)).toBeLessThanOrEqual(390);
    expect(l.valid).toBe(true);
    expect(calculateLayout({ width: 320, height: 568 }, 8).valid).toBe(true);
  });

  test("küçük viewport geçersiz", () => {
    expect(calculateLayout({ width: 100, height: 100 }, 6).valid).toBe(false);
    expect(calculateLayout({ width: 0, height: 0 }, 4).valid).toBe(false);
  });
});
