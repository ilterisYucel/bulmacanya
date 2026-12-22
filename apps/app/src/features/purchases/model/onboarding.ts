/**
 * onboarding — coin chip keşfedilebilirlik vurgusu (K18).
 * İlk açılışta coin chip'i bir kez pulse animasyonuyla "buraya tıkla" der.
 */
const KEY = "bc.onboarding.coinSeen";

export function shouldPulseCoinChip(): boolean {
  try {
    return globalThis.localStorage?.getItem(KEY) !== "1";
  } catch {
    return false;
  }
}

export function markCoinChipSeen(): void {
  try {
    globalThis.localStorage?.setItem(KEY, "1");
  } catch {
    // depolama yoksa sessiz
  }
}
