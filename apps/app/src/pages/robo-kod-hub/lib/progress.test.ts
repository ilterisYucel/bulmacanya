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

describe("robo-kod progress — coin + skill + checkpoint (UC-4)", () => {
  test("Kolay 2. bölüm → +1 coin, zeka/dikkat; checkpoint", () => {
    stub();
    writeCheckpoint({ mode: "patika", tier: "kolay", levelNo: 2, completed: true });
    const profile = loadProfile();
    expect(profile.coins).toBe(1); // kolay: 2 bölümde 1 coin
    expect(profile.skills.zeka).toBe(1); // 1.0 × kolay 1
    expect(profile.skills.dikkat).toBe(0); // round(0.3 × 1) = 0
    expect(readCheckpoint()).toMatchObject({ mode: "patika", tier: "kolay", levelNo: 2 });
    expect(levelsDone("patika", "kolay")).toBe(2);
  });

  test("Zor kademe tüm skill'leri besler", () => {
    stub();
    writeCheckpoint({ mode: "usta", tier: "zor", levelNo: 1, completed: true });
    const profile = loadProfile();
    expect(profile.coins).toBe(2); // zor: 1 bölümde 2 coin
    expect(profile.skills.zeka).toBe(2); // round(1.0 × 2)
    expect(profile.skills.dikkat).toBe(1); // round(0.3 × 2)
    expect(levelsDone("usta", "zor")).toBe(1);
  });

  test("geçersiz payload coin/skill/checkpoint yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "patika" });
    writeCheckpoint({ mode: "bilinmeyen", tier: "kolay", levelNo: 1 });
    writeCheckpoint({ mode: "patika", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(loadProfile().skills.zeka).toBe(0);
    expect(readCheckpoint()).toBeNull();
    expect(readProgress()).toEqual([]);
  });
});

describe("robo-kod progress — kademe kilidi + devam + ders", () => {
  test("Kolay açık; Orta bir Kolay, Zor bir Orta ister; mod bağımsız", () => {
    stub();
    expect(tierUnlocked("patika", "kolay", [])).toBe(true);
    expect(tierUnlocked("patika", "orta", [])).toBe(false);
    writeCheckpoint({ mode: "patika", tier: "kolay", levelNo: 1, completed: true });
    expect(tierUnlocked("patika", "orta")).toBe(true);
    expect(tierUnlocked("patika", "zor")).toBe(false);
    expect(tierUnlocked("sensor", "orta")).toBe(false);
    writeCheckpoint({ mode: "patika", tier: "orta", levelNo: 1, completed: true });
    expect(tierUnlocked("patika", "zor")).toBe(true);
  });

  test("resumePoint mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "sensor", tier: "orta", levelNo: 3, completed: true });
    expect(resumePoint("sensor")).toEqual({ tier: "orta", levelNo: 3 });
    expect(resumePoint("patika")).toEqual({ tier: "kolay", levelNo: 0 });
  });

  test("moda özel ders bayrağı kalıcı ve bağımsız", () => {
    stub();
    expect(tutorialDone("patika")).toBe(false);
    expect(tutorialDone("sensor")).toBe(false);
    setTutorialDone("patika");
    expect(tutorialDone("patika")).toBe(true);
    expect(tutorialDone("sensor")).toBe(false);
    expect(tutorialDone("usta")).toBe(false);
  });
});