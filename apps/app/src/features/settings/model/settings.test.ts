import { afterEach, describe, expect, test } from "bun:test";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  parseSettings,
  saveSettings,
  type SettingsState,
} from "./settings";

const STORAGE_KEY = "bc.settings";

const memoryStorage = new Map<string, string>();
const originalLocalStorage = globalThis.localStorage;

function stubStorage(): void {
  globalThis.localStorage = {
    getItem: (key: string) => memoryStorage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memoryStorage.set(key, value);
    },
    removeItem: (key: string) => {
      memoryStorage.delete(key);
    },
    clear: () => memoryStorage.clear(),
    key: () => null,
    length: 0,
  } as Storage;
}

afterEach(() => {
  globalThis.localStorage = originalLocalStorage;
  memoryStorage.clear();
});

describe("settings — parse (ANA-EKRAN FR-3.1)", () => {
  test("boş/bozuk veri → varsayılan (tr/system/true)", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{bozuk")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(JSON.stringify({ lang: "de", theme: "neon", sound: "x" }))).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  test("geçerli değerler korunur", () => {
    expect(parseSettings(JSON.stringify({ lang: "en", theme: "dark", sound: false }))).toEqual({
      lang: "en",
      theme: "dark",
      sound: false,
    });
  });
});

describe("settings — kalıcılık", () => {
  test("AK-3.2/3.3: kaydet → yükle aynı değeri döner", () => {
    stubStorage();
    const settings: SettingsState = { lang: "en", theme: "dark", sound: false };
    saveSettings(settings);
    expect(memoryStorage.get(STORAGE_KEY)).toBe(JSON.stringify(settings));
    expect(loadSettings()).toEqual(settings);
  });

  test("depolama yoksa varsayılan", () => {
    globalThis.localStorage = undefined as unknown as Storage;
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
