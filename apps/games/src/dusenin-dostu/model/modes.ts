/**
 * modes — mod sabitleri + seed türetimi. SAF; DOM/Pixi YOK.
 *
 * - Günlük: yerel gün anahtarı `dateKey` → `dailySeed` (FR-6.5).
 * (2026-11-29: kampanya modu kaldırıldı — ip kotası iptal edildi.)
 */
export const TIME_MODE_SECONDS = 60;

/** Yerel gün anahtarı: YYYY-MM-DD. */
export function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** FNV-1a — string → 32-bit seed. */
export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Günlük kule seed'i — aynı gün herkes için aynı (FR-6.5). */
export function dailySeed(date: Date): number {
  return hashString(dateKey(date));
}
