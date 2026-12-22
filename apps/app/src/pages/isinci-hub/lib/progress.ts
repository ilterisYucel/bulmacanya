/**
 * isinci-hub progress — checkpoint + tier ilerlemesi + coin (SPEC §6 FR-4.1/5.2).
 * Desen: game7/dusenin hub localStorage katmanı; bozuk veride sessiz varsayılan.
 */
import type {
  IsinciCheckpointPayload,
  IsinciMode,
  IsinciTier,
} from "@bulmacanya/games/isinci";
import { levelCoinReward } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "isinci.checkpoint";
const PROGRESS_KEY = "isinci.progress";

export interface IsinciProgressEntry {
  mode: IsinciMode;
  tier: IsinciTier;
  levelsDone: number;
}

export function readCheckpoint(): IsinciCheckpointPayload | null {
  try {
    const raw = localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as IsinciCheckpointPayload;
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

export function readProgress(): IsinciProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as IsinciProgressEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** `saveRequested` → checkpoint + ilerleme + cüzdan (tek yazma noktası). */
export function writeCheckpoint(raw: unknown): void {
  const payload = raw as IsinciCheckpointPayload;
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
  applySkillGains(skillGains("isinci", payload.tier));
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
  mode: IsinciMode,
  tier: IsinciTier,
  progress: readonly IsinciProgressEntry[] = readProgress(),
): number {
  return progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;
}

/** Kilit kuralı: Kolay açık; Orta bir Kolay bölümü; Zor bir Orta bölümü ister. */
export function tierUnlocked(
  mode: IsinciMode,
  tier: IsinciTier,
  progress: readonly IsinciProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: IsinciTier = tier === "orta" ? "kolay" : "orta";
  return levelsDone(mode, need, progress) >= 1;
}

/** Mod başına "Devam Et": checkpoint o moda aitse birebir, yoksa kolay 0. */
export function resumePoint(mode: IsinciMode): { tier: IsinciTier; levelNo: number } {
  const cp = readCheckpoint();
  if (cp !== null && cp.mode === mode) {
    return { tier: cp.tier, levelNo: cp.levelNo };
  }
  return { tier: "kolay", levelNo: 0 };
}
