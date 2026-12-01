/**
 * fx testleri — FAZ-GAME7 AK-5.5 (sinyal renk eşlemesi) + burst yaşam döngüsü (AK-5.9)
 * + §16 AK-16 (balon efekti rengi ve merkez-dışı başlangıç).
 */
import { describe, expect, test } from "bun:test";
import { FX_BALLOON, popOrigin, signalColor } from "./fx";

test("AK-5.5: sinyal renk eşlemesi — yok=gri, var=sarı, yerinde=yeşil", () => {
  expect(signalColor("yok")).toBe("#9ca3af");
  expect(signalColor("var")).toBe("#f59e0b");
  expect(signalColor("yerinde")).toBe("#22c55e");
});

test("AK-16: balon efekti rengi — balloon.png gövde tonu", () => {
  expect(FX_BALLOON).toBe("#E7E2D8");
});

test("AK-16: popOrigin — deterministik, yukarı + yana kayar, balon yarıçapının %25'inden uzak", () => {
  const size = { width: 80, height: 100 };
  const even = popOrigin(100, 200, 0, size);
  const odd = popOrigin(100, 200, 1, size);

  // yukarı kayar (0.35h), slot indeksine göre sola/sağa (0.30w)
  expect(even).toEqual({ x: 76, y: 165 });
  expect(odd).toEqual({ x: 124, y: 165 });
  expect(popOrigin(100, 200, 0, size)).toEqual(even);

  for (const p of [even, odd]) {
    expect(Math.hypot(p.x - 100, p.y - 200)).toBeGreaterThanOrEqual(0.25 * (size.width / 2));
  }
});
