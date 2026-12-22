/**
 * ezberci-hub progress — mod × kademe checkpoint + ilerleme + coin (SözKilit deseni).
 */
import type {
  EzberCheckpointPayload,
  EzberMode,
  EzberTier,
} from "@bulmacanya/games/ezberci";
import { levelCoinReward } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "ezberci.checkpoint";
const PROGRESS_KEY = "ezberci.progress";

export interface EzberProgressEntry {
  mode: EzberMode;
  tier: EzberTier;
  levelsDone: number;
}

export function readCheckpoint(): EzberCheckpointPayload | null {
  try {
    const raw = localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EzberCheckpointPayload;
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

export function readProgress(): EzberProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as EzberProgressEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCheckpoint(raw: unknown): void {
  const payload = raw as EzberCheckpointPayload;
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
  applySkillGains(skillGains("ezberci", payload.tier));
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
  mode: EzberMode,
  tier: EzberTier,
  progress: readonly EzberProgressEntry[] = readProgress(),
): number {
  return progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;
}

/** Kilit: Kolay açık; Orta bir Kolay, Zor bir Orta bölümü ister. */
export function tierUnlocked(
  mode: EzberMode,
  tier: EzberTier,
  progress: readonly EzberProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: EzberTier = tier === "orta" ? "kolay" : "orta";
  return levelsDone(mode, need, progress) >= 1;
}

export function resumePoint(mode: EzberMode): { tier: EzberTier; levelNo: number } {
  const cp = readCheckpoint();
  if (cp !== null && cp.mode === mode) {
    return { tier: cp.tier, levelNo: cp.levelNo };
  }
  return { tier: "kolay", levelNo: 0 };
}
