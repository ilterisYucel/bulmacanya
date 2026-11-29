import { afterEach, describe, expect, test } from "bun:test";
import { loadProfile } from "../../../entities/profile";
import {
  readCheckpoint,
  readCompleted,
  readDailyCompleted,
  readDailyDone,
  today,
  writeCheckpoint,
} from "./checkpoint";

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

describe("shapetris checkpoint — coin + kademe kilidi (K23/K25)", () => {
  test("kampanya: tamamlanma haritası + coin kredisi", () => {
    stub();
    writeCheckpoint({
      mode: "campaign",
      difficulty: "kolay",
      levelNo: 100,
      totalScore: 500,
      completed: true,
      coins: 1,
    });
    expect(readCompleted().kolay).toBe(true);
    expect(loadProfile().coins).toBe(1);
  });

  test("günlük: günlük kilit + dailyCompleted + +5 coin", () => {
    stub();
    writeCheckpoint({
      mode: "daily",
      date: today(),
      difficulty: "kolay",
      totalScore: 10,
      coins: 5,
    });
    expect(readDailyDone()?.date).toBe(today());
    expect(readDailyCompleted().kolay).toBe(true);
    expect(loadProfile().coins).toBe(5);
  });

  test("sonsuz: checkpoint + coin; delta çift sayılmaz", () => {
    stub();
    writeCheckpoint({ mode: "endless", difficulty: "orta", levelNo: 3, totalScore: 30, coins: 1 });
    writeCheckpoint({ mode: "endless", difficulty: "orta", levelNo: 4, totalScore: 40, coins: 1 });
    expect(readCheckpoint()?.mode).toBe("endless");
    expect(loadProfile().coins).toBe(2);
  });
});
