import { afterEach, describe, expect, test } from "bun:test";
import { loadProfile } from "../../../entities/profile";
import {
  DAILY_HOUR_KEY,
  DAILY_SLOTS,
  dailySolvedCount,
  dailyTotalSolved,
  firstUnsolvedSlot,
  readCheckpoint,
  readCompleted,
  readDailyDone,
  readDailyHourLimit,
  readDailyProgress,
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

  test("K36 günlük: saat yuvası kaydı + coin/skill günde 1 kez (ilk çözüm)", () => {
    stub();
    writeCheckpoint({
      mode: "daily",
      date: today(),
      difficulty: "kolay",
      levelNo: 1,
      totalScore: 10,
    });
    expect(dailySolvedCount("kolay")).toBe(1);
    expect(readDailyProgress().solved.kolay).toEqual([0]);
    expect(readDailyDone()?.date).toBe(today());
    expect(loadProfile().coins).toBe(5);
    expect(loadProfile().skills.zeka).toBe(1);

    // Aynı gün ikinci/üçüncü yuva: ilerleme artar, coin + skill tekrar etmez.
    writeCheckpoint({ mode: "daily", date: today(), difficulty: "kolay", levelNo: 2, totalScore: 20 });
    writeCheckpoint({ mode: "daily", date: today(), difficulty: "orta", levelNo: 5, totalScore: 30 });
    expect(dailySolvedCount("kolay")).toBe(2);
    expect(dailySolvedCount("orta")).toBe(1);
    expect(dailyTotalSolved()).toBe(3);
    expect(loadProfile().coins).toBe(5);
    expect(loadProfile().skills.zeka).toBe(1);
    // Aynı yuva tekrar çözülse de ilerleme şişmez.
    writeCheckpoint({ mode: "daily", date: today(), difficulty: "kolay", levelNo: 1, totalScore: 35 });
    expect(dailySolvedCount("kolay")).toBe(2);
  });

  test("günlük: tarih değişince ilerleme sıfırlanır, coin yeniden verilir", () => {
    stub();
    writeCheckpoint({ mode: "daily", date: "2026-12-23", difficulty: "kolay", levelNo: 1, totalScore: 10 });
    expect(loadProfile().coins).toBe(5);
    expect(readDailyProgress("2026-12-24").solved.kolay).toEqual([]);
    writeCheckpoint({ mode: "daily", date: "2026-12-24", difficulty: "zor", levelNo: 1, totalScore: 10 });
    expect(readDailyProgress("2026-12-24").solved.zor).toEqual([0]);
    expect(loadProfile().coins).toBe(10);
  });

  test("günlük: saat limiti dev override + ilk çözülmemiş yuva", () => {
    stub();
    store.set(DAILY_HOUR_KEY, "5");
    expect(readDailyHourLimit()).toBe(5);
    writeCheckpoint({ mode: "daily", date: today(), difficulty: "kolay", levelNo: 1, totalScore: 10 });
    writeCheckpoint({ mode: "daily", date: today(), difficulty: "kolay", levelNo: 2, totalScore: 10 });
    expect(firstUnsolvedSlot("kolay", 5)).toBe(2);
    expect(firstUnsolvedSlot("orta", 5)).toBe(0);
    for (let h = 0; h <= 5; h++) {
      writeCheckpoint({ mode: "daily", date: today(), difficulty: "orta", levelNo: h + 1, totalScore: 10 });
    }
    expect(firstUnsolvedSlot("orta", 5)).toBeNull();
    store.set(DAILY_HOUR_KEY, "99");
    expect(readDailyHourLimit()).toBe(DAILY_SLOTS - 1);
  });

  test("skill kazancı: kampanya kademeye göre + günlük günde bir kez (SKILL-SISTEMI K5)", () => {
    stub();
    writeCheckpoint({ mode: "campaign", difficulty: "kolay", levelNo: 2, totalScore: 10 });
    expect(loadProfile().skills.zeka).toBe(1);
    expect(loadProfile().skills.dikkat).toBe(1); // round(0.6 × 1)
    writeCheckpoint({ mode: "daily", difficulty: "zor", levelNo: 1, totalScore: 10 });
    expect(loadProfile().skills.zeka).toBe(3); // +2 (zor ×2)
    expect(loadProfile().skills.dikkat).toBe(2); // +round(0.6 × 2)=1
    writeCheckpoint({ mode: "daily", difficulty: "zor", levelNo: 2, totalScore: 10 });
    expect(loadProfile().skills.zeka).toBe(3); // ikinci günlük çözüm skill eklemez
  });

  test("sonsuz: checkpoint + coin; delta çift sayılmaz", () => {
    stub();
    writeCheckpoint({ mode: "endless", difficulty: "orta", levelNo: 3, totalScore: 30, coins: 1 });
    writeCheckpoint({ mode: "endless", difficulty: "orta", levelNo: 4, totalScore: 40, coins: 1 });
    expect(readCheckpoint()?.mode).toBe("endless");
    expect(loadProfile().coins).toBe(2);
  });
});
