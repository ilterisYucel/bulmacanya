import { afterEach, describe, expect, test } from "bun:test";
import {
  EMPTY_PROFILE,
  applySkillGains,
  creditCoins,
  spendCoins,
  levelProgress,
  loadProfile,
  parseProfile,
  profileLevel,
  profileScore,
  subscribeProfile,
  type ProfileState,
} from "./profile";

const store = new Map<string, string>();
const original = globalThis.localStorage;

function stubStorage(): void {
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

describe("profile — seviye türetimi (ANA-EKRAN UC-1)", () => {
  test("AK-1.1: tüm skill 0 → Sv.1", () => {
    expect(profileScore(EMPTY_PROFILE)).toBe(0);
    expect(profileLevel(0)).toBe(1);
  });

  test("AK-1.2: eşik tablosu eşlemesi (README §5.1)", () => {
    expect(profileLevel(99)).toBe(1);
    expect(profileLevel(100)).toBe(5);
    expect(profileLevel(299)).toBe(5);
    expect(profileLevel(300)).toBe(10);
    expect(profileLevel(600)).toBe(15);
    expect(profileLevel(1000)).toBe(20);
    expect(profileLevel(1999)).toBe(20);
    expect(profileLevel(2000)).toBe(30);
    expect(profileLevel(3500)).toBe(40);
    expect(profileLevel(5000)).toBe(50);
    expect(profileLevel(99999)).toBe(50);
  });

  test("skill puanı ağırlıklı toplam (başlangıç ağırlık 1.0)", () => {
    const profile: ProfileState = {
      ...EMPTY_PROFILE,
      skills: { zeka: 10, hafiza: 20, dikkat: 30, refleks: 40, hesaplama: 50, kelime: 60 },
    };
    expect(profileScore(profile)).toBe(210);
  });

  test("seviye ilerlemesi eşikler arasında oranlanır", () => {
    const progress = levelProgress(200);
    expect(progress.level).toBe(5);
    expect(progress.next).toBe(300);
    expect(progress.ratio).toBeCloseTo(0.5);
  });

  test("son seviyede ilerleme 100%", () => {
    const progress = levelProgress(6000);
    expect(progress.level).toBe(50);
    expect(progress.next).toBeNull();
    expect(progress.ratio).toBe(1);
  });
});

describe("profile — kalıcılık (ANA-EKRAN FR-1.3)", () => {
  test("AK-1.3: bozuk JSON → varsayılan", () => {
    expect(parseProfile("{bozuk")).toEqual(EMPTY_PROFILE);
    expect(parseProfile(null)).toEqual(EMPTY_PROFILE);
  });

  test("eksik/geçersiz alanlar varsayılana düşer", () => {
    expect(parseProfile(JSON.stringify({ coins: -5, name: 42 }))).toEqual(EMPTY_PROFILE);
    const parsed = parseProfile(JSON.stringify({ skills: { zeka: 7 }, coins: 12, name: "Ali" }));
    expect(parsed.skills.zeka).toBe(7);
    expect(parsed.skills.hafiza).toBe(0);
    expect(parsed.skills.kelime).toBe(0);
    expect(parsed.coins).toBe(12);
    expect(parsed.name).toBe("Ali");
  });

  test("eski profil (kelime yok) → kelime 0, diğerleri korunur", () => {
    const parsed = parseProfile(
      JSON.stringify({
        skills: { zeka: 4, hafiza: 3, dikkat: 2, refleks: 1, hesaplama: 5 },
        coins: 9,
        name: "Ali",
      }),
    );
    expect(parsed.skills).toEqual({
      zeka: 4,
      dikkat: 2,
      refleks: 1,
      hafiza: 3,
      hesaplama: 5,
      kelime: 0,
    });
  });
});

describe("profile — cüzdan (AGENTS-GAMES coin kuralı)", () => {
  test("creditCoins ekler; 0/negatif/NaN yok sayılır", () => {
    stubStorage();
    expect(creditCoins(5).coins).toBe(5);
    expect(loadProfile().coins).toBe(5);
    expect(creditCoins(5).coins).toBe(10);
    expect(creditCoins(0).coins).toBe(10);
    expect(creditCoins(-3).coins).toBe(10);
    expect(creditCoins(Number.NaN).coins).toBe(10);
    expect(loadProfile().coins).toBe(10);
  });

  test("creditCoins mevcut skill/adı korur", () => {
    stubStorage();
    globalThis.localStorage.setItem(
      "bc.profile",
      JSON.stringify({ skills: { zeka: 7 }, coins: 2, name: "Ali" }),
    );
    expect(creditCoins(3)).toEqual({
      skills: { zeka: 7, hafiza: 0, dikkat: 0, refleks: 0, hesaplama: 0, kelime: 0 },
      coins: 5,
      name: "Ali",
    });
  });
});

test("spendCoins: yeterliyse düşer, yetersizse yazmaz", () => {
  stubStorage();
  creditCoins(5);
  expect(spendCoins(2)).toBe(true);
  expect(loadProfile().coins).toBe(3);
  expect(spendCoins(4)).toBe(false);
  expect(loadProfile().coins).toBe(3);
  expect(spendCoins(0)).toBe(false);
  expect(spendCoins(-1)).toBe(false);
  expect(spendCoins(Number.NaN)).toBe(false);
  expect(loadProfile().coins).toBe(3);
});

describe("profile — skill kazancı (SKILL-SISTEMI K6)", () => {
  test("applySkillGains ekler; coin/ad korunur, dinleyici tetiklenir", () => {
    stubStorage();
    globalThis.localStorage.setItem(
      "bc.profile",
      JSON.stringify({ skills: { zeka: 2 }, coins: 7, name: "Ali" }),
    );
    let notified = 0;
    const off = subscribeProfile(() => notified++);
    const next = applySkillGains({ zeka: 1, kelime: 2 });
    off();
    expect(next.skills).toEqual({
      zeka: 3,
      dikkat: 0,
      refleks: 0,
      hafiza: 0,
      hesaplama: 0,
      kelime: 2,
    });
    expect(next.coins).toBe(7);
    expect(next.name).toBe("Ali");
    expect(loadProfile().skills.zeka).toBe(3);
    expect(notified).toBe(1);
  });

  test("değerler 0..100'e kenetlenir; 0/negatif/NaN yok sayılır", () => {
    stubStorage();
    globalThis.localStorage.setItem(
      "bc.profile",
      JSON.stringify({ skills: { zeka: 99, hafiza: 10 } }),
    );
    const next = applySkillGains({
      zeka: 5,
      hafiza: 0,
      dikkat: -3,
      refleks: Number.NaN,
      hesaplama: 1.9,
    });
    expect(next.skills.zeka).toBe(100);
    expect(next.skills.hafiza).toBe(10);
    expect(next.skills.dikkat).toBe(0);
    expect(next.skills.refleks).toBe(0);
    expect(next.skills.hesaplama).toBe(1);
  });

  test("kazanım yoksa profil yazılmaz, dinleyici tetiklenmez", () => {
    stubStorage();
    let notified = 0;
    const off = subscribeProfile(() => notified++);
    applySkillGains({ zeka: 0, kelime: -1 });
    off();
    expect(notified).toBe(0);
    expect(loadProfile()).toEqual(EMPTY_PROFILE);
  });
});
