/**
 * ad-daily — ödüllü reklam günlük tavanı (K10: 1 izleme = 1 coin, tavan 8).
 * Yerel tarih anahtarı (`YYYY-MM-DD`) ile `bc.adDaily` alanında saklanır.
 */
import { AD_DAILY_CAP } from "@bulmacanya/shared";

const KEY = "bc.adDaily";

export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function adWatchesToday(date: Date = new Date()): number {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: unknown; count?: unknown };
    if (parsed.date !== dayKey(date)) return 0;
    return typeof parsed.count === "number" &&
      Number.isFinite(parsed.count) &&
      parsed.count > 0
      ? Math.floor(parsed.count)
      : 0;
  } catch {
    return 0;
  }
}

export function adWatchesLeft(date: Date = new Date()): number {
  return Math.max(0, AD_DAILY_CAP - adWatchesToday(date));
}

/** İzleme sayacını artırır (tavan üstüne çıkmaz). */
export function recordAdWatch(date: Date = new Date()): void {
  const next = Math.min(AD_DAILY_CAP, adWatchesToday(date) + 1);
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify({ date: dayKey(date), count: next }));
  } catch {
    // depolama yoksa sessiz
  }
}
