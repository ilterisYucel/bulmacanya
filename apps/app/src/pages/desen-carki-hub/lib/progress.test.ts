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

describe("desen-carki progress — checkpoint + coin", () => {
  test("save: coin +1, checkpoint, ilerleme", () => {
    stub();
    writeCheckpoint({ mode: "acik", tier: "kolay", levelNo: 1, completed: true, coins: 1 });
    expect(loadProfile().coins).toBe(1);
    expect(readCheckpoint()).toMatchObject({ mode: "acik", tier: "kolay", levelNo: 1 });
    expect(levelsDone("acik", "kolay")).toBe(1);
    expect(readProgress()).toHaveLength(1);
  });

  test("geçersiz payload kredi yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "acik" });
    writeCheckpoint({ mode: "acik", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(readCheckpoint()).toBeNull();
  });
});

describe("desen-carki kilit — mod başına Kolay → Orta → Zor → Uzman", () => {
  test("ilerleme yok: Orta/Zor/Uzman kilitli; mod bağımsız", () => {
    stub();
    expect(tierUnlocked("acik", "kolay", [])).toBe(true);
    expect(tierUnlocked("acik", "orta", [])).toBe(false);
    expect(tierUnlocked("turbo", "orta", [])).toBe(false);
  });

  test("Kolay → Orta → Zor → Uzman sırayla açılır", () => {
    stub();
    writeCheckpoint({ mode: "gizli", tier: "kolay", levelNo: 1, coins: 1 });
    expect(tierUnlocked("gizli", "orta")).toBe(true);
    expect(tierUnlocked("gizli", "zor")).toBe(false);
    writeCheckpoint({ mode: "gizli", tier: "orta", levelNo: 1, coins: 1 });
    expect(tierUnlocked("gizli", "zor")).toBe(true);
    expect(tierUnlocked("gizli", "uzman")).toBe(false);
    writeCheckpoint({ mode: "gizli", tier: "zor", levelNo: 1, coins: 1 });
    expect(tierUnlocked("gizli", "uzman")).toBe(true);
    // Diğer mod etkilenmez.
    expect(tierUnlocked("turbo", "orta")).toBe(false);
    expect(tierUnlocked("turbo", "uzman")).toBe(false);
  });

  test("resumePoint mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "turbo", tier: "zor", levelNo: 4, coins: 1 });
    expect(resumePoint("turbo")).toEqual({ tier: "zor", levelNo: 4 });
    expect(resumePoint("acik")).toEqual({ tier: "kolay", levelNo: 0 });
  });
});
