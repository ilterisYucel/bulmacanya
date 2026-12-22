import { afterEach, describe, expect, test } from "bun:test";
import { loadProfile } from "../../../entities/profile";
import { readCheckpoint, readProgress, writeCheckpoint } from "./checkpoint";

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

describe("game7 checkpoint — coin kredisi (K37)", () => {
  test("bölüm save'i +1 coin ve ilerleme yazar", () => {
    stub();
    writeCheckpoint({
      mode: "klasik",
      tier: "kolay",
      levelNo: 2,
      totalScore: 10,
      completed: false,
    });
    expect(readCheckpoint()?.mode).toBe("klasik");
    expect(readProgress()[0]?.levelsDone).toBe(2);
    expect(loadProfile().coins).toBe(1); // kolay: 2 bölümde 1 coin (K9)
  });

  test("save: skill kazancı kelime + refleks + dikkat (SKILL-SISTEMI K5)", () => {
    stub();
    writeCheckpoint({
      mode: "klasik",
      tier: "kolay",
      levelNo: 2,
      totalScore: 10,
      completed: false,
    });
    const skills = loadProfile().skills;
    expect(skills.kelime).toBe(1); // ağırlık 1.0 × kolay 1
    expect(skills.refleks).toBe(1); // round(0.5 × 1)
    expect(skills.dikkat).toBe(0); // round(0.3 × 1)
  });

  test("delta çift sayılmaz; geçersiz payload kredi yazmaz", () => {
    stub();
    writeCheckpoint({
      mode: "dedektif",
      tier: "kolay",
      levelNo: 1,
      totalScore: 10,
      completed: false,
    });
    writeCheckpoint({
      mode: "dedektif",
      tier: "kolay",
      levelNo: 2,
      totalScore: 20,
      completed: false,
    });
    writeCheckpoint({ mode: "dedektif", coins: 5 });
    expect(loadProfile().coins).toBe(1); // yalnız 2. kolay bölümü kredi verir
  });
});
