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

describe("cilingir progress — checkpoint + coin", () => {
  test("save: coin +1, checkpoint, ilerleme", () => {
    stub();
    writeCheckpoint({ mode: "anahtar", tier: "kolay", levelNo: 2, completed: true });
    expect(loadProfile().coins).toBe(1); // kolay: 2 bölümde 1 coin (K9)
    expect(readCheckpoint()).toMatchObject({ mode: "anahtar", tier: "kolay", levelNo: 2 });
    expect(levelsDone("anahtar", "kolay")).toBe(2);
    expect(readProgress()).toHaveLength(1);
  });

  test("save: skill kazancı kelime + zeka (SKILL-SISTEMI K5)", () => {
    stub();
    writeCheckpoint({ mode: "anahtar", tier: "kolay", levelNo: 2, completed: true });
    const skills = loadProfile().skills;
    expect(skills.kelime).toBe(1); // ağırlık 1.0 × kolay 1
    expect(skills.zeka).toBe(1); // round(0.6 × 1)
    expect(skills.hafiza).toBe(0);
  });

  test("geçersiz payload kredi yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "anahtar" });
    writeCheckpoint({ mode: "anahtar", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(readCheckpoint()).toBeNull();
    expect(loadProfile().skills).toEqual({ zeka: 0, dikkat: 0, refleks: 0, hafiza: 0, hesaplama: 0, kelime: 0 });
  });
});

describe("cilingir kilit — Kolay → Orta → Zor", () => {
  test("ilerleme yok: Orta/Zor kilitli; mod bağımsız", () => {
    stub();
    expect(tierUnlocked("anahtar", "kolay", [])).toBe(true);
    expect(tierUnlocked("anahtar", "orta", [])).toBe(false);
    expect(tierUnlocked("anahtar", "zor", [])).toBe(false);
  });

  test("Kolay → Orta → Zor → Uzman sırayla açılır", () => {
    stub();
    writeCheckpoint({ mode: "bilmece", tier: "kolay", levelNo: 1, coins: 1 });
    expect(tierUnlocked("bilmece", "orta")).toBe(true);
    expect(tierUnlocked("bilmece", "zor")).toBe(false);
    expect(tierUnlocked("bilmece", "uzman")).toBe(false);
    writeCheckpoint({ mode: "bilmece", tier: "orta", levelNo: 1, coins: 1 });
    expect(tierUnlocked("bilmece", "zor")).toBe(true);
    expect(tierUnlocked("bilmece", "uzman")).toBe(false);
    writeCheckpoint({ mode: "bilmece", tier: "zor", levelNo: 1, coins: 1 });
    expect(tierUnlocked("bilmece", "uzman")).toBe(true);
    expect(tierUnlocked("turbo", "orta")).toBe(false);
    expect(tierUnlocked("turbo", "uzman")).toBe(false);
  });

  test("resumePoint mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "turbo", tier: "zor", levelNo: 4, coins: 1 });
    expect(resumePoint("turbo")).toEqual({ tier: "zor", levelNo: 4 });
    expect(resumePoint("anahtar")).toEqual({ tier: "kolay", levelNo: 0 });
  });
});
