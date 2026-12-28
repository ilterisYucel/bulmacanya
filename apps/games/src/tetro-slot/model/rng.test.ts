import { describe, expect, test } from "bun:test";
import { mulberry32, seedFromString, shuffle } from "./rng";

describe("tetro-slot rng — deterministik üretim (K16)", () => {
  test("aynı tohum aynı dizi", () => {
    const a = Array.from({ length: 20 }, (_, i) => mulberry32(42)());
    const b = Array.from({ length: 20 }, (_, i) => mulberry32(42)());
    expect(a).toEqual(b);
  });

  test("seedFromString deterministik ve farklı girdi farklı tohum", () => {
    expect(seedFromString("tetro-slot:kolay:0")).toBe(seedFromString("tetro-slot:kolay:0"));
    expect(seedFromString("tetro-slot:kolay:0")).not.toBe(seedFromString("tetro-slot:kolay:1"));
    expect(Number.isInteger(seedFromString("abc"))).toBe(true);
  });

  test("shuffle elemanları korur, aynı tohum aynı sıra", () => {
    const items = [1, 2, 3, 4, 5];
    const r1 = shuffle(mulberry32(7), items);
    const r2 = shuffle(mulberry32(7), items);
    expect(r1).toEqual(r2);
    expect([...r1].sort()).toEqual([...items].sort());
  });
});