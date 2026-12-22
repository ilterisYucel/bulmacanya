/**
 * desen-carki-hub progress — mod × kademe checkpoint + ilerleme + coin (SözKilit deseni).
 */
import type {
  DesenCheckpointPayload,
  DesenMode,
  DesenTier,
} from "@bulmacanya/games/desen-carki";
import { levelCoinReward } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "desen-carki.checkpoint";
const PROGRESS_KEY = "desen-carki.progress";

const TIERS: readonly DesenTier[] = ["kolay", "orta", "zor"];
const MODES: readonly DesenMode[] = ["acik", "gizli", "turbo"];

/** K17 (R2): kaldırılan `uzman` dahil bilinmeyen kademe/mod kayıtları yutulur. */
function isTier(value: unknown): value is DesenTier {
  return typeof value === "string" && (TIERS as readonly string[]).includes(value);
}
function isMode(value: unknown): value is DesenMode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value);
}

export interface DesenProgressEntry {
  mode: DesenMode;
  tier: DesenTier;
  levelsDone: number;
}

export function readCheckpoint(): DesenCheckpointPayload | null {
  try {
    const raw = localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DesenCheckpointPayload;
    if (
      !isMode(parsed.mode) ||
      !isTier(parsed.tier) ||
      typeof parsed.levelNo !== "number"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function readProgress(): DesenProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is DesenProgressEntry =>
        p !== null &&
        typeof p === "object" &&
        isMode((p as DesenProgressEntry).mode) &&
        isTier((p as DesenProgressEntry).tier) &&
        typeof (p as DesenProgressEntry).levelsDone === "number",
    );
  } catch {
    return [];
  }
}

export function writeCheckpoint(raw: unknown): void {
  const payload = raw as DesenCheckpointPayload;
  if (
    payload === null ||
    typeof payload !== "object" ||
    !isMode(payload.mode) ||
    !isTier(payload.tier) ||
    typeof payload.levelNo !== "number"
  ) {
    return;
  }
  creditCoins(levelCoinReward(payload.tier, payload.levelNo));
  applySkillGains(skillGains("desen-carki", payload.tier));
  try {
    localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(payload));
    const progress = readProgress();
    const entry = progress.find(
      (p) => p.mode === payload.mode && p.tier === payload.tier,
    );
    if (entry) {
      entry.levelsDone = Math.max(entry.levelsDone, payload.levelNo);
    } else {
      progress.push({
        mode: payload.mode,
        tier: payload.tier,
        levelsDone: payload.levelNo,
      });
    }
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // localStorage yoksa sessiz
  }
}

export function levelsDone(
  mode: DesenMode,
  tier: DesenTier,
  progress: readonly DesenProgressEntry[] = readProgress(),
): number {
  return progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;
}

/** Kilit (R2: 3 kademe): Kolay açık; Orta bir Kolay, Zor bir Orta bölümü ister. */
export function tierUnlocked(
  mode: DesenMode,
  tier: DesenTier,
  progress: readonly DesenProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: DesenTier = tier === "orta" ? "kolay" : "orta";
  return levelsDone(mode, need, progress) >= 1;
}

export function resumePoint(mode: DesenMode): { tier: DesenTier; levelNo: number } {
  const cp = readCheckpoint();
  if (cp !== null && cp.mode === mode) {
    return { tier: cp.tier, levelNo: cp.levelNo };
  }
  return { tier: "kolay", levelNo: 0 };
}
