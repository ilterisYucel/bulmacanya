/**
 * native — K17 kanal adapter'ları (3a backendsiz, istemci).
 *
 * - Ödüllü reklam: `@capacitor-community/admob` (yalnız android; web'de kapalı).
 * - Satın alma: `cordova-plugin-purchase` (consumable, client-side restore).
 * Eklentiler dynamic import / global ile çağrılır: kurulu değilse güvenli düşüş.
 * Web/dev'de satın alma mock'u true döner (vitrin akışı test edilebilir).
 */
import { COIN_PACKS } from "@bulmacanya/shared";
import type { AdProvider, AdResult, StoreProvider } from "./providers";

/** Google AdMob resmî test ödüllü reklam ID'si (cihazda gerçek ID ile değiştirilir). */
const TEST_REWARDED_AD_ID = "ca-app-pub-3940256099942544/5224354917";

function isNativePlatform(): boolean {
  try {
    const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    return Boolean(cap?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function createAdProvider(): AdProvider {
  if (!isNativePlatform()) {
    return { available: () => false, showRewarded: async () => "error" };
  }
  return {
    available: () => true,
    async showRewarded(): Promise<AdResult> {
      // shortcut: AdMob eklentisi cihazda kurulmadan "error" döner; kurulum: bun add @capacitor-community/admob && bun run cap:sync.
      try {
        const pkg = "@capacitor-community/admob";
        const mod = (await import(/* @vite-ignore */ pkg)) as {
          AdMob: {
            prepareRewardVideoAd(o: { adId: string; isTesting?: boolean }): Promise<void>;
            showRewardVideoAd(): Promise<unknown>;
            addListener(
              event: string,
              cb: () => void,
            ): Promise<{ remove: () => Promise<void> | void }>;
          };
        };
        const { AdMob } = mod;
        let rewarded = false;
        const listener = await AdMob.addListener("onRewarded", () => {
          rewarded = true;
        });
        try {
          await AdMob.prepareRewardVideoAd({ adId: TEST_REWARDED_AD_ID, isTesting: true });
          await AdMob.showRewardVideoAd();
        } finally {
          await listener.remove();
        }
        return rewarded ? "completed" : "cancelled";
      } catch {
        return "error";
      }
    },
  };
}

interface CdvTransaction {
  finish?: () => void;
}
interface CdvStoreApi {
  register(products: readonly Record<string, unknown>[]): void;
  when(id: string): {
    approved(cb: (tx: CdvTransaction) => void): unknown;
    cancelled?(cb: () => void): unknown;
    finished?(cb: (tx: CdvTransaction) => void): unknown;
  };
  order(id: string): Promise<unknown> | unknown;
}
interface CdvPurchaseGlobal {
  store: CdvStoreApi;
  ProductType?: { CONSUMABLE?: string };
  Platform?: { GOOGLE_PLAY?: string };
}

let storeRegistered = false;
const pending = new Map<string, (ok: boolean) => void>();

function storeApi(): { api: CdvStoreApi; cp: CdvPurchaseGlobal } | null {
  const cp = (globalThis as { CdvPurchase?: CdvPurchaseGlobal }).CdvPurchase;
  if (!cp?.store) return null;
  if (!storeRegistered) {
    for (const p of COIN_PACKS) {
      cp.store.register([
        {
          id: p.id,
          type: cp.ProductType?.CONSUMABLE ?? "consumable",
          platform: cp.Platform?.GOOGLE_PLAY ?? "android",
        },
      ]);
      const w = cp.store.when(p.id);
      w.approved((tx) => {
        tx.finish?.();
        const resolve = pending.get(p.id);
        pending.delete(p.id);
        resolve?.(true);
      });
      w.cancelled?.(() => {
        const resolve = pending.get(p.id);
        pending.delete(p.id);
        resolve?.(false);
      });
    }
    storeRegistered = true;
  }
  return { api: cp.store, cp };
}

export function createStoreProvider(): StoreProvider {
  if (!isNativePlatform()) {
    // 3a dev/web mock: vitrin akışı çalışır; gerçek web satışı 3b iyzico adapter'ı ile gelir.
    return { buy: async () => true };
  }
  return {
    async buy(packId: string): Promise<boolean> {
      // shortcut: cordova-plugin-purchase köprüsü cihazda test edilmedi (kurulum: bun add cordova-plugin-purchase && bun run cap:sync).
      const found = storeApi();
      if (!found || !COIN_PACKS.some((p) => p.id === packId)) return false;
      return new Promise<boolean>((resolve) => {
        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          pending.delete(packId);
          resolve(ok);
        };
        pending.set(packId, finish);
        try {
          void Promise.resolve(found.api.order(packId)).catch(() => finish(false));
        } catch {
          finish(false);
        }
        setTimeout(() => finish(false), 60000);
      });
    },
  };
}
