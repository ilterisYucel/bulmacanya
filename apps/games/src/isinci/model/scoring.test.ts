import { expect, test } from "bun:test";
import { levelScore } from "./scoring";

test("YolGezer puan: az hamle daha yüksek, taban 100", () => {
  expect(levelScore(4, 0, 4)).toBeGreaterThan(levelScore(10, 0, 4));
  expect(levelScore(1000, 10, 4)).toBe(100);
});
