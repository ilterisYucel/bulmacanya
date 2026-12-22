/** Ezberci sis (fog) sözleşmesi — AK-1.2. */
import { describe, expect, test } from "bun:test";
import { lockedTiles, openTile } from "./fog";

describe("openTile — FIFO pencere", () => {
  test("m altında açıkken yeni açılan eklenir", () => {
    expect(openTile([], 0, 2)).toEqual([0]);
    expect(openTile([0], 1, 2)).toEqual([0, 1]);
  });

  test("m aşılınca en eski kapanır", () => {
    expect(openTile([0, 1], 2, 2)).toEqual([1, 2]);
    expect(openTile([1, 2], 0, 2)).toEqual([2, 0]);
  });

  test("m=1: yalnız son açık kalır", () => {
    expect(openTile([3], 5, 1)).toEqual([5]);
  });

  test("aynı yuva tekrar açılırsa kuyruğun sonuna taşınır", () => {
    expect(openTile([0, 1], 0, 2)).toEqual([1, 0]);
  });

  test("açık küme m'yi asla aşmaz", () => {
    let open: number[] = [];
    for (let i = 0; i < 20; i++) open = openTile(open, i % 4, 3);
    expect(open.length).toBeLessThanOrEqual(3);
  });
});

describe("lockedTiles — K16 (bütçe bitti, supap erişimi dışı)", () => {
  test("bütçe kaldıysa kilitli yuva yok", () => {
    expect(lockedTiles([], 8, 1, 2)).toEqual([]);
    expect(lockedTiles([0, 1, 2], 5, 2, 1)).toEqual([]);
  });

  test("bütçe bitti: m+1 ve üstü kapalı yuvalar kilitli", () => {
    expect(lockedTiles([], 8, 1, 0)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(lockedTiles([3], 8, 1, 0)).toEqual([2, 4, 5, 6, 7]);
    expect(lockedTiles([1, 2, 3], 5, 3, 0)).toEqual([4]);
    expect(lockedTiles([0, 1, 2], 4, 3, 0)).toEqual([]);
  });

  test("supabın ulaştığı 0..m kilitlenmez", () => {
    expect(lockedTiles([], 5, 2, 0)).toEqual([3, 4]);
  });
});
