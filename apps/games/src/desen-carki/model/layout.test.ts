/**
 * DesenÇarkı layout sözleşmesi (RED → GREEN).
 *
 * token = min(genişlik, yükseklik − topGap) / (2 × (INNER_UNITS + rings − 0.5));
 * 8 yuva 45° ızgarada; iç yarıçap 1.2 token.
 */
import { describe, expect, test } from "bun:test";
import { MIN_TOKEN, INNER_UNITS, calculateLayout, ringAt, ringRadius } from "./layout";

const DENOM = (rings: number): number => 2 * (INNER_UNITS + rings - 0.5);

describe("calculateLayout — AK-1.3 / SC-2", () => {
  test("360×600, 6 halka geçerli", () => {
    const l = calculateLayout({ width: 360, height: 600 }, 6);
    expect(l.valid).toBe(true);
    expect(l.token).toBeCloseTo(360 / DENOM(6), 5);
    expect(ringRadius(l, 0)).toBeCloseTo(INNER_UNITS * l.token, 5);
    expect(ringRadius(l, 5)).toBeCloseTo((INNER_UNITS + 5) * l.token, 5);
  });

  test("320×568, 6 halka geçerli (küçük ekran)", () => {
    const l = calculateLayout({ width: 320, height: 568 }, 6);
    expect(l.valid).toBe(true);
    expect(l.token).toBeGreaterThanOrEqual(MIN_TOKEN);
  });

  test("200×300 geçersiz (oynanamaz)", () => {
    const l = calculateLayout({ width: 200, height: 300 }, 6);
    expect(l.token).toBeLessThan(MIN_TOKEN);
    expect(l.valid).toBe(false);
  });

  test("0 viewport geçersiz", () => {
    expect(calculateLayout({ width: 0, height: 0 }, 3).valid).toBe(false);
  });
});

describe("ringAt", () => {
  test("halka yarıçapına dokunma doğru halkayı verir", () => {
    const l = calculateLayout({ width: 360, height: 600 }, 6);
    for (let ring = 0; ring < 6; ring++) {
      const r = ringRadius(l, ring);
      expect(ringAt(l, l.cx + r, l.cy, 6)).toBe(ring);
      expect(ringAt(l, l.cx - r, l.cy, 6)).toBe(ring);
    }
  });

  test("merkez ve dış boşluk null", () => {
    const l = calculateLayout({ width: 360, height: 600 }, 6);
    expect(ringAt(l, l.cx, l.cy, 6)).toBeNull();
    expect(ringAt(l, l.cx + ringRadius(l, 5) + l.token * 2, l.cy, 6)).toBeNull();
  });

  test("3 halkalı kademede dış radius halka sayısına bağlı", () => {
    const l = calculateLayout({ width: 360, height: 600 }, 3);
    expect(ringRadius(l, 2)).toBeCloseTo((INNER_UNITS + 2) * l.token, 5);
    expect(l.token).toBeCloseTo(360 / DENOM(3), 5);
  });
});
