import { afterEach, describe, expect, test } from "bun:test";
import { loadProfile } from "../../../entities/profile";
import {
  dailyDone,
  readBest,
  recordSave,
  setTutorialDone,
  tierLocked,
  todayKey,
  tutorialDone,
  ORTA_UNLOCK_FLOOR,
  ZOR_UNLOCK_FLOOR,
} from "./progress";

const store = new Map<string, string>();
const original = globalThis.localStorage;

function stub(): void {
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
}

afterEach(() => {
  globalThis.localStorage = original;
  store.clear();
});

describe("progress — günlük kilit + ders", () => {
  test("recordSave: coin kredisi her modda, günlük kilidi yalnız daily", () => {
    stub();
    recordSave({ mode: "endless", coins: 3 });
    expect(dailyDone()).toBe(false);
    expect(loadProfile().coins).toBe(3);
    recordSave({ mode: "daily", coins: 5 });
    expect(dailyDone()).toBe(true);
    expect(loadProfile().coins).toBe(8);
    recordSave({ mode: "endless", coins: Number.NaN });
    recordSave({ mode: "endless", coins: -2 });
    expect(loadProfile().coins).toBe(8);
  });

  test("recordSave: geçerli difficulty'de skill kazancı refleks + dikkat", () => {
    stub();
    recordSave({ mode: "endless", difficulty: "kolay", floorNo: 2, coins: 0 });
    const skills = loadProfile().skills;
    expect(skills.refleks).toBe(1); // ağırlık 1.0 × kolay 1
    expect(skills.dikkat).toBe(1); // round(0.5 × 1)
    expect(skills.zeka).toBe(0);
  });

  test("eski tarihli günlük kilidi geçersiz", () => {
    stub();
    store.set("dusenin-dostu.daily", "2000-01-01");
    expect(dailyDone()).toBe(false);
    expect(todayKey()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("tutorialDone kalıcı", () => {
    stub();
    expect(tutorialDone()).toBe(false);
    setTutorialDone();
    expect(tutorialDone()).toBe(true);
  });
});

describe("progress — kademe kilidi (K13)", () => {
  test("Kolay açık; Orta 10. katta; Zor Orta'da 20. katta açılır", () => {
    stub();
    expect(tierLocked("endless", "kolay", {}, false)).toBe(false);
    expect(tierLocked("endless", "orta", {}, false)).toBe(true);
    expect(tierLocked("endless", "zor", {}, false)).toBe(true);

    recordSave({ mode: "endless", difficulty: "kolay", floorNo: ORTA_UNLOCK_FLOOR - 2, coins: 0 });
    expect(readBest().endless?.kolay).toBe(ORTA_UNLOCK_FLOOR - 1);
    expect(tierLocked("endless", "orta")).toBe(true);

    recordSave({ mode: "endless", difficulty: "kolay", floorNo: ORTA_UNLOCK_FLOOR - 1, coins: 0 });
    expect(readBest().endless?.kolay).toBe(ORTA_UNLOCK_FLOOR);
    expect(tierLocked("endless", "orta")).toBe(false);
    expect(tierLocked("endless", "zor")).toBe(true);

    recordSave({ mode: "endless", difficulty: "orta", floorNo: ZOR_UNLOCK_FLOOR - 1, coins: 0 });
    expect(tierLocked("endless", "zor")).toBe(false);
  });

  test("dev bypass tüm kademeleri açar; mod bağımsız", () => {
    stub();
    expect(tierLocked("endless", "orta", {}, true)).toBe(false);
    expect(tierLocked("time", "zor", {}, true)).toBe(false);
    expect(tierLocked("daily", "orta", {}, true)).toBe(false);
    // başka modun ilerlemesi kilidi açmaz
    expect(tierLocked("time", "orta", { endless: { kolay: 99 } }, false)).toBe(true);
  });
});
