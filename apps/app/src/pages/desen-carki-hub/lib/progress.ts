/**
 * desen-carki-hub progress — mod × kademe checkpoint + ilerleme + coin (SözKilit deseni).
 */
import type {
  DesenCheckpointPayload,
  DesenMode,
  DesenTier,
} from "@bulmacanya/games/desen-carki";
import { creditCoins } from "../../../entities/profile";

const CHECKPOINT_KEY = "desen-carki.checkpoint";
const PROGRESS_KEY = "desen-carki.progress";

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

export function readProgress(): DesenProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DesenProgressEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCheckpoint(raw: unknown): void {
  const payload = raw as DesenCheckpointPayload;
  if (
    payload === null ||
    typeof payload !== "object" ||
    typeof payload.mode !== "string" ||
    typeof payload.tier !== "string" ||
    typeof payload.levelNo !== "number"
  ) {
    return;
  }
  if (typeof payload.coins === "number") creditCoins(payload.coins);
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

/** Kilit: Kolay açık; Orta bir Kolay, Zor bir Orta, Uzman bir Zor bölümü ister. */
export function tierUnlocked(
  mode: DesenMode,
  tier: DesenTier,
  progress: readonly DesenProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: DesenTier =
    tier === "orta" ? "kolay" : tier === "zor" ? "orta" : "zor";
  return levelsDone(mode, need, progress) >= 1;
}

export function resumePoint(mode: DesenMode): { tier: DesenTier; levelNo: number } {
  const cp = readCheckpoint();
  if (cp !== null && cp.mode === mode) {
    return { tier: cp.tier, levelNo: cp.levelNo };
  }
  return { tier: "kolay", levelNo: 0 };
}
