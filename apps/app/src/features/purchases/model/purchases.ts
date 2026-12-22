/**
 * purchases — ödüllü reklam ve coin paketi akışları (K10/K17).
 * Saf akış: tavan kontrolü → sağlayıcı → coin kredisi (spending yok).
 */
import { AD_COIN_REWARD, COIN_PACKS } from "@bulmacanya/shared";
import { creditCoins } from "../../../entities/profile";
import { adWatchesLeft, recordAdWatch } from "./ad-daily";
import type { AdProvider, StoreProvider } from "./providers";

export type AdWatchOutcome =
  | "granted"
  | "cap"
  | "unavailable"
  | "cancelled"
  | "error";

/** Ödüllü reklam: cihaz uygun + günlük tavan var + izleme tamamlandıysa coin krediler. */
export async function watchRewardedAd(
  provider: AdProvider,
  now: Date = new Date(),
): Promise<AdWatchOutcome> {
  if (!provider.available()) return "unavailable";
  if (adWatchesLeft(now) <= 0) return "cap";
  const result = await provider.showRewarded();
  if (result !== "completed") return result;
  recordAdWatch(now);
  creditCoins(AD_COIN_REWARD);
  return "granted";
}

/** Coin paketi satın alma: katalogdan doğrular, sağlayıcı onayında paket coin'ini krediler. */
export async function buyCoinPack(
  provider: StoreProvider,
  packId: string,
): Promise<boolean> {
  const pack = COIN_PACKS.find((p) => p.id === packId);
  if (!pack) return false;
  const ok = await provider.buy(packId);
  if (!ok) return false;
  creditCoins(pack.coins);
  return true;
}
