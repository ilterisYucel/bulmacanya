/**
 * dev-locks — tek kaynak: dev'de tüm mod/kademe kilitleri açık, prod'da kapalı.
 *
 * Hub'lar kilit kararını `devLocksBypassed()` ile sarmalar; `import.meta.env.DEV`
 * kontrolünü ayrı ayrı yazmaz. `bc.dev.forceLocks=1` prod kuralını dev'de zorlar
 * (kilit UI/e2e testi için).
 */
export const FORCE_LOCKS_KEY = "bc.dev.forceLocks";

/** Saf karar: dev ve zorlama yoksa kilitler atlanır. */
export function locksBypassed(dev: boolean, forced: boolean): boolean {
  return dev === true && !forced;
}

function forcedLocks(): boolean {
  try {
    return globalThis.localStorage?.getItem(FORCE_LOCKS_KEY) === "1";
  } catch {
    return false;
  }
}

/** Hub'ların kullandığı tek giriş: dev'de kilitler açık, prod'da kapalı. */
export function devLocksBypassed(): boolean {
  return locksBypassed(import.meta.env.DEV, forcedLocks());
}
