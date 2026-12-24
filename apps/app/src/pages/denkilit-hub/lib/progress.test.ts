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

describe("denkilit progress — coin + skill + checkpoint (K10)", () => {
  test("AK-3.3: Kolay 2. bölüm → +1 coin, hesaplama +1, dikkat +1, checkpoint", () => {
    stub();
    writeCheckpoint({ mode: "denklem", tier: "kolay", levelNo: 2, completed: true });
    const profile = loadProfile();
    expect(profile.coins).toBe(1); // kolay: 2 bölümde 1 coin
    expect(profile.skills.hesaplama).toBe(1); // ağırlık 1.0 × kolay 1
    expect(profile.skills.dikkat).toBe(1); // round(0.5 × 1)
    expect(profile.skills.zeka).toBe(0);
    expect(readCheckpoint()).toMatchObject({ mode: "denklem", tier: "kolay", levelNo: 2 });
    expect(levelsDone("denklem", "kolay")).toBe(2);
  });

  test("Çark Denklemi/İşaret Işınları save'leri de coin + skill yazar", () => {
    stub();
    writeCheckpoint({ mode: "isin", tier: "zor", levelNo: 1, completed: true });
    expect(loadProfile().coins).toBe(2);
    expect(loadProfile().skills.hesaplama).toBe(2);
    expect(loadProfile().skills.dikkat).toBe(1);
    writeCheckpoint({ mode: "cark", tier: "orta", levelNo: 2, completed: true });
    expect(loadProfile().coins).toBe(3);
    expect(levelsDone("cark", "orta")).toBe(2);
  });

  test("geçersiz payload coin/skill/checkpoint yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "denklem" });
    writeCheckpoint({ mode: "ustalik", tier: "kolay", levelNo: 1 });
    writeCheckpoint({ mode: "denklem", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(loadProfile().skills.hesaplama).toBe(0);
    expect(loadProfile().skills.dikkat).toBe(0);
    expect(readCheckpoint()).toBeNull();
  });
});

describe("denkilit progress — kademe kilidi + devam + ders (K10)", () => {
  test("AK-4.1: Kolay açık; Orta bir Kolay, Zor bir Orta ister; mod bağımsız", () => {
    stub();
    expect(tierUnlocked("denklem", "kolay", [])).toBe(true);
    expect(tierUnlocked("denklem", "orta", [])).toBe(false);
    expect(tierUnlocked("denklem", "zor", [])).toBe(false);
    writeCheckpoint({ mode: "denklem", tier: "kolay", levelNo: 1, completed: true });
    expect(tierUnlocked("denklem", "orta")).toBe(true);
    expect(tierUnlocked("denklem", "zor")).toBe(false);
    expect(tierUnlocked("cark", "orta")).toBe(false);
    writeCheckpoint({ mode: "denklem", tier: "orta", levelNo: 1, completed: true });
    expect(tierUnlocked("denklem", "zor")).toBe(true);
  });

  test("resumePoint mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "cark", tier: "orta", levelNo: 3, completed: true });
    expect(resumePoint("cark")).toEqual({ tier: "orta", levelNo: 3 });
    expect(resumePoint("denklem")).toEqual({ tier: "kolay", levelNo: 0 });
  });

  test("moda özel ders bayrağı kalıcı ve bağımsız", () => {
    stub();
    expect(tutorialDone("denklem")).toBe(false);
    expect(tutorialDone("cark")).toBe(false);
    setTutorialDone("denklem");
    expect(tutorialDone("denklem")).toBe(true);
    expect(tutorialDone("cark")).toBe(false);
    expect(tutorialDone("isin")).toBe(false);
  });

  test("K28: kaldırılan cift modu kayıtları yutulur", () => {
    stub();
    writeCheckpoint({ mode: "cift", tier: "kolay", levelNo: 1, completed: true });
    expect(loadProfile().coins).toBe(0);
    expect(readCheckpoint()).toBeNull();
    expect(levelsDone("denklem", "kolay")).toBe(0);
  });
});
