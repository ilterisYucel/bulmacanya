import { afterEach, describe, expect, test } from "bun:test";
import { loadProfile } from "../../../entities/profile";
import {
  levelsDone,
  readCheckpoint,
  readProgress,
  resumePoint,
  tierUnlocked,
  writeCheckpoint,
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

describe("ezberci progress — checkpoint + coin", () => {
  test("save: coin +1, checkpoint, ilerleme", () => {
    stub();
    writeCheckpoint({ mode: "sirali", tier: "kolay", levelNo: 1, completed: true, coins: 1 });
    expect(loadProfile().coins).toBe(1);
    expect(readCheckpoint()).toMatchObject({ mode: "sirali", tier: "kolay", levelNo: 1 });
    expect(levelsDone("sirali", "kolay")).toBe(1);
    expect(readProgress()).toHaveLength(1);
  });

  test("geçersiz payload kredi yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "sirali" });
    writeCheckpoint({ mode: "sirali", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(readCheckpoint()).toBeNull();
  });
});

describe("ezberci kilit — mod başına Kolay → Orta → Zor", () => {
  test("ilerleme yok: Orta/Zor kilitli; mod bağımsız", () => {
    stub();
    expect(tierUnlocked("sirali", "kolay", [])).toBe(true);
    expect(tierUnlocked("sirali", "orta", [])).toBe(false);
    expect(tierUnlocked("firtina", "orta", [])).toBe(false);
  });

  test("Kolay → Orta → Zor sırayla açılır", () => {
    stub();
    writeCheckpoint({ mode: "karisik", tier: "kolay", levelNo: 1, coins: 1 });
    expect(tierUnlocked("karisik", "orta")).toBe(true);
    expect(tierUnlocked("karisik", "zor")).toBe(false);
    writeCheckpoint({ mode: "karisik", tier: "orta", levelNo: 1, coins: 1 });
    expect(tierUnlocked("karisik", "zor")).toBe(true);
    // Diğer mod etkilenmez.
    expect(tierUnlocked("sirali", "orta")).toBe(false);
  });

  test("resumePoint mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "firtina", tier: "zor", levelNo: 4, coins: 1 });
    expect(resumePoint("firtina")).toEqual({ tier: "zor", levelNo: 4 });
    expect(resumePoint("sirali")).toEqual({ tier: "kolay", levelNo: 0 });
  });
});
