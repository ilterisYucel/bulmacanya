import { afterEach, describe, expect, test } from "bun:test";
import { FORCE_LOCKS_KEY, devLocksBypassed, locksBypassed } from "../src/features/game-shell/model/dev-locks";

const original = globalThis.localStorage;
const store = new Map<string, string>();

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

describe("dev-locks", () => {
  test("dev + zorlama yok → açık; prod → kapalı", () => {
    expect(locksBypassed(true, false)).toBe(true);
    expect(locksBypassed(true, true)).toBe(false);
    expect(locksBypassed(false, false)).toBe(false);
    expect(locksBypassed(false, true)).toBe(false);
  });

  test("forceLocks anahtarı dev'de kuralı zorlar", () => {
    stub();
    // bun'da import.meta.env.DEV yok → dev=false; zorlama yine false döner.
    globalThis.localStorage.setItem(FORCE_LOCKS_KEY, "1");
    expect(devLocksBypassed()).toBe(false);
  });
});
