/**
 * progress — hub localStorage katmanı (2026-11-29: kampanya kaldırıldı).
 * `saveRequested` → cüzdana coin kredisi (her mod) + günlük kilidi + mod/kademe
 * en iyi kat; ders bayrağı ayrı.
 *
 * Kademe kilidi (K13): Kolay açık; Orta, Kolay'da 10. kata; Zor, Orta'da 20. kata
 * ulaşınca açılır. Dev'de tüm kilitler otomatik açık (`devLocksBypassed`).
 */
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";
import { devLocksBypassed } from "../../../features/game-shell";

const TUTORIAL_KEY = "dusenin-dostu.tutorialDone";
const DAILY_KEY = "dusenin-dostu.daily";
const BEST_KEY = "dusenin-dostu.best";

/** Kolay'da bu kata ulaşınca Orta açılır (HUD "Kat" değeri, 1 tabanlı). */
export const ORTA_UNLOCK_FLOOR = 10;
/** Orta'da bu kata ulaşınca Zor açılır. */
export const ZOR_UNLOCK_FLOOR = 20;

export type DuseninMode = "endless" | "time" | "daily";
export type DuseninTier = "kolay" | "orta" | "zor";
export type BestFloors = Partial<Record<DuseninMode, Partial<Record<DuseninTier, number>>>>;

function storage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function dailyDone(): boolean {
  try {
    return storage()?.getItem(DAILY_KEY) === todayKey();
  } catch {
    return false;
  }
}

/** En iyi katlar (mod → kademe → HUD kat). */
export function readBest(): BestFloors {
  const raw = storage()?.getItem(BEST_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as BestFloors;
    return parsed !== null && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** `saveRequested` payload'ı → cüzdan + en iyi kat + yalnız günlük modda günlük kilidi. */
export function recordSave(raw: unknown): void {
  const payload = raw as {
    mode?: unknown;
    difficulty?: unknown;
    floorNo?: unknown;
    coins?: unknown;
  } | null;
  if (payload === null || typeof payload !== "object") return;
  if (typeof payload.coins === "number") creditCoins(payload.coins);

  const mode = payload.mode;
  const tier = payload.difficulty;
  const floorNo = payload.floorNo;
  if (
    (mode === "endless" || mode === "time" || mode === "daily") &&
    (tier === "kolay" || tier === "orta" || tier === "zor") &&
    typeof floorNo === "number" &&
    Number.isFinite(floorNo)
  ) {
    applySkillGains(skillGains("dusenin-dostu", tier));
    try {
      const best = readBest();
      const perMode = { ...(best[mode] ?? {}) };
      const reached = Math.max(perMode[tier] ?? 0, Math.floor(floorNo) + 1);
      perMode[tier] = reached;
      best[mode] = perMode;
      storage()?.setItem(BEST_KEY, JSON.stringify(best));
    } catch {
      // localStorage yoksa sessiz
    }
  }

  if (payload.mode !== "daily") return;
  try {
    storage()?.setItem(DAILY_KEY, todayKey());
  } catch {
    // localStorage yoksa sessiz
  }
}

/**
 * Kademe kilidi (K13): Kolay açık; Orta ≤ Kolay'da 10. kat; Zor ≤ Orta'da 20. kat.
 * Dev'de (`devLocksBypassed`) tümü açık. Saf karar test edilebilir.
 */
export function tierLocked(
  mode: DuseninMode,
  tier: DuseninTier,
  best: BestFloors = readBest(),
  dev: boolean = devLocksBypassed(),
): boolean {
  if (dev || tier === "kolay") return false;
  const previous: DuseninTier = tier === "orta" ? "kolay" : "orta";
  const need = tier === "orta" ? ORTA_UNLOCK_FLOOR : ZOR_UNLOCK_FLOOR;
  return (best[mode]?.[previous] ?? 0) < need;
}

export function tutorialDone(): boolean {
  try {
    return storage()?.getItem(TUTORIAL_KEY) === "1";
  } catch {
    return false;
  }
}

export function setTutorialDone(): void {
  try {
    storage()?.setItem(TUTORIAL_KEY, "1");
  } catch {
    // localStorage yoksa sessiz
  }
}
