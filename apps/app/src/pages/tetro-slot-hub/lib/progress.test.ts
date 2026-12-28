import { afterEach, describe, expect, test } from "bun:test";
import { loadProfile } from "../../../entities/profile";
import {
  levelsDone,
  readCheckpoint,
  readProgress,
  resumePoint,
  setTutorialDone,
  tierUnlocked,
  tutorialDone,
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

describe("tetro-slot progress — coin + skill + checkpoint (UC-4)", () => {
  test("Kolay 2. bölüm → +1 coin, zeka/hafiza/dikkat; checkpoint", () => {
    stub();
    writeCheckpoint({ mode: "siluet", tier: "kolay", levelNo: 2, completed: true });
    const profile = loadProfile();
    expect(profile.coins).toBe(1); // kolay: 2 bölümde 1 coin
    expect(profile.skills.zeka).toBe(1); // 1.0 × kolay 1
    expect(profile.skills.hafiza).toBe(0); // round(0.4 × 1) = 0
    expect(profile.skills.dikkat).toBe(0); // round(0.3 × 1) = 0
    expect(readCheckpoint()).toMatchObject({ mode: "siluet", tier: "kolay", levelNo: 2 });
    expect(levelsDone("siluet", "kolay")).toBe(2);
  });

  test("Zor kademe tüm skill'leri besler", () => {
    stub();
    writeCheckpoint({ mode: "sira", tier: "zor", levelNo: 1, completed: true });
    const profile = loadProfile();
    expect(profile.coins).toBe(2); // zor: 1 bölümde 2 coin
    expect(profile.skills.zeka).toBe(2); // round(1.0 × 2)
    expect(profile.skills.hafiza).toBe(1); // round(0.4 × 2)
    expect(profile.skills.dikkat).toBe(1); // round(0.3 × 2)
    expect(levelsDone("sira", "zor")).toBe(1);
  });

  test("geçersiz payload coin/skill/checkpoint yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "siluet" });
    writeCheckpoint({ mode: "bilinmeyen", tier: "kolay", levelNo: 1 });
    writeCheckpoint({ mode: "siluet", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(loadProfile().skills.zeka).toBe(0);
    expect(readCheckpoint()).toBeNull();
    expect(readProgress()).toEqual([]);
  });
});

describe("tetro-slot progress — kademe kilidi + devam + ders", () => {
  test("Kolay açık; Orta bir Kolay, Zor bir Orta ister; mod bağımsız", () => {
    stub();
    expect(tierUnlocked("siluet", "kolay", [])).toBe(true);
    expect(tierUnlocked("siluet", "orta", [])).toBe(false);
    writeCheckpoint({ mode: "siluet", tier: "kolay", levelNo: 1, completed: true });
    expect(tierUnlocked("siluet", "orta")).toBe(true);
    expect(tierUnlocked("siluet", "zor")).toBe(false);
    expect(tierUnlocked("sayim", "orta")).toBe(false);
    writeCheckpoint({ mode: "siluet", tier: "orta", levelNo: 1, completed: true });
    expect(tierUnlocked("siluet", "zor")).toBe(true);
  });

  test("resumePoint mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "sayim", tier: "orta", levelNo: 3, completed: true });
    expect(resumePoint("sayim")).toEqual({ tier: "orta", levelNo: 3 });
    expect(resumePoint("siluet")).toEqual({ tier: "kolay", levelNo: 0 });
  });

  test("moda özel ders bayrağı kalıcı ve bağımsız", () => {
    stub();
    expect(tutorialDone("siluet")).toBe(false);
    expect(tutorialDone("sayim")).toBe(false);
    setTutorialDone("siluet");
    expect(tutorialDone("siluet")).toBe(true);
    expect(tutorialDone("sayim")).toBe(false);
    expect(tutorialDone("sira")).toBe(false);
  });
});