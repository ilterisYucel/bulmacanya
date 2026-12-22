/** Ödüllü reklam + coin paketi akışları (K10/K17) — unit sözleşmesi. */
import { afterEach, describe, expect, test } from "bun:test";
import { COIN_PACKS } from "@bulmacanya/shared";
import { loadProfile } from "../../../entities/profile";
import { adWatchesLeft, adWatchesToday, dayKey, recordAdWatch } from "./ad-daily";
import { markCoinChipSeen, shouldPulseCoinChip } from "./onboarding";
import { buyCoinPack, watchRewardedAd } from "./purchases";
import type { AdProvider, AdResult, StoreProvider } from "./providers";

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

const noopAd = (result: AdResult, available = true): AdProvider & { calls: number } => {
  const provider = {
    calls: 0,
    available: () => available,
    showRewarded: async () => {
      provider.calls += 1;
      return result;
    },
  };
  return provider;
};

describe("ad-daily — günlük reklam tavanı (K10)", () => {
  test("tarih anahtarı lokal; yeni gün sayacı sıfırlar", () => {
    stub();
    const day1 = new Date(2026, 11, 22, 10, 0, 0);
    const day2 = new Date(2026, 11, 23, 10, 0, 0);
    for (let i = 0; i < 8; i++) recordAdWatch(day1);
    expect(adWatchesToday(day1)).toBe(8);
    expect(adWatchesLeft(day1)).toBe(0);
    expect(adWatchesToday(day2)).toBe(0);
    expect(adWatchesLeft(day2)).toBe(8);
    expect(dayKey(day1)).toBe("2026-12-22");
  });

  test("tavan üstüne çıkmaz", () => {
    stub();
    const day = new Date(2026, 0, 5);
    for (let i = 0; i < 20; i++) recordAdWatch(day);
    expect(adWatchesToday(day)).toBe(8);
  });
});

describe("watchRewardedAd (K10)", () => {
  test("tamamlanan izleme +1 coin ve sayaç artırır", async () => {
    stub();
    const ad = noopAd("completed");
    expect(await watchRewardedAd(ad)).toBe("granted");
    expect(loadProfile().coins).toBe(1);
    expect(adWatchesToday()).toBe(1);
    expect(ad.calls).toBe(1);
  });

  test("iptal/hata: coin yok, sayaç artmaz", async () => {
    stub();
    expect(await watchRewardedAd(noopAd("cancelled"))).toBe("cancelled");
    expect(await watchRewardedAd(noopAd("error"))).toBe("error");
    expect(loadProfile().coins).toBe(0);
    expect(adWatchesToday()).toBe(0);
  });

  test("web (kullanılamaz) ve tavan: sağlayıcı çağrılmaz", async () => {
    stub();
    const webAd = noopAd("completed", false);
    expect(await watchRewardedAd(webAd)).toBe("unavailable");
    expect(webAd.calls).toBe(0);

    const day = new Date();
    for (let i = 0; i < 8; i++) recordAdWatch(day);
    const capped = noopAd("completed");
    expect(await watchRewardedAd(capped, day)).toBe("cap");
    expect(capped.calls).toBe(0);
    expect(loadProfile().coins).toBe(0);
  });
});

describe("buyCoinPack (K1/K17)", () => {
  const okStore: StoreProvider = { buy: async () => true };
  const failStore: StoreProvider = { buy: async () => false };

  test("geçerli paket: sağlayıcı onayında paket kadar coin krediler", async () => {
    stub();
    const pack = COIN_PACKS[0]!;
    expect(await buyCoinPack(okStore, pack.id)).toBe(true);
    expect(loadProfile().coins).toBe(pack.coins);
  });

  test("bilinmeyen paket / başarısız ödeme: coin yok", async () => {
    stub();
    expect(await buyCoinPack(okStore, "yok")).toBe(false);
    expect(await buyCoinPack(failStore, COIN_PACKS[1]!.id)).toBe(false);
    expect(loadProfile().coins).toBe(0);
  });
});

describe("onboarding pulse (K18)", () => {
  test("ilk açılışta pulse açık, görüldükten sonra kapanır", () => {
    stub();
    expect(shouldPulseCoinChip()).toBe(true);
    markCoinChipSeen();
    expect(shouldPulseCoinChip()).toBe(false);
  });
});
