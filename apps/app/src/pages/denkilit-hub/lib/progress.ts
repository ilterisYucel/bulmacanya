/**
 * denkilit-hub progress — checkpoint + tier ilerlemesi + coin + skill
 * (SPEC K10). Bozuk/eksik payload sessiz; geçersizde yazma yok.
 */
import type {
  DenkCheckpointPayload,
  DenkMode,
  DenkTier,
} from "@bulmacanya/games/denkilit";
import { levelCoinReward } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "denkilit.checkpoint";
const PROGRESS_KEY = "denkilit.progress";
const tutorialKey = (mode: DenkMode): string => `denkilit.tutorial.${mode}`;

const MODES: readonly DenkMode[] = ["denklem", "cark", "isin"];
const TIERS: readonly DenkTier[] = ["kolay", "orta", "zor"];

function isMode(value: unknown): value is DenkMode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value);
}
function isTier(value: unknown): value is DenkTier {
  return typeof value === "string" && (TIERS as readonly string[]).includes(value);
}

export interface DenkProgressEntry {
  mode: DenkMode;
  tier: DenkTier;
  levelsDone: number;
}

export function readCheckpoint(): DenkCheckpointPayload | null {
  try {
    const raw = localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DenkCheckpointPayload;
    if (!isMode(parsed.mode) || !isTier(parsed.tier) || typeof parsed.levelNo !== "number") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function readProgress(): DenkProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is DenkProgressEntry =>
        entry !== null &&
        typeof entry === "object" &&
        isMode((entry as DenkProgressEntry).mode) &&
        isTier((entry as DenkProgressEntry).tier) &&
        typeof (entry as DenkProgressEntry).levelsDone === "number",
    );
  } catch {
    return [];
  }
}

/** `saveRequested` payload'ı → coin + skill + checkpoint/ilerleme. */
export function writeCheckpoint(raw: unknown): void {
  const payload = raw as DenkCheckpointPayload;
  if (
    payload === null ||
    typeof payload !== "object" ||
    !isMode(payload.mode) ||
    !isTier(payload.tier) ||
    typeof payload.levelNo !== "number"
  ) {
    return;
  }
  applySkillGains(skillGains("denkilit", payload.tier));
  creditCoins(levelCoinReward(payload.tier, payload.levelNo));
  try {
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
    localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(payload));
  } catch {
    // localStorage yoksa sessiz
  }
}

export function levelsDone(
  mode: DenkMode,
  tier: DenkTier,
  progress: readonly DenkProgressEntry[] = readProgress(),
): number {
  return progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;
}

/** Kilit: Kolay açık; Orta bir Kolay, Zor bir Orta bölümü ister. */
export function tierUnlocked(
  mode: DenkMode,
  tier: DenkTier,
  progress: readonly DenkProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: DenkTier = tier === "orta" ? "kolay" : "orta";
  return levelsDone(mode, need, progress) >= 1;
}

/** Mod başına devam noktası: checkpoint o moda aitse birebir; yoksa en ileri kayıt. */
export function resumePoint(mode: DenkMode): { tier: DenkTier; levelNo: number } {
  const cp = readCheckpoint();
  if (cp !== null && cp.mode === mode) {
    return { tier: cp.tier, levelNo: cp.levelNo };
  }
  const entries = readProgress().filter((p) => p.mode === mode);
  if (entries.length > 0) {
    const best = entries.reduce((a, b) =>
      b.levelsDone > a.levelsDone ||
      (b.levelsDone === a.levelsDone && TIERS.indexOf(b.tier) > TIERS.indexOf(a.tier))
        ? b
        : a,
    );
    return { tier: best.tier, levelNo: best.levelsDone };
  }
  return { tier: "kolay", levelNo: 0 };
}

/** Moda özel mini ders görüldü mü. */
export function tutorialDone(mode: DenkMode): boolean {
  try {
    return localStorage.getItem(tutorialKey(mode)) === "1";
  } catch {
    return false;
  }
}

export function setTutorialDone(mode: DenkMode): void {
  try {
    localStorage.setItem(tutorialKey(mode), "1");
  } catch {
    // sessiz
  }
}
