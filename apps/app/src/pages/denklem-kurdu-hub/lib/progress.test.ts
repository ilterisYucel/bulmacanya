import { afterEach, describe, expect, test } from "bun:test";
import { loadProfile } from "../../../entities/profile";
import {
  DAILY_SLOTS,
  dailySolvedCount,
  dailyTierUnlocked,
  dailyTotalSolved,
  firstUnsolvedSlot,
  levelsDone,
  readCheckpoint,
  readDailyHourLimit,
  readDailyProgress,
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

describe("denklem-kurdu progress — coin + skill + checkpoint (UC-1)", () => {
  test("AK-1.2: Kelime Avı Kolay 2. bölüm → +1 coin, hesaplama +1, zeka +1, kelime +0; checkpoint", () => {
    stub();
    writeCheckpoint({ mode: "kelime-avi", tier: "kolay", levelNo: 2, completed: true });
    const profile = loadProfile();
    expect(profile.coins).toBe(1); // kolay: 2 bölümde 1 coin
    expect(profile.skills.hesaplama).toBe(1); // 1.0 × kolay 1
    expect(profile.skills.zeka).toBe(1); // round(0.6 × 1)
    expect(profile.skills.kelime).toBe(0); // round(0.3 × 1) = 0
    expect(readCheckpoint()).toMatchObject({ mode: "kelime-avi", tier: "kolay", levelNo: 2 });
    expect(levelsDone("kelime-avi", "kolay")).toBe(2);
  });

  test("Zor kademe tüm skill'leri besler (kelime dahil)", () => {
    stub();
    writeCheckpoint({ mode: "islem-serisi", tier: "zor", levelNo: 1, completed: true });
    const profile = loadProfile();
    expect(profile.coins).toBe(2);
    expect(profile.skills.hesaplama).toBe(2);
    expect(profile.skills.zeka).toBe(1); // round(0.6 × 2)
    expect(profile.skills.kelime).toBe(1); // round(0.3 × 2)
    expect(levelsDone("islem-serisi", "zor")).toBe(1);
  });

  test("geçersiz payload coin/skill/checkpoint yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "kelime-avi" });
    writeCheckpoint({ mode: "bilinmeyen", tier: "kolay", levelNo: 1 });
    writeCheckpoint({ mode: "kelime-avi", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(loadProfile().skills.hesaplama).toBe(0);
    expect(readCheckpoint()).toBeNull();
  });
});

describe("denklem-kurdu progress — kademe kilidi + devam + ders", () => {
  test("AK-1.1: Kolay açık; Orta bir Kolay, Zor bir Orta ister; mod bağımsız", () => {
    stub();
    expect(tierUnlocked("kelime-avi", "kolay", [])).toBe(true);
    expect(tierUnlocked("kelime-avi", "orta", [])).toBe(false);
    writeCheckpoint({ mode: "kelime-avi", tier: "kolay", levelNo: 1, completed: true });
    expect(tierUnlocked("kelime-avi", "orta")).toBe(true);
    expect(tierUnlocked("kelime-avi", "zor")).toBe(false);
    expect(tierUnlocked("islem-serisi", "orta")).toBe(false);
    writeCheckpoint({ mode: "kelime-avi", tier: "orta", levelNo: 1, completed: true });
    expect(tierUnlocked("kelime-avi", "zor")).toBe(true);
  });

  test("resumePoint mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "islem-serisi", tier: "orta", levelNo: 3, completed: true });
    expect(resumePoint("islem-serisi")).toEqual({ tier: "orta", levelNo: 3 });
    expect(resumePoint("kelime-avi")).toEqual({ tier: "kolay", levelNo: 0 });
  });

  test("AK-1.3: moda özel ders bayrağı kalıcı ve bağımsız", () => {
    stub();
    expect(tutorialDone("kelime-avi")).toBe(false);
    expect(tutorialDone("islem-serisi")).toBe(false);
    setTutorialDone("kelime-avi");
    expect(tutorialDone("kelime-avi")).toBe(true);
    expect(tutorialDone("islem-serisi")).toBe(false);
    expect(tutorialDone("gunluk")).toBe(false);
  });
});

describe("denklem-kurdu progress — günlük seri (UC-4)", () => {
  test("AK-4.3: günün ilk çözümü coin + skill verir; ikinci çözüm vermez; slot tekrar eklenmez", () => {
    stub();
    writeCheckpoint({
      mode: "gunluk",
      tier: "kolay",
      levelNo: 6,
      completed: true,
      dailyHour: 5,
      dailyDate: "2026-12-24",
    });
    expect(loadProfile().coins).toBe(5); // DAILY_COIN_REWARD
    expect(loadProfile().skills.hesaplama).toBe(1);
    expect(dailySolvedCount("kolay", readDailyProgress("2026-12-24"))).toBe(1);
    expect(readCheckpoint()).toBeNull(); // günlük checkpoint'e yazılmaz

    writeCheckpoint({
      mode: "gunluk",
      tier: "orta",
      levelNo: 1,
      completed: true,
      dailyHour: 0,
      dailyDate: "2026-12-24",
    });
    expect(loadProfile().coins).toBe(5); // ikinci çözüm: coin yok
    expect(loadProfile().skills.hesaplama).toBe(1); // skill de yok
    const progress = readDailyProgress("2026-12-24");
    expect(progress.solved.orta).toEqual([0]);
    expect(dailyTotalSolved(progress)).toBe(2);

    // Aynı slot tekrar yazılmaz.
    writeCheckpoint({
      mode: "gunluk",
      tier: "kolay",
      levelNo: 6,
      completed: true,
      dailyHour: 5,
      dailyDate: "2026-12-24",
    });
    expect(dailySolvedCount("kolay", readDailyProgress("2026-12-24"))).toBe(1);
  });

  test("AK-1.4: günlük zorluk kilidi (Orta için 1 Kolay, Zor için 1 Orta) ve tarih sıfırlama", () => {
    stub();
    expect(dailyTierUnlocked("kolay", readDailyProgress("2026-12-24"))).toBe(true);
    expect(dailyTierUnlocked("orta", readDailyProgress("2026-12-24"))).toBe(false);
    writeCheckpoint({
      mode: "gunluk",
      tier: "kolay",
      levelNo: 1,
      completed: true,
      dailyHour: 0,
      dailyDate: "2026-12-24",
    });
    expect(dailyTierUnlocked("orta", readDailyProgress("2026-12-24"))).toBe(true);
    expect(dailyTierUnlocked("zor", readDailyProgress("2026-12-24"))).toBe(false);
    // Başka gün: boş ilerleme
    const other = readDailyProgress("2026-12-25");
    expect(dailyTotalSolved(other)).toBe(0);
    expect(dailyTierUnlocked("orta", other)).toBe(false);
  });

  test("ilk çözülmemiş açık yuva + bc.dev.dailyHour override", () => {
    stub();
    localStorage.setItem("bc.dev.dailyHour", "2");
    expect(readDailyHourLimit()).toBe(2);
    const progress = readDailyProgress("2026-12-24");
    expect(firstUnsolvedSlot("kolay", 2, progress)).toBe(0);
    progress.solved.kolay = [0, 1, 2];
    expect(firstUnsolvedSlot("kolay", 2, progress)).toBeNull();
    localStorage.setItem("bc.dev.dailyHour", "99");
    expect(readDailyHourLimit()).toBe(DAILY_SLOTS - 1);
  });
});
