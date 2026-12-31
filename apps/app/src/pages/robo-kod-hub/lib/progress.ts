/**
 * robo-kod-hub progress — checkpoint + kademe ilerlemesi + coin + skill
 * (SPEC K13/K14). Bozuk/eksik payload sessiz; geçersizse yazma yok.
 *
 * TetroSlot'tan farkı: dil kavramı yok (komut karoları + sensör).
 */
import type {
  RoboCheckpointPayload,
  RoboMode,
  RoboTier,
} from "@bulmacanya/games/robo-kod";
import { levelCoinReward } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "robo-kod.checkpoint";
const PROGRESS_KEY = "robo-kod.progress";
const tutorialKey = (mode: RoboMode): string => `robo-kod.tutorial.${mode}`;

const MODES: readonly RoboMode[] = ["patika", "sensor", "usta"];
const TIERS: readonly RoboTier[] = ["kolay", "orta", "zor"];

function isMode(value: unknown): value is RoboMode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value);
}
function isTier(value: unknown): value is RoboTier {
  return typeof value === "string" && (TIERS as readonly string[]).includes(value);
}

export interface RoboProgressEntry {
  mode: RoboMode;
  tier: RoboTier;
  levelsDone: number;
}

export function readCheckpoint(): RoboCheckpointPayload | null {
  try {
    const raw = localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoboCheckpointPayload;
    if (!isMode(parsed.mode) || !isTier(parsed.tier) || typeof parsed.levelNo !== "number") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function readProgress(): RoboProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is RoboProgressEntry =>
        entry !== null &&
        typeof entry === "object" &&
        isMode((entry as RoboProgressEntry).mode) &&
        isTier((entry as RoboProgressEntry).tier) &&
        typeof (entry as RoboProgressEntry).levelsDone === "number",
    );
  } catch {
    return [];
  }
}

/** `saveRequested` payload'ı → coin + skill + checkpoint/ilerleme. */
export function writeCheckpoint(raw: unknown): void {
  const payload = raw as RoboCheckpointPayload;
  if (
    payload === null ||
    typeof payload !== "object" ||
    !isMode(payload.mode) ||
    !isTier(payload.tier) ||
    typeof payload.levelNo !== "number"
  ) {
    return;
  }
  applySkillGains(skillGains("robo-kod", payload.tier));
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
  mode: RoboMode,
  tier: RoboTier,
  progress: readonly RoboProgressEntry[] = readProgress(),
): number {
  return progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;
}

/** Kilit: Kolay açık; Orta bir Kolay, Zor bir Orta bölümü ister. */
export function tierUnlocked(
  mode: RoboMode,
  tier: RoboTier,
  progress: readonly RoboProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: RoboTier = tier === "orta" ? "kolay" : "orta";
  return levelsDone(mode, need, progress) >= 1;
}

/** Mod başına devam noktası: checkpoint o moda aitse birebir; yoksa en ileri kayıt. */
export function resumePoint(mode: RoboMode): { tier: RoboTier; levelNo: number } {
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
export function tutorialDone(mode: RoboMode): boolean {
  try {
    return localStorage.getItem(tutorialKey(mode)) === "1";
  } catch {
    return false;
  }
}

export function setTutorialDone(mode: RoboMode): void {
  try {
    localStorage.setItem(tutorialKey(mode), "1");
  } catch {
    // sessiz
  }
}