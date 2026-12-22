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
    writeCheckpoint({ mode: "acik", tier: "kolay", levelNo: 2, completed: true });
    expect(loadProfile().coins).toBe(1); // kolay: 2 bölümde 1 coin (K9)
    expect(readCheckpoint()).toMatchObject({ mode: "acik", tier: "kolay", levelNo: 2 });
    expect(levelsDone("acik", "kolay")).toBe(2);
    expect(readProgress()).toHaveLength(1);
  });

  test("save: skill kazancı dikkat + hafıza + zeka (SKILL-SISTEMI K5)", () => {
    stub();
    writeCheckpoint({ mode: "acik", tier: "kolay", levelNo: 2, completed: true });
    const skills = loadProfile().skills;
    expect(skills.dikkat).toBe(1); // ağırlık 1.0 × kolay 1
    expect(skills.hafiza).toBe(1); // round(0.6 × 1)
    expect(skills.zeka).toBe(0); // round(0.4 × 1)
  });

  test("geçersiz payload kredi yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "acik" });
    writeCheckpoint({ mode: "acik", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(readCheckpoint()).toBeNull();
    expect(loadProfile().skills).toEqual({ zeka: 0, dikkat: 0, refleks: 0, hafiza: 0, hesaplama: 0, kelime: 0 });
  });
});

describe("desen-carki kilit — mod başına Kolay → Orta → Zor (R2: 3 kademe)", () => {
  test("ilerleme yok: Orta/Zor kilitli; mod bağımsız", () => {
    stub();
    expect(tierUnlocked("acik", "kolay", [])).toBe(true);
    expect(tierUnlocked("acik", "orta", [])).toBe(false);
    expect(tierUnlocked("acik", "zor", [])).toBe(false);
    expect(tierUnlocked("turbo", "orta", [])).toBe(false);
  });

  test("Kolay → Orta → Zor sırayla açılır", () => {
    stub();
    writeCheckpoint({ mode: "gizli", tier: "kolay", levelNo: 1, coins: 1 });
    expect(tierUnlocked("gizli", "orta")).toBe(true);
    expect(tierUnlocked("gizli", "zor")).toBe(false);
    writeCheckpoint({ mode: "gizli", tier: "orta", levelNo: 1, coins: 1 });
    expect(tierUnlocked("gizli", "zor")).toBe(true);
    // Diğer mod etkilenmez.
    expect(tierUnlocked("turbo", "orta")).toBe(false);
    expect(tierUnlocked("turbo", "zor")).toBe(false);
  });

  test("K17: eski uzman checkpoint/ilerleme kaydı zararsız yutulur", () => {
    stub();
    localStorage.setItem(
      "desen-carki.checkpoint",
      JSON.stringify({ mode: "acik", tier: "uzman", levelNo: 3 }),
    );
    localStorage.setItem(
      "desen-carki.progress",
      JSON.stringify([
        { mode: "acik", tier: "uzman", levelsDone: 3 },
        { mode: "acik", tier: "kolay", levelsDone: 1 },
      ]),
    );
    expect(readCheckpoint()).toBeNull();
    expect(resumePoint("acik")).toEqual({ tier: "kolay", levelNo: 0 });
    expect(readProgress()).toEqual([
      { mode: "acik", tier: "kolay", levelsDone: 1 },
    ]);
    expect(tierUnlocked("acik", "orta")).toBe(true);
    expect(tierUnlocked("acik", "zor")).toBe(false);
  });

  test("resumePoint mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "turbo", tier: "zor", levelNo: 4, coins: 1 });
    expect(resumePoint("turbo")).toEqual({ tier: "zor", levelNo: 4 });
    expect(resumePoint("acik")).toEqual({ tier: "kolay", levelNo: 0 });
  });
});
