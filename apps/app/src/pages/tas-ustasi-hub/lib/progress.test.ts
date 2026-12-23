import { afterEach, describe, expect, test } from "bun:test";
import { loadProfile } from "../../../entities/profile";
import {
  levelsDone,
  readCheckpoint,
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

describe("tas-ustasi progress — coin + skill + checkpoint (UC-3)", () => {
  test("AK-3.3: Kolay 2. bölüm → +1 coin, hesaplama +1, zeka +1, checkpoint", () => {
    stub();
    writeCheckpoint({ mode: "zincir", tier: "kolay", levelNo: 2, completed: true });
    const profile = loadProfile();
    expect(profile.coins).toBe(1); // kolay: 2 bölümde 1 coin
    expect(profile.skills.hesaplama).toBe(1); // ağırlık 1.0 × kolay 1
    expect(profile.skills.zeka).toBe(1); // round(0.5 × 1)
    expect(profile.skills.dikkat).toBe(0);
    expect(readCheckpoint()).toMatchObject({ mode: "zincir", tier: "kolay", levelNo: 2 });
    expect(levelsDone("zincir", "kolay")).toBe(2);
  });

  test("Kırık Taş/Aç Taş save'leri de coin + skill yazar", () => {
    stub();
    writeCheckpoint({ mode: "kirik-tas", tier: "zor", levelNo: 1, completed: true });
    expect(loadProfile().coins).toBe(2);
    expect(loadProfile().skills.hesaplama).toBe(2);
    expect(loadProfile().skills.zeka).toBe(1);
    writeCheckpoint({ mode: "ac-tas", tier: "orta", levelNo: 2, completed: true });
    expect(loadProfile().coins).toBe(3);
    expect(levelsDone("ac-tas", "orta")).toBe(2);
  });

  test("geçersiz payload coin/skill/checkpoint yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "zincir" });
    writeCheckpoint({ mode: "ustalik", tier: "kolay", levelNo: 1 });
    writeCheckpoint({ mode: "zincir", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(loadProfile().skills.hesaplama).toBe(0);
    expect(loadProfile().skills.zeka).toBe(0);
    expect(readCheckpoint()).toBeNull();
  });
});

describe("tas-ustasi progress — kademe kilidi + devam + ders (UC-4)", () => {
  test("AK-4.1: Kolay açık; Orta bir Kolay, Zor bir Orta ister; mod bağımsız", () => {
    stub();
    expect(tierUnlocked("zincir", "kolay", [])).toBe(true);
    expect(tierUnlocked("zincir", "orta", [])).toBe(false);
    expect(tierUnlocked("zincir", "zor", [])).toBe(false);
    writeCheckpoint({ mode: "zincir", tier: "kolay", levelNo: 1, completed: true });
    expect(tierUnlocked("zincir", "orta")).toBe(true);
    expect(tierUnlocked("zincir", "zor")).toBe(false);
    expect(tierUnlocked("kirik-tas", "orta")).toBe(false);
    writeCheckpoint({ mode: "zincir", tier: "orta", levelNo: 1, completed: true });
    expect(tierUnlocked("zincir", "zor")).toBe(true);
  });

  test("resumePoint mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "ac-tas", tier: "orta", levelNo: 3, completed: true });
    expect(resumePoint("ac-tas")).toEqual({ tier: "orta", levelNo: 3 });
    expect(resumePoint("zincir")).toEqual({ tier: "kolay", levelNo: 0 });
  });

  test("moda özel ders bayrağı kalıcı ve bağımsız (K21.3)", () => {
    stub();
    expect(tutorialDone("zincir")).toBe(false);
    expect(tutorialDone("kirik-tas")).toBe(false);
    setTutorialDone("zincir");
    expect(tutorialDone("zincir")).toBe(true);
    expect(tutorialDone("kirik-tas")).toBe(false);
    expect(tutorialDone("ac-tas")).toBe(false);
  });
});
