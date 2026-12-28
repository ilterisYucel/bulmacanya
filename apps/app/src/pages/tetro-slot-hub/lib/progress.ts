/**
 * tetro-slot-hub progress — checkpoint + kademe ilerlemesi + coin + skill
 * (SPEC K13/K14). Bozuk/eksik payload sessiz; geçersizde yazma yok.
 *
 * DilliDüdük'ten farkı: dil kavramı yok (makara adayları parça varyantı).
 */
import type {
  TetroCheckpointPayload,
  TetroMode,
  TetroTier,
} from "@bulmacanya/games/tetro-slot";
import { levelCoinReward } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "tetro-slot.checkpoint";
const PROGRESS_KEY = "tetro-slot.progress";
const tutorialKey = (mode: TetroMode): string => `tetro-slot.tutorial.${mode}`;

const MODES: readonly TetroMode[] = ["siluet", "sayim", "sira"];
const TIERS: readonly TetroTier[] = ["kolay", "orta", "zor"];

function isMode(value: unknown): value is TetroMode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value);
}
function isTier(value: unknown): value is TetroTier {
  return typeof value === "string" && (TIERS as readonly string[]).includes(value);
}

export interface TetroProgressEntry {
  mode: TetroMode;
  tier: TetroTier;
  levelsDone: number;
}

export function readCheckpoint(): TetroCheckpointPayload | null {
  try {
    const raw = localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TetroCheckpointPayload;
    if (!isMode(parsed.mode) || !isTier(parsed.tier) || typeof parsed.levelNo !== "number") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function readProgress(): TetroProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is TetroProgressEntry =>
        entry !== null &&
        typeof entry === "object" &&
        isMode((entry as TetroProgressEntry).mode) &&
        isTier((entry as TetroProgressEntry).tier) &&
        typeof (entry as TetroProgressEntry).levelsDone === "number",
    );
  } catch {
    return [];
  }
}

/** `saveRequested` payload'ı → coin + skill + checkpoint/ilerleme. */
export function writeCheckpoint(raw: unknown): void {
  const payload = raw as TetroCheckpointPayload;
  if (
    payload === null ||
    typeof payload !== "object" ||
    !isMode(payload.mode) ||
    !isTier(payload.tier) ||
    typeof payload.levelNo !== "number"
  ) {
    return;
  }
  applySkillGains(skillGains("tetro-slot", payload.tier));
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
  mode: TetroMode,
  tier: TetroTier,
  progress: readonly TetroProgressEntry[] = readProgress(),
): number {
  return progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;
}

/** Kilit: Kolay açık; Orta bir Kolay, Zor bir Orta bölümü ister. */
export function tierUnlocked(
  mode: TetroMode,
  tier: TetroTier,
  progress: readonly TetroProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: TetroTier = tier === "orta" ? "kolay" : "orta";
  return levelsDone(mode, need, progress) >= 1;
}

/** Mod başına devam noktası: checkpoint o moda aitse birebir; yoksa en ileri kayıt. */
export function resumePoint(mode: TetroMode): { tier: TetroTier; levelNo: number } {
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
export function tutorialDone(mode: TetroMode): boolean {
  try {
    return localStorage.getItem(tutorialKey(mode)) === "1";
  } catch {
    return false;
  }
}

export function setTutorialDone(mode: TetroMode): void {
  try {
    localStorage.setItem(tutorialKey(mode), "1");
  } catch {
    // sessiz
  }
}