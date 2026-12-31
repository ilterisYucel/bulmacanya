import { afterEach, describe, expect, test } from "bun:test";
import { loadProfile } from "../../../entities/profile";
import {
  levelsDone,
  readCheckpoint,
  readSlots,
  readSourceLang,
  resumePoint,
  setTutorialDone,
  tierUnlocked,
  tutorialDone,
  writeCheckpoint,
  writeSlots,
  writeSourceLang,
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

describe("dilliduduk progress — coin + skill + checkpoint (UC-4)", () => {
  test("Kolay 2. bölüm → +1 coin, kelime +1, hafiza +1, zeka +0; checkpoint", () => {
    stub();
    writeCheckpoint({ mode: "kasa", tier: "kolay", levelNo: 2, completed: true });
    const profile = loadProfile();
    expect(profile.coins).toBe(1); // kolay: 2 bölümde 1 coin
    expect(profile.skills.kelime).toBe(1); // 1.0 × kolay 1
    expect(profile.skills.hafiza).toBe(1); // round(0.6 × 1)
    expect(profile.skills.zeka).toBe(0); // round(0.3 × 1) = 0
    expect(readCheckpoint()).toMatchObject({ mode: "kasa", tier: "kolay", levelNo: 2 });
    expect(levelsDone("kasa", "kolay")).toBe(2);
  });

  test("Zor kademe tüm skill'leri besler", () => {
    stub();
    writeCheckpoint({ mode: "anlam", tier: "zor", levelNo: 1, completed: true });
    const profile = loadProfile();
    expect(profile.coins).toBe(2);
    expect(profile.skills.kelime).toBe(2);
    expect(profile.skills.hafiza).toBe(1); // round(0.6 × 2)
    expect(profile.skills.zeka).toBe(1); // round(0.3 × 2)
    expect(levelsDone("anlam", "zor")).toBe(1);
  });

  test("geçersiz payload coin/skill/checkpoint yazmaz", () => {
    stub();
    writeCheckpoint(null);
    writeCheckpoint({ mode: "kasa" });
    writeCheckpoint({ mode: "bilinmeyen", tier: "kolay", levelNo: 1 });
    writeCheckpoint({ mode: "kasa", tier: "kolay", levelNo: "x" });
    expect(loadProfile().coins).toBe(0);
    expect(loadProfile().skills.kelime).toBe(0);
    expect(readCheckpoint()).toBeNull();
  });
});

describe("dilliduduk progress — kademe kilidi + devam + ders", () => {
  test("Kolay açık; Orta bir Kolay, Zor bir Orta ister; mod bağımsız", () => {
    stub();
    expect(tierUnlocked("kasa", "kolay", [])).toBe(true);
    expect(tierUnlocked("kasa", "orta", [])).toBe(false);
    writeCheckpoint({ mode: "kasa", tier: "kolay", levelNo: 1, completed: true });
    expect(tierUnlocked("kasa", "orta")).toBe(true);
    expect(tierUnlocked("kasa", "zor")).toBe(false);
    expect(tierUnlocked("dinle", "orta")).toBe(false);
    writeCheckpoint({ mode: "kasa", tier: "orta", levelNo: 1, completed: true });
    expect(tierUnlocked("kasa", "zor")).toBe(true);
  });

  test("resumePoint mod checkpoint'i; yoksa kolay 0", () => {
    stub();
    writeCheckpoint({ mode: "dinle", tier: "orta", levelNo: 3, completed: true });
    expect(resumePoint("dinle")).toEqual({ tier: "orta", levelNo: 3 });
    expect(resumePoint("kasa")).toEqual({ tier: "kolay", levelNo: 0 });
  });

  test("moda özel ders bayrağı kalıcı ve bağımsız", () => {
    stub();
    expect(tutorialDone("kasa")).toBe(false);
    expect(tutorialDone("dinle")).toBe(false);
    setTutorialDone("kasa");
    expect(tutorialDone("kasa")).toBe(true);
    expect(tutorialDone("dinle")).toBe(false);
    expect(tutorialDone("anlam")).toBe(false);
  });
});

describe("dilliduduk slot/kaynak dil konfigürasyonu (K17)", () => {
  test("varsayılan tüm diller; writeSlots kalıcı; geçersiz/tekrar temizlenir", () => {
    stub();
    expect(readSlots()).toEqual(["tr", "en", "ru"]);
    expect(writeSlots(["en", "tr"])).toEqual(["en", "tr", null]);
    expect(readSlots()).toEqual(["en", "tr", null]);
    store.set("dilliduduk.slots", JSON.stringify(["ru", "de", "ru", "en"]));
    expect(readSlots()).toEqual(["ru", "en", null]);
  });

  test("tümü-boş ve boşluklu slotlar geçerli kayıt; bozuk kayıt legacy'ye düşer", () => {
    stub();
    store.set("dilliduduk.slots", JSON.stringify(["tr", null, null]));
    expect(readSlots()).toEqual(["tr", null, null]);
    store.set("dilliduduk.slots", JSON.stringify([null, null, null]));
    expect(readSlots()).toEqual([null, null, null]);
    store.set("dilliduduk.slots", "{bozuk");
    store.set("dilliduduk.langs", JSON.stringify(["tr", "en"]));
    expect(readSlots()).toEqual(["tr", "en", null]);
    store.set("dilliduduk.slots", "{bozuk");
    store.set("dilliduduk.langs", "{bozuk");
    expect(readSlots()).toEqual(["tr", "en", "ru"]);
  });

  test("legacy K15 dilliduduk.langs migrasyonu (≥2 dil → kanonik sıra)", () => {
    stub();
    store.set("dilliduduk.langs", JSON.stringify(["ru", "tr", "en"]));
    expect(readSlots()).toEqual(["tr", "en", "ru"]);
    store.set("dilliduduk.langs", JSON.stringify(["ru", "en"]));
    expect(readSlots()).toEqual(["en", "ru", null]);
    store.set("dilliduduk.langs", JSON.stringify(["tr"]));
    expect(readSlots()).toEqual(["tr", "en", "ru"]);
  });

  test("kaynak dil: yaz/oku; geçersiz → null", () => {
    stub();
    expect(readSourceLang()).toBeNull();
    writeSourceLang("ru");
    expect(readSourceLang()).toBe("ru");
    store.set("dilliduduk.sourceLang", "de");
    expect(readSourceLang()).toBeNull();
  });
});
