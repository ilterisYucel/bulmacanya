/**
 * tas-ustasi-hub progress — checkpoint + tier ilerlemesi + coin + skill
 * (SPEC K16–K20, K8/K12). Bozuk/eksik payload sessiz; geçersizde yazma yok.
 */
import type {
  TasCheckpointPayload,
  TasMode,
  TasTier,
} from "@bulmacanya/games/tas-ustasi";
import { levelCoinReward } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "tas-ustasi.checkpoint";
const PROGRESS_KEY = "tas-ustasi.progress";
const tutorialKey = (mode: TasMode): string => `tas-ustasi.tutorial.${mode}`;

const MODES: readonly TasMode[] = ["zincir", "kirik-tas", "ac-tas"];
const TIERS: readonly TasTier[] = ["kolay", "orta", "zor"];

function isMode(value: unknown): value is TasMode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value);
}
function isTier(value: unknown): value is TasTier {
  return typeof value === "string" && (TIERS as readonly string[]).includes(value);
}

export interface TasProgressEntry {
  mode: TasMode;
  tier: TasTier;
  levelsDone: number;
}

export function readCheckpoint(): TasCheckpointPayload | null {
  try {
    const raw = localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TasCheckpointPayload;
    if (!isMode(parsed.mode) || !isTier(parsed.tier) || typeof parsed.levelNo !== "number") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function readProgress(): TasProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is TasProgressEntry =>
        entry !== null &&
        typeof entry === "object" &&
        isMode((entry as TasProgressEntry).mode) &&
        isTier((entry as TasProgressEntry).tier) &&
        typeof (entry as TasProgressEntry).levelsDone === "number",
    );
  } catch {
    return [];
  }
}

/** `saveRequested` payload'ı → coin + skill + checkpoint/ilerleme. */
export function writeCheckpoint(raw: unknown): void {
  const payload = raw as TasCheckpointPayload;
  if (
    payload === null ||
    typeof payload !== "object" ||
    !isMode(payload.mode) ||
    !isTier(payload.tier) ||
    typeof payload.levelNo !== "number"
  ) {
    return;
  }
  applySkillGains(skillGains("tas-ustasi", payload.tier));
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
  mode: TasMode,
  tier: TasTier,
  progress: readonly TasProgressEntry[] = readProgress(),
): number {
  return progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;
}

/** Kilit: Kolay açık; Orta bir Kolay, Zor bir Orta bölümü ister. */
export function tierUnlocked(
  mode: TasMode,
  tier: TasTier,
  progress: readonly TasProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: TasTier = tier === "orta" ? "kolay" : "orta";
  return levelsDone(mode, need, progress) >= 1;
}

/** Mod başına devam noktası: checkpoint o moda aitse birebir; yoksa en ileri kayıt. */
export function resumePoint(mode: TasMode): { tier: TasTier; levelNo: number } {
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

/** Moda özel mini ders görüldü mü (K21.3). */
export function tutorialDone(mode: TasMode): boolean {
  try {
    return localStorage.getItem(tutorialKey(mode)) === "1";
  } catch {
    return false;
  }
}

export function setTutorialDone(mode: TasMode): void {
  try {
    localStorage.setItem(tutorialKey(mode), "1");
  } catch {
    // sessiz
  }
}
