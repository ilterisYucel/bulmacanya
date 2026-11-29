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

describe("isinci progress — checkpoint + coin", () => {
  test("save: coin +1, checkpoint levelNo, ilerleme yazar", () => {
    stub();
    writeCheckpoint({ mode: "kesif", tier: "kolay", levelNo: 1, completed: true, coins: 1 });
    expect(loadProfile().coins).toBe(1);
    expect(readCheckpoint()).toMatchObject({ mode: "kesif", tier: "kolay", levelNo: 1 });
    expect(levelsDone("kesif", "kolay")).toBe(1);
    expect(readProgress()).toHaveLength(1);
  });

  test("çift save: coin birikir, levelsDone max", () => {
    stub();
    writeCheckpoint({ mode: "sis", tier: "orta", levelNo: 1, coins: 1 });
    writeCheckpoint({ mode: "sis", tier: "orta", levelNo: 2, coins: 1 });
    writeCheckpoint({ mode: "sis", tier: "orta", levelNo: 1, coins: 1 });
    expect(loadProfile().coins).toBe(3);
    expect(levelsDone("sis", "orta")).toBe(2);
  });

  test("geçersiz payload kredi yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "kesif" });
    writeCheckpoint({ mode: "kesif", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(readCheckpoint()).toBeNull();
  });
});

describe("isinci kilit — Kolay → Orta → Zor", () => {
  test("ilerleme yok: Orta/Zor kilitli", () => {
    stub();
    expect(tierUnlocked("kesif", "kolay", [])).toBe(true);
    expect(tierUnlocked("kesif", "orta", [])).toBe(false);
    expect(tierUnlocked("kesif", "zor", [])).toBe(false);
  });

  test("Kolay bitince Orta, Orta bitince Zor; mod bağımsız", () => {
    stub();
    writeCheckpoint({ mode: "kesif", tier: "kolay", levelNo: 1, coins: 1 });
    expect(tierUnlocked("kesif", "orta")).toBe(true);
    expect(tierUnlocked("kesif", "zor")).toBe(false);
    expect(tierUnlocked("sis", "orta")).toBe(false);
    writeCheckpoint({ mode: "kesif", tier: "orta", levelNo: 1, coins: 1 });
    expect(tierUnlocked("kesif", "zor")).toBe(true);
  });

  test("resumePoint: mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "net", tier: "orta", levelNo: 3, coins: 1 });
    expect(resumePoint("net")).toEqual({ tier: "orta", levelNo: 3 });
    expect(resumePoint("kesif")).toEqual({ tier: "kolay", levelNo: 0 });
  });
});
