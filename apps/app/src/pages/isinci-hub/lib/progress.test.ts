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
    writeCheckpoint({ mode: "kesif", tier: "kolay", levelNo: 2, completed: true });
    expect(loadProfile().coins).toBe(1); // kolay: 2 bölümde 1 coin (K9)
    expect(readCheckpoint()).toMatchObject({ mode: "kesif", tier: "kolay", levelNo: 2 });
    expect(levelsDone("kesif", "kolay")).toBe(2);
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

  test("save: skill kazancı zeka + hafıza + dikkat (SKILL-SISTEMI K5)", () => {
    stub();
    writeCheckpoint({ mode: "kesif", tier: "kolay", levelNo: 2, completed: true });
    const skills = loadProfile().skills;
    expect(skills.zeka).toBe(1); // round(0.8 × 1)
    expect(skills.hafiza).toBe(1); // round(0.7 × 1)
    expect(skills.dikkat).toBe(1); // round(0.5 × 1)
    expect(skills.kelime).toBe(0);
  });

  test("geçersiz payload kredi yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "kesif" });
    writeCheckpoint({ mode: "kesif", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(readCheckpoint()).toBeNull();
    expect(loadProfile().skills).toEqual({ zeka: 0, dikkat: 0, refleks: 0, hafiza: 0, hesaplama: 0, kelime: 0 });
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
