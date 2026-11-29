/**
 * modes testleri — UC-6/FR-6.5: günlük seed + tarih anahtarı.
 */
import { describe, expect, test } from "bun:test";
import { TIME_MODE_SECONDS, dailySeed, dateKey, hashString } from "./modes";

describe("mod sabitleri", () => {
  test("Zamana Karşı süresi", () => {
    expect(TIME_MODE_SECONDS).toBe(60);
  });
});

describe("günlük seed", () => {
  test("aynı gün aynı seed, farklı gün farklı seed", () => {
    const a = dailySeed(new Date(2026, 10, 29));
    expect(a).toBe(dailySeed(new Date(2026, 10, 29, 23, 59)));
    expect(a).not.toBe(dailySeed(new Date(2026, 10, 30)));
  });

  test("dateKey biçimi ve hash determinizmi", () => {
    expect(dateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(hashString("abc")).toBe(hashString("abc"));
    expect(hashString("abc")).not.toBe(hashString("abd"));
  });
});
