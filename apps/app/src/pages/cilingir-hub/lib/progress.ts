/**
 * cilimgir-hub progress — checkpoint + tier ilerlemesi + coin (YolGezer deseni).
 */
import type {
  CilingirCheckpointPayload,
  CilingirMode,
  CilingirTier,
} from "@bulmacanya/games/cilingir";
import { levelCoinReward } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "cilingir.checkpoint";
const PROGRESS_KEY = "cilingir.progress";

export interface CilingirProgressEntry {
  mode: CilingirMode;
  tier: CilingirTier;
  levelsDone: number;
}

export function readCheckpoint(): CilingirCheckpointPayload | null {
  try {
    const raw = localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CilingirCheckpointPayload;
    if (
      typeof parsed.mode !== "string" ||
      typeof parsed.tier !== "string" ||
      typeof parsed.levelNo !== "number"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function readProgress(): CilingirProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CilingirProgressEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCheckpoint(raw: unknown): void {
  const payload = raw as CilingirCheckpointPayload;
  if (
    payload === null ||
    typeof payload !== "object" ||
    typeof payload.mode !== "string" ||
    typeof payload.tier !== "string" ||
    typeof payload.levelNo !== "number"
  ) {
    return;
  }
  creditCoins(levelCoinReward(payload.tier, payload.levelNo));
  applySkillGains(skillGains("cilingir", payload.tier));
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
  mode: CilingirMode,
  tier: CilingirTier,
  progress: readonly CilingirProgressEntry[] = readProgress(),
): number {
  return progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;
}

/** Kilit: Kolay açık; Orta bir Kolay, Zor bir Orta, Uzman bir Zor bölümü ister. */
export function tierUnlocked(
  mode: CilingirMode,
  tier: CilingirTier,
  progress: readonly CilingirProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: CilingirTier =
    tier === "orta" ? "kolay" : tier === "zor" ? "orta" : "zor";
  return levelsDone(mode, need, progress) >= 1;
}

export function resumePoint(mode: CilingirMode): { tier: CilingirTier; levelNo: number } {
  const cp = readCheckpoint();
  if (cp !== null && cp.mode === mode) {
    return { tier: cp.tier, levelNo: cp.levelNo };
  }
  return { tier: "kolay", levelNo: 0 };
}
